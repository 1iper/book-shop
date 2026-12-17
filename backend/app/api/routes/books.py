from fastapi import APIRouter, status
from app.schemas.book import BookCreate


router = APIRouter(prefix="/books", tags=['books'])


@router.get("")
def list_books() -> dict[str, list[str]]:
    return {"books": []}

@router.post("", status_code=status.HTTP_201_CREATED)
def create_book(book: BookCreate) -> BookCreate:
    return book