"""Verify Windows demo startup and persistence over real TCP connections."""
import json
import os
import socket
from threading import Thread
import time

import httpx
import pytest
import uvicorn

from app import demo
from app.db import engine


@pytest.mark.skipif(os.name != "nt", reason="The one-command demo targets Windows")
def test_demo_restart(tmp_path, monkeypatch):
    monkeypatch.setenv("LOCALAPPDATA", str(tmp_path))
    monkeypatch.setenv("DATABASE_URL", "overridden-by-demo")
    monkeypatch.setenv("COOKIE_SECURE", "0")
    # Allocate distinct ports before either service starts.
    with socket.socket() as pg_sock, socket.socket() as api_sock:
        pg_sock.bind(("127.0.0.1", 0))
        api_sock.bind(("127.0.0.1", 0))
        pg_port, api_port = pg_sock.getsockname()[1], api_sock.getsockname()[1]
    saved = []

    def run_and_probe(app_name, host, port):
        server = uvicorn.Server(uvicorn.Config(app_name, host=host, port=port))
        worker = Thread(target=server.run, daemon=True)
        worker.start()
        try:
            deadline = time.monotonic() + 10
            while not server.started and worker.is_alive() and time.monotonic() < deadline:
                time.sleep(0.05)
            assert server.started
            with httpx.Client(base_url=f"http://{host}:{port}", trust_env=False) as client:
                assert client.get("/docs").status_code == 200
                assert client.get("/api/books").status_code == 401
                access = json.loads((tmp_path / "BookShopSubmission" / "credentials.json").read_text())
                assert client.post("/api/auth/login", json={
                    "email": access["email"], "password": access["admin_password"],
                }).status_code == 200
                if saved:
                    assert client.get("/api/books/" + saved[0]).json()["title"] == "Restart check"
                else:
                    book = client.get("/api/books").json()[0]
                    del book["id"]
                    book["title"] = "Restart check"
                    response = client.post("/api/books", json=book)
                    assert response.status_code == 201
                    saved.append(response.json()["id"])
        finally:
            server.should_exit = True
            worker.join(timeout=10)
            assert not worker.is_alive()

    monkeypatch.setattr(uvicorn, "run", run_and_probe)
    try:
        for _ in range(2):
            engine.cache_clear()
            demo.main(pg_port=pg_port, api_port=api_port)
    finally:
        engine.cache_clear()
