from fastapi import APIRouter


router = APIRouter(prefix="/books", tags=['books'])


@router.get("")
def list_books() -> dict[str, list[str]]:
    return {"books": []}