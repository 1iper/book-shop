from unittest.mock import Mock
from uuid import uuid4

import pytest
from fastapi import HTTPException

from app.api.schemas.common import CategoryWrite, UserCreate
from app.models import Category
from app.services import AccountService, CrudService


def test_catalog_service_uses_repository():
    repo = Mock()
    repo.save.side_effect = lambda row: row
    service = CrudService(Category, repo)
    row = service.create(CategoryWrite(name="Physics"))
    assert row.name == "Physics"
    repo.save.assert_called_once_with(row)
    repo.get.return_value = None
    with pytest.raises(HTTPException) as exc:
        service.require(uuid4())
    assert exc.value.status_code == 404


def test_duplicate_user_is_rejected_before_save():
    repo = Mock()
    with pytest.raises(HTTPException) as exc:
        AccountService(repo).register(UserCreate(email="a@example.org", name="A", password="12345678"))
    assert exc.value.status_code == 409
    repo.save.assert_not_called()
