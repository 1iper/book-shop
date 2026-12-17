import os
from uuid import UUID

from fastapi import APIRouter, Cookie, HTTPException, Response
from sqlalchemy import delete

from ...models import LoginSession, User
from ...repositories import UserRepository
from ...services import AccountService, CrudService, open_session, token_digest
from ..deps import Admin, CurrentUser, DB
from ..schemas.common import Login, UserCreate, UserRead, UserWrite

router = APIRouter(tags=["Accounts"])


@router.post("/auth/login", response_model=UserRead)
def login(data: Login, db: DB, response: Response, book_session: str | None = Cookie(None)):
    user = AccountService(UserRepository(db)).authenticate(data)
    if book_session:
        db.execute(delete(LoginSession).where(LoginSession.digest == token_digest(book_session)))
    token = open_session(db, user)
    db.commit()
    response.set_cookie("book_session", token, max_age=28800, httponly=True, samesite="strict",
                        secure=os.getenv("COOKIE_SECURE") == "1", path="/api")
    return user


@router.post("/auth/logout", status_code=204)
def logout(db: DB, response: Response, book_session: str | None = Cookie(None)):
    db.execute(delete(LoginSession).where(LoginSession.digest == token_digest(book_session or "")))
    db.commit()
    response.delete_cookie("book_session", path="/api")


@router.get("/users/me", response_model=UserRead)
def me(user: CurrentUser):
    return user


@router.get("/users", response_model=list[UserRead])
def list_users(db: DB, admin: Admin, email: str | None = None):
    repo = UserRepository(db)
    if email:
        user = repo.by_email(email)
        return [user] if user else []
    return repo.list()


@router.post("/users", response_model=UserRead, status_code=201)
def create_user(data: UserCreate, db: DB, admin: Admin):
    user = AccountService(UserRepository(db)).register(data)
    db.commit()
    return user


@router.get("/users/{key}", response_model=UserRead)
def get_user(key: UUID, db: DB, admin: Admin):
    return CrudService(User, UserRepository(db)).require(key)


@router.put("/users/{key}", response_model=UserRead)
def update_user(key: UUID, data: UserWrite, db: DB, admin: Admin):
    user = CrudService(User, UserRepository(db)).require(key)
    user.email = data.email.lower()
    user.name = data.name
    db.commit()
    return user


@router.delete("/users/{key}", status_code=204)
def delete_user(key: UUID, db: DB, admin: Admin):
    if admin.id == key:
        raise HTTPException(409, "Cannot delete your active administrator")
    CrudService(User, UserRepository(db)).remove(key)
    db.commit()
