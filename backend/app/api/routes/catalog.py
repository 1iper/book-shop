from uuid import UUID

from fastapi import APIRouter

from ...models import Author, Category
from ...repositories import Repository
from ...services import CrudService
from ..deps import Admin, CurrentUser, DB
from ..schemas.common import AuthorRead, AuthorWrite, CategoryRead, CategoryWrite


def catalog_router(path, model, input_schema, output_schema):
    """Authors and categories share the same name-based CRUD contract."""
    router = APIRouter(prefix=f"/{path}", tags=[path.title()])

    @router.get("", response_model=list[output_schema])
    def list_entries(db: DB, user: CurrentUser, name: str = ""):
        return Repository(db, model).list(model.name.icontains(name, autoescape=True))

    @router.get("/{key}", response_model=output_schema)
    def get_entry(key: UUID, db: DB, user: CurrentUser):
        return CrudService(model, Repository(db, model)).require(key)

    @router.post("", response_model=output_schema, status_code=201)
    def create_entry(data: input_schema, db: DB, admin: Admin):
        row = CrudService(model, Repository(db, model)).create(data)
        db.commit()
        return row

    @router.put("/{key}", response_model=output_schema)
    def update_entry(key: UUID, data: input_schema, db: DB, admin: Admin):
        row = CrudService(model, Repository(db, model)).update(key, data)
        db.commit()
        return row

    @router.delete("/{key}", status_code=204)
    def delete_entry(key: UUID, db: DB, admin: Admin):
        CrudService(model, Repository(db, model)).remove(key)
        db.commit()

    return router


authors = catalog_router("authors", Author, AuthorWrite, AuthorRead)
categories = catalog_router("categories", Category, CategoryWrite, CategoryRead)
