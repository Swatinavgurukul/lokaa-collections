from __future__ import annotations

import enum
import uuid
from decimal import Decimal
from typing import TYPE_CHECKING, Optional

from sqlalchemy import Enum, ForeignKey, Integer, Numeric, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.payment import Payment
    from app.models.product import Product
    from app.models.user import User


class OrderStatus(str, enum.Enum):
    pending   = "pending"
    paid      = "paid"
    shipped   = "shipped"
    delivered = "delivered"
    cancelled = "cancelled"


# Valid next states for each current state — enforced in the service layer
VALID_STATUS_TRANSITIONS: dict[OrderStatus, list[OrderStatus]] = {
    OrderStatus.pending:   [OrderStatus.paid, OrderStatus.cancelled],
    OrderStatus.paid:      [OrderStatus.shipped, OrderStatus.cancelled],
    OrderStatus.shipped:   [OrderStatus.delivered],
    OrderStatus.delivered: [],   # terminal
    OrderStatus.cancelled: [],   # terminal
}


class Order(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "orders"

    total_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    status: Mapped[OrderStatus] = mapped_column(
        Enum(OrderStatus, name="orderstatus"),
        default=OrderStatus.pending,
        nullable=False,
        index=True,
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False, index=True,
    )

    user: Mapped[User] = relationship(lazy="noload")
    items: Mapped[list[OrderItem]] = relationship(
        back_populates="order", cascade="all, delete-orphan", lazy="noload"
    )
    # uselist=False — one Payment per Order
    payment: Mapped[Optional[Payment]] = relationship(
        back_populates="order", uselist=False, lazy="noload"
    )

    def __repr__(self) -> str:
        return f"<Order id={self.id} status={self.status} total={self.total_amount}>"


class OrderItem(Base, UUIDPrimaryKeyMixin):
    """
    Immutable snapshot of a cart item at checkout time.
    price and product_name are captured so order history is unaffected
    by future product edits or deletions.
    """
    __tablename__ = "order_items"

    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    price: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    product_name: Mapped[str] = mapped_column(String(255), nullable=False)

    order_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("orders.id", ondelete="CASCADE"),
        nullable=False, index=True,
    )
    # SET NULL so order history survives product deletion
    product_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("products.id", ondelete="SET NULL"),
        nullable=True, index=True,
    )

    order: Mapped[Order] = relationship(back_populates="items", lazy="noload")
    product: Mapped[Optional[Product]] = relationship(lazy="noload")
