import os
from decimal import Decimal
from getpass import getpass

from sqlalchemy import select
from sqlalchemy.orm import Session

from .api.schemas.common import UserCreate
from .db import engine
from .models import Author, Book, Category
from .repositories import UserRepository
from .services import AccountService


def seed(db: Session, password: str) -> None:
    users = UserRepository(db)
    if not users.by_email("admin@example.org"):
        AccountService(users).register(UserCreate(email="admin@example.org", name="Administrator",
                                                   password=password), admin=True)
    author = db.scalar(select(Author).where(Author.name == "Mary Shelley"))
    category = db.scalar(select(Category).where(Category.name == "Fiction"))
    if author is None:
        author = Author(name="Mary Shelley")
        db.add(author)
    if category is None:
        category = Category(name="Fiction")
        db.add(category)
    db.flush()
    if not db.scalar(select(Book.id).where(Book.author_id == author.id, Book.title == "Frankenstein")):
        db.add(Book(title="Frankenstein", publication_year=1818, price=Decimal("449.90"),
                    stock_quantity=10, author_id=author.id, category_id=category.id))
    db.commit()


if __name__ == "__main__":
    with Session(engine()) as session:
        seed(session, os.getenv("BOOKSHOP_SEED_PASSWORD") or getpass("Demo admin password (8+ chars): "))
    print("Demo data ready. Login: admin@example.org")
