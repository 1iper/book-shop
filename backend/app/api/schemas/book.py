from datetime import date
from decimal import Decimal
from typing import Annotated
from uuid import UUID

from pydantic import Field, field_validator

from .common import DTO, text_field


class BookCreate(DTO):

    title: Annotated[str, text_field(200)]
    description: str | None = Field(
        default=None,
        max_length=2000,
    )
    publication_year: int = Field(
        ge=1,
    )
    price: Decimal = Field(
        gt=0,
        decimal_places=2,
        max_digits=10,
    )
    stock_quantity: int = Field(
        default=0,
        ge=0,
        le=2147483647,
    )
    author_id: UUID
    category_id: UUID

    @field_validator("publication_year")
    @classmethod
    def published_by_now(cls, year: int) -> int:
        if year > date.today().year:
            raise ValueError("Publication year is in the future")
        return year


class BookRead(BookCreate):
    id: UUID
