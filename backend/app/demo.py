"""Run a private local PostgreSQL instance and the API for the defence (Windows)."""
import json
import os
from pathlib import Path
import secrets
import subprocess

from alembic import command
from alembic.config import Config
from sqlalchemy.orm import Session
import uvicorn

from .db import engine
from .seed import seed


def main(*, pg_port: int = 55439, api_port: int = 8765):
    state = Path(os.environ["LOCALAPPDATA"]) / "BookShopSubmission"
    state.mkdir(exist_ok=True)
    data = state / "postgres"
    credentials = state / "credentials.json"
    bin_dir = Path(os.getenv("PG_BIN", "C:/Program Files/PostgreSQL/18/bin"))
    initdb, ctl = (bin_dir / name for name in ("initdb.exe", "pg_ctl.exe"))
    if not initdb.is_file():
        raise SystemExit("Set PG_BIN to your PostgreSQL bin directory.")
    if not credentials.exists():
        if data.exists():
            raise SystemExit(f"Existing data without credentials: {state}")
        with credentials.open("x", encoding="utf-8") as file:
            json.dump({"db_password": secrets.token_hex(24), "email": "admin@example.org",
                       "admin_password": secrets.token_urlsafe(16)}, file, indent=2)
    access = json.loads(credentials.read_text(encoding="utf-8"))
    if not data.exists():
        pwfile = state / "init.password"
        with pwfile.open("x", encoding="ascii") as file:
            file.write(access["db_password"])
        try:
            subprocess.run([initdb, "-D", data, "-U", "bookdemo", "--auth=scram-sha-256",
                            "--encoding=UTF8", "--locale=C", "--pwfile", pwfile], check=True)
        finally:
            pwfile.unlink()
    if subprocess.run([ctl, "-D", data, "status"], stdout=subprocess.DEVNULL).returncode == 0:
        raise SystemExit("Demo PostgreSQL is already running. See README for restart instructions.")
    subprocess.run([ctl, "-D", data, "-l", state / "postgres.log", "-o",
                    f"-h 127.0.0.1 -p {pg_port}", "-w", "start"], check=True)
    try:
        os.environ["DATABASE_URL"] = (
            f"postgresql+psycopg://bookdemo:{access['db_password']}@127.0.0.1:{pg_port}/postgres"
        )
        os.environ["COOKIE_SECURE"] = "0"
        backend = Path(__file__).resolve().parents[1]
        command.upgrade(Config(str(backend / "alembic.ini")), "head")
        with Session(engine()) as db:
            seed(db, access["admin_password"])
        print(f"Swagger: http://127.0.0.1:{api_port}/docs\nDemo credentials: {credentials}", flush=True)
        uvicorn.run("app.main:app", host="127.0.0.1", port=api_port)
    finally:
        engine().dispose()
        subprocess.run([ctl, "-D", data, "-m", "fast", "-w", "stop"], check=True)


if __name__ == "__main__":
    main()
