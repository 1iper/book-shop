from datetime import datetime, timedelta, timezone
from hashlib import sha256
import secrets
from uuid import UUID

import bcrypt
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from .api.schemas.common import Login, OrderWrite, UserCreate
from .models import Book, LoginSession, Order, OrderItem, User
from .repositories import OrderRepository, Store, UserRepository


class CrudService[T]:
    def __init__(self, model: type[T], store: Store[T]):
        self.model = model
        self.store = store

    def require(self, key: UUID) -> T:
        row = self.store.get(key)
        if row is None:
            raise HTTPException(404, "Resource not found")
        return row

    def create(self, data) -> T:
        return self.store.save(self.model(**data.model_dump()))

    def update(self, key: UUID, data) -> T:
        row = self.require(key)
        for name, value in data.model_dump().items():
            setattr(row, name, value)
        return self.store.save(row)

    def remove(self, key: UUID) -> None:
        self.store.delete(self.require(key))


class AccountService:
    def __init__(self, users: UserRepository):
        self.users = users

    def register(self, data: UserCreate, *, admin: bool = False) -> User:
        if self.users.by_email(data.email):
            raise HTTPException(409, "Email already registered")
        password = data.password.get_secret_value().encode()
        digest = bcrypt.hashpw(password, bcrypt.gensalt()).decode()
        return self.users.save(User(email=data.email.lower(), name=data.name,
                                    password_hash=digest, is_admin=admin))

    def authenticate(self, data: Login) -> User:
        user = self.users.by_email(data.email)
        if user is None or not bcrypt.checkpw(data.password.get_secret_value().encode(),
                                               user.password_hash.encode()):
            raise HTTPException(401, "Invalid email or password")
        return user


def token_digest(token: str) -> str:
    return sha256(token.encode()).hexdigest()


def open_session(db: Session, user: User) -> str:
    token = secrets.token_urlsafe(32)
    db.add(LoginSession(digest=token_digest(token), user_id=user.id,
                        expires_at=datetime.now(timezone.utc) + timedelta(hours=8)))
    return token


class OrderService:
    def __init__(self, db: Session):
        self.db = db
        self.orders = OrderRepository(db)

    def require(self, key: UUID, user: User, lock=False) -> Order:
        query = select(Order).where(Order.id == key)
        if not user.is_admin:
            query = query.where(Order.user_id == user.id)
        row = self.db.scalar(query.with_for_update() if lock else query)
        if row is None:
            raise HTTPException(404, "Order not found")
        return row

    def create(self, data: OrderWrite, user: User) -> Order:
        order = Order(user_id=user.id)
        self._replace_items(order, data)
        return self.orders.save(order)

    def update(self, key: UUID, data: OrderWrite, user: User) -> Order:
        order = self.require(key, user, lock=True)
        self._replace_items(order, data)
        return self.orders.save(order)

    def cancel(self, key: UUID, user: User) -> None:
        order = self.require(key, user, lock=True)
        self._replace_items(order, None)
        self.orders.delete(order)

    def _replace_items(self, order: Order, data: OrderWrite | None) -> None:
        existing = {item.book_id: item for item in order.items}
        wanted = {item.book_id: item.quantity for item in data.items} if data else {}
        keys = existing.keys() | wanted.keys()
        # Stable lock order also covers concurrent orders for overlapping books.
        query = select(Book).where(Book.id.in_(keys)).order_by(Book.id).with_for_update()
        books = self.db.scalars(query).all()
        if len(books) != len(keys):
            raise HTTPException(404, "Book not found")
        for book in books:
            old = existing.get(book.id)
            quantity = wanted.get(book.id, 0)
            remaining = book.stock_quantity + (old.quantity if old else 0) - quantity
            if remaining < 0:
                raise HTTPException(409, "Insufficient stock")
            if remaining > 2147483647:
                raise HTTPException(409, "Stock limit exceeded")
            book.stock_quantity = remaining
            if old and quantity:
                old.quantity = quantity
            elif old:
                order.items.remove(old)
            else:
                order.items.append(OrderItem(book_id=book.id, quantity=quantity, unit_price=book.price))
