from datetime import date
from decimal import Decimal
from pydantic import BaseModel, Field


class BookCreate(BaseModel):

    title: str = Field(min_length=1, max_length=200)
    description: str | None = Field(
        default=None,
        max_length=2000,
    )
    publication_year: int = Field(
        ge=0,
        le=date.today().year,
    )
    price: Decimal = Field(
        gt=0,
        decimal_places=2,
        max_digits=10,
    )
    stock_quantity: int = Field(
        default=0,
        ge=0,
    )