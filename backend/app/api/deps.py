from datetime import datetime, timezone
from typing import Annotated

from fastapi import Cookie, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import LoginSession, User
from ..services import token_digest

DB = Annotated[Session, Depends(get_db)]


def current_user(db: DB, book_session: str | None = Cookie(default=None)) -> User:
    query = select(User).join(LoginSession).where(
        LoginSession.digest == token_digest(book_session or ""),
        LoginSession.expires_at > datetime.now(timezone.utc),
    )
    user = db.scalar(query)
    if user is None:
        raise HTTPException(401, "Login required")
    return user


CurrentUser = Annotated[User, Depends(current_user)]


def require_admin(user: CurrentUser) -> User:
    if not user.is_admin:
        raise HTTPException(403, "Administrator access required")
    return user


Admin = Annotated[User, Depends(require_admin)]
