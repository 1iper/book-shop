from collections.abc import Sequence
from typing import Protocol
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import Book, Order, User


class Store[T](Protocol):
    def get(self, key: UUID) -> T | None: ...
    def save(self, row: T) -> T: ...
    def delete(self, row: T) -> None: ...


class Repository[T]:
    def __init__(self, db: Session, model: type[T]):
        self.db = db
        self.model = model

    def get(self, key: UUID) -> T | None:
        return self.db.get(self.model, key)

    def list(self, *filters) -> Sequence[T]:
        query = select(self.model).where(*filters).order_by(self.model.id)
        return self.db.scalars(query).all()

    def save(self, row: T) -> T:
        self.db.add(row)
        self.db.flush()
        return row

    def delete(self, row: T) -> None:
        self.db.delete(row)
        self.db.flush()


class BookRepository(Repository[Book]):
    def __init__(self, db: Session):
        super().__init__(db, Book)

    def search(self, title=None, author_id=None, category_id=None, available=False):
        filters = []
        if title:
            filters.append(Book.title.icontains(title, autoescape=True))
        if author_id:
            filters.append(Book.author_id == author_id)
        if category_id:
            filters.append(Book.category_id == category_id)
        if available:
            filters.append(Book.stock_quantity > 0)
        return self.list(*filters)


class UserRepository(Repository[User]):
    def __init__(self, db: Session):
        super().__init__(db, User)

    def by_email(self, email: str) -> User | None:
        return self.db.scalar(select(User).where(User.email == email.lower()))


class OrderRepository(Repository[Order]):
    def __init__(self, db: Session):
        super().__init__(db, Order)

    def visible(self, user: User):
        return self.list() if user.is_admin else self.list(Order.user_id == user.id)
