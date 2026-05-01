from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, computed_field

from app.schemas.product import ProductResponse


# ── Requests ─────────────────────────────────────────────────────────────────

class AddToWishlistRequest(BaseModel):
    product_id: UUID


# ── Responses ────────────────────────────────────────────────────────────────

class WishlistItemResponse(BaseModel):
    id: UUID
    product_id: UUID
    product: ProductResponse | None = None
    created_at: datetime          # when this item was wishlisted

    model_config = ConfigDict(from_attributes=True)


class WishlistResponse(BaseModel):
    id: UUID
    user_id: UUID
    items: list[WishlistItemResponse] = []

    @computed_field
    @property
    def total_items(self) -> int:
        return len(self.items)

    model_config = ConfigDict(from_attributes=True)
