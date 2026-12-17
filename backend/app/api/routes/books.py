from uuid import UUID

from fastapi import APIRouter

from ...models import Book
from ...repositories import BookRepository
from ...services import CrudService
from ..deps import Admin, CurrentUser, DB
from ..schemas.book import BookCreate, BookRead

router = APIRouter(prefix="/books", tags=["Books"])


@router.get("", response_model=list[BookRead])
def list_books(db: DB, user: CurrentUser, title: str | None = None,
               author_id: UUID | None = None, category_id: UUID | None = None,
               available: bool = False):
    return BookRepository(db).search(title, author_id, category_id, available)


@router.post("", response_model=BookRead, status_code=201)
def create_book(data: BookCreate, db: DB, admin: Admin):
    row = CrudService(Book, BookRepository(db)).create(data)
    db.commit()
    return row


@router.get("/{key}", response_model=BookRead)
def get_book(key: UUID, db: DB, user: CurrentUser):
    return CrudService(Book, BookRepository(db)).require(key)


@router.put("/{key}", response_model=BookRead)
def update_book(key: UUID, data: BookCreate, db: DB, admin: Admin):
    row = CrudService(Book, BookRepository(db)).update(key, data)
    db.commit()
    return row


@router.delete("/{key}", status_code=204)
def delete_book(key: UUID, db: DB, admin: Admin):
    CrudService(Book, BookRepository(db)).remove(key)
    db.commit()
