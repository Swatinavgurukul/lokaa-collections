from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, computed_field

from app.models.order import OrderStatus


class OrderItemResponse(BaseModel):
    id: UUID
    product_id: UUID | None   # nullable — product may be deleted after order
    product_name: str          # immutable snapshot captured at checkout
    quantity: int
    price: Decimal             # price snapshot at checkout

    @computed_field
    @property
    def subtotal(self) -> Decimal:
        return self.price * self.quantity

    model_config = ConfigDict(from_attributes=True)


class OrderResponse(BaseModel):
    id: UUID
    user_id: UUID
    total_amount: Decimal
    status: OrderStatus
    items: list[OrderItemResponse] = []
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


class OrderStatusUpdateRequest(BaseModel):
    """Admin-only: move an order to the supplied status (transitions validated in service)."""
    status: OrderStatus
