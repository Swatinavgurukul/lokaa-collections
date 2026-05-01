from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


# ── Category ────────────────────────────────────────────────────────────────

class CategoryCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100, examples=["Sarees"])


class CategoryResponse(BaseModel):
    id: UUID
    name: str
    slug: str
    model_config = ConfigDict(from_attributes=True)


# ── Product Image ────────────────────────────────────────────────────────────

class ProductImageResponse(BaseModel):
    id: UUID
    image_url: str
    is_primary: bool
    model_config = ConfigDict(from_attributes=True)


# ── Product ──────────────────────────────────────────────────────────────────

class ProductCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=255, examples=["Kanjivaram Silk Saree"])
    description: str | None = Field(None, max_length=5000)
    price: Decimal = Field(..., gt=0, examples=[4999.00])
    stock: int = Field(..., ge=0, examples=[50])
    category_id: UUID

    @field_validator("name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        return v.strip()


class ProductUpdateRequest(BaseModel):
    """All fields optional — only supplied fields are updated (PATCH semantics)."""
    name: str | None = Field(None, min_length=2, max_length=255)
    description: str | None = Field(None, max_length=5000)
    price: Decimal | None = Field(None, gt=0)
    stock: int | None = Field(None, ge=0)
    category_id: UUID | None = None

    @model_validator(mode="after")
    def at_least_one_field(self):
        if all(v is None for v in self.model_dump().values()):
            raise ValueError("At least one field must be provided for update.")
        return self


class ProductResponse(BaseModel):
    id: UUID
    name: str
    description: str | None
    price: Decimal
    stock: int
    is_active: bool
    category_id: UUID
    seller_id: UUID
    category: CategoryResponse | None = None
    images: list[ProductImageResponse] = []
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


# ── Filtering / Pagination ───────────────────────────────────────────────────

VALID_SORT_FIELDS = {
    "price_asc", "price_desc",
    "name_asc", "name_desc",
    "created_at_desc", "created_at_asc",
}


class ProductFilterParams(BaseModel):
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=100)
    category_id: UUID | None = None
    min_price: Decimal | None = Field(default=None, ge=0)
    max_price: Decimal | None = Field(default=None, ge=0)
    seller_id: UUID | None = None
    search: str | None = Field(default=None, max_length=100)
    sort_by: str = Field(default="created_at_desc")

    @field_validator("sort_by")
    @classmethod
    def validate_sort(cls, v: str) -> str:
        if v not in VALID_SORT_FIELDS:
            raise ValueError(f"sort_by must be one of: {', '.join(sorted(VALID_SORT_FIELDS))}")
        return v

    @model_validator(mode="after")
    def validate_price_range(self):
        if self.min_price and self.max_price and self.min_price > self.max_price:
            raise ValueError("min_price cannot exceed max_price.")
        return self

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size


# ── Bulk upload ──────────────────────────────────────────────────────────────

class BulkUploadResult(BaseModel):
    created: int
    skipped: list[dict]
    parse_errors: list[dict] = []
