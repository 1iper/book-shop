from uuid import UUID

from fastapi import APIRouter

from ...repositories import OrderRepository
from ...services import OrderService
from ..deps import CurrentUser, DB
from ..schemas.common import OrderRead, OrderWrite

router = APIRouter(prefix="/orders", tags=["Orders"])


@router.get("", response_model=list[OrderRead])
def list_orders(db: DB, user: CurrentUser):
    return OrderRepository(db).visible(user)


@router.get("/{key}", response_model=OrderRead)
def get_order(key: UUID, db: DB, user: CurrentUser):
    return OrderService(db).require(key, user)


@router.post("", response_model=OrderRead, status_code=201)
def create_order(data: OrderWrite, db: DB, user: CurrentUser):
    row = OrderService(db).create(data, user)
    db.commit()
    return row


@router.put("/{key}", response_model=OrderRead)
def update_order(key: UUID, data: OrderWrite, db: DB, user: CurrentUser):
    row = OrderService(db).update(key, data, user)
    db.commit()
    return row


@router.delete("/{key}", status_code=204)
def cancel_order(key: UUID, db: DB, user: CurrentUser):
    OrderService(db).cancel(key, user)
    db.commit()
