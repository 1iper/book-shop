from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError

from .api.routes import accounts, books, catalog, orders

app = FastAPI(title="Book Shop API", version="1.0.0")

for router in (accounts.router, books.router, catalog.authors, catalog.categories, orders.router):
    app.include_router(router, prefix="/api")


@app.exception_handler(IntegrityError)
async def integrity_error(request: Request, exc: IntegrityError):
    return JSONResponse(status_code=409, content={"detail": "Duplicate value or conflicting reference"})


@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/")
def return_message() -> dict[str, str]:
    return {"message": "Welcome to Book Shop API"}
