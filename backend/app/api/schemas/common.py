from datetime import datetime
from decimal import Decimal
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, SecretStr, StringConstraints, field_validator, model_validator


class DTO(BaseModel):
    model_config = ConfigDict(from_attributes=True, extra="forbid")


def text_field(limit: int):
    return StringConstraints(strip_whitespace=True, min_length=1, max_length=limit)


class AuthorWrite(DTO):
    name: Annotated[str, text_field(160)]


class AuthorRead(AuthorWrite):
    id: UUID


class CategoryWrite(DTO):
    name: Annotated[str, text_field(100)]


class CategoryRead(CategoryWrite):
    id: UUID


class Login(DTO):
    email: EmailStr = Field(max_length=254)
    password: SecretStr = Field(min_length=1)

    @field_validator("password")
    @classmethod
    def bcrypt_length(cls, value: SecretStr) -> SecretStr:
        if len(value.get_secret_value().encode()) > 72:
            raise ValueError("Password exceeds 72 UTF-8 bytes")
        return value


class UserCreate(Login):
    name: Annotated[str, text_field(120)]
    password: SecretStr = Field(min_length=8)


class UserWrite(DTO):
    name: Annotated[str, text_field(120)]
    email: EmailStr = Field(max_length=254)


class UserRead(UserWrite):
    id: UUID
    is_admin: bool


class ItemWrite(DTO):
    book_id: UUID
    quantity: int = Field(ge=1, le=2147483647)


class ItemRead(ItemWrite):
    unit_price: Decimal


class OrderWrite(DTO):
    items: list[ItemWrite] = Field(min_length=1, max_length=100)

    @model_validator(mode="after")
    def unique_books(self):
        if len({item.book_id for item in self.items}) != len(self.items):
            raise ValueError("A book can occur only once in an order")
        return self


class OrderRead(DTO):
    id: UUID
    user_id: UUID
    created_at: datetime
    items: list[ItemRead]
    total: Decimal
