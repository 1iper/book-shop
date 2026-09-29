from fastapi import FastAPI
from .api.routes.books import router

app = FastAPI(title="Book Shop API")


@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}

@app.get("/")
def return_message() -> dict[str, str]:
    return {"message": "Welcome to Book Shop API"}

app.include_router(router)