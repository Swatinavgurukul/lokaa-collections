from __future__ import annotations

from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, computed_field

from app.schemas.product import ProductResponse


# ── Requests ─────────────────────────────────────────────────────────────────

class AddToCartRequest(BaseModel):
    product_id: UUID
    quantity: int = Field(..., ge=1, le=100, examples=[2])


class UpdateCartItemRequest(BaseModel):
    quantity: int = Field(..., ge=1, le=100, examples=[3])


# ── Responses ────────────────────────────────────────────────────────────────

class CartItemResponse(BaseModel):
    id: UUID
    cart_id: UUID
    product_id: UUID
    quantity: int
    product: ProductResponse | None = None

    @computed_field
    @property
    def subtotal(self) -> Decimal:
        if self.product:
            return self.product.price * self.quantity
        return Decimal("0.00")

    model_config = ConfigDict(from_attributes=True)


class CartResponse(BaseModel):
    id: UUID
    user_id: UUID
    items: list[CartItemResponse] = []

    @computed_field
    @property
    def total_items(self) -> int:
        return sum(item.quantity for item in self.items)

    @computed_field
    @property
    def total_price(self) -> Decimal:
        return sum(item.subtotal for item in self.items)

    model_config = ConfigDict(from_attributes=True)
