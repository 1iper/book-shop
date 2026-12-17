import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import tempfile

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.db import engine
from app.main import app
from app.models import Base
from app.seed import seed

ADMIN_PASSWORD = "test-password-123"


@pytest.fixture(scope="session")
def postgres():
    """Only operate on a fresh PostgreSQL cluster owned by this test run."""
    bin_dir = os.getenv("PG_BIN")
    initdb = str(Path(bin_dir) / "initdb") if bin_dir else shutil.which("initdb")
    if not initdb:
        pytest.fail("Set PG_BIN to the PostgreSQL bin directory (see README)")
    pg_ctl = str(Path(initdb).with_name("pg_ctl"))
    with tempfile.TemporaryDirectory(prefix="bookshop_tests_") as tmp:
        cluster = Path(tmp) / "data"
        pw = secrets.token_hex(24)
        pwfile = Path(tmp) / "password"
        pwfile.write_text(pw, encoding="ascii")
        subprocess.run([initdb, "-D", str(cluster), "-U", "booktest", "--auth=scram-sha-256",
                        "--pwfile", str(pwfile), "--encoding=UTF8", "--locale=C"], check=True)
        pwfile.unlink()
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        opts = f"-h 127.0.0.1 -p {port}"
        subprocess.run([pg_ctl, "-D", str(cluster), "-l", str(Path(tmp) / "server.log"),
                        "-o", opts, "-w", "start"], check=True)
        try:
            with pytest.MonkeyPatch.context() as mp:
                mp.setenv("DATABASE_URL", f"postgresql+psycopg://booktest:{pw}@127.0.0.1:{port}/postgres")
                mp.setenv("COOKIE_SECURE", "0")
                engine.cache_clear()
                try:
                    cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
                    command.upgrade(cfg, "head")
                    command.check(cfg)
                    yield cfg
                    command.downgrade(cfg, "base")
                finally:
                    engine().dispose()
                    engine.cache_clear()
        finally:
            subprocess.run([pg_ctl, "-D", str(cluster), "-m", "fast", "-w", "stop"], check=True)


@pytest.fixture
def client(postgres):
    with engine().begin() as connection:
        for table in reversed(Base.metadata.sorted_tables):
            connection.execute(table.delete())
    with Session(engine()) as db:
        seed(db, ADMIN_PASSWORD)
    with TestClient(app) as client:
        yield client


@pytest.fixture
def admin(client):
    assert client.post("/api/auth/login", json={"email": "admin@example.org",
                                                "password": ADMIN_PASSWORD}).status_code == 200
    return client
