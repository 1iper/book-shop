from uuid import uuid4

import pytest
from sqlalchemy.orm import Session

from app.db import engine
from app.repositories import BookRepository, UserRepository
from app.seed import seed

BUYER = {"email": "reader@example.org", "name": "Reader", "password": "reading123"}


def test_seed_and_repositories(admin):
    with Session(engine()) as db:
        seed(db, "unused-existing-admin")
        repo = BookRepository(db)
        assert [b.title for b in repo.search("STEIN", available=True)] == ["Frankenstein"]
        assert repo.search("%") == []
        assert UserRepository(db).by_email("ADMIN@example.org").is_admin
    assert len(admin.get("/api/books").json()) == 1


@pytest.mark.parametrize("resource", ["authors", "categories"])
def test_reference_crud(admin, resource):
    base = f"/api/{resource}"
    r = admin.post(base, json={"name": "New"})
    assert r.status_code == 201
    url = f"{base}/{r.json()['id']}"
    assert admin.get(url).json()["name"] == "New"
    assert admin.put(url, json={"name": "Updated"}).status_code == 200
    assert len(admin.get(base, params={"name": "pDaT"}).json()) == 1
    assert admin.delete(url).status_code == 204
    assert admin.get(url).status_code == 404


def test_book_crud_and_validation(admin):
    base = "/api/books"
    sample = admin.get(base).json()[0]
    key = sample.pop("id")
    sample["title"] = "Dune"
    assert admin.post(base, json={**sample, "price": "-1"}).status_code == 422
    assert admin.post(base, json={**sample, "author_id": str(uuid4())}).status_code == 409
    r = admin.post(base, json=sample)
    assert r.status_code == 201
    url = f"{base}/{r.json()['id']}"
    assert admin.get(url).json()["title"] == "Dune"
    assert admin.get(base, params={"title": "une", "author_id": sample["author_id"]}).json() == [r.json()]
    assert admin.put(url, json={**sample, "title": "Edited"}).json()["title"] == "Edited"
    assert admin.delete(url).status_code == 204
    assert admin.get(url).status_code == 404
    assert admin.get(f"{base}/{key}").status_code == 200


def test_accounts_and_logout(admin):
    r = admin.post("/api/users", json=BUYER)
    assert r.status_code == 201
    assert not ({"password", "password_hash"} & r.json().keys())
    uid = r.json()["id"]
    url = f"/api/users/{uid}"
    assert admin.get("/api/users", params={"email": BUYER["email"]}).json() == [r.json()]
    assert admin.get(url).status_code == 200
    assert admin.post("/api/users", json=BUYER).status_code == 409
    assert admin.put(url, json={"name": "Changed", "email": BUYER["email"]}).status_code == 200
    assert admin.delete(url).status_code == 204
    assert admin.get(url).status_code == 404
    cookie = admin.cookies.get("book_session")
    assert admin.post("/api/auth/logout").status_code == 204
    admin.cookies.set("book_session", cookie)
    assert admin.get("/api/books").status_code == 401


def test_access_and_login(client):
    for path in ("books", "authors", "categories", "orders", "users"):
        assert client.get("/api/" + path).status_code == 401
    assert client.post("/api/auth/login", json={"email": "admin@example.org", "password": "bad"}).status_code == 401


def test_orders_stock_price_and_ownership(admin):
    book = admin.get("/api/books").json()[0]
    key = book.pop("id")
    body = {"items": [{"book_id": key, "quantity": 2}]}
    r = admin.post("/api/orders", json=body)
    assert r.status_code == 201
    url = "/api/orders/" + r.json()["id"]
    assert r.json()["total"] == "899.80"
    assert admin.get(f"/api/books/{key}").json()["stock_quantity"] == 8
    assert admin.put(f"/api/books/{key}", json={**book, "price": "1.00", "stock_quantity": 8}).status_code == 200
    r = admin.put(url, json={"items": [{"book_id": key, "quantity": 3}]})
    assert r.json()["total"] == "1349.70"
    assert admin.put(url, json={"items": [{"book_id": key, "quantity": 11}]}).status_code == 409
    assert admin.get(f"/api/books/{key}").json()["stock_quantity"] == 7
    assert admin.get(url).json()["items"][0]["quantity"] == 3
    assert admin.delete(f"/api/books/{key}").status_code == 409
    assert admin.post("/api/users", json=BUYER).status_code == 201
    assert admin.post("/api/auth/login", json={k: BUYER[k] for k in ("email", "password")}).status_code == 200
    assert admin.get("/api/users/me").json()["email"] == BUYER["email"]
    assert admin.get("/api/users").status_code == 403
    assert admin.delete(f"/api/books/{key}").status_code == 403
    assert admin.get("/api/orders").json() == []
    assert admin.get(url).status_code == 404
    assert admin.delete(url).status_code == 404
    own = admin.post("/api/orders", json=body)
    assert own.status_code == 201 and own.json()["total"] == "2.00"
    assert admin.delete("/api/orders/" + own.json()["id"]).status_code == 204
    assert admin.get(f"/api/books/{key}").json()["stock_quantity"] == 7
