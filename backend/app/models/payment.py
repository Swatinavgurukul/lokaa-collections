from __future__ import annotations

import enum
import uuid
from decimal import Decimal
from typing import TYPE_CHECKING, Optional

from sqlalchemy import Enum, ForeignKey, Numeric, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.order import Order


class PaymentMethod(str, enum.Enum):
    cod      = "cod"
    razorpay = "razorpay"


class PaymentStatus(str, enum.Enum):
    pending   = "pending"
    completed = "completed"
    failed    = "failed"
    refunded  = "refunded"


class Payment(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "payments"

    amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    payment_method: Mapped[PaymentMethod] = mapped_column(
        Enum(PaymentMethod, name="paymentmethod"), nullable=False
    )
    status: Mapped[PaymentStatus] = mapped_column(
        Enum(PaymentStatus, name="paymentstatus"),
        default=PaymentStatus.pending,
        nullable=False,
        index=True,
    )

    # Generic transaction reference used by COD and future gateways
    transaction_id: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    # ── Razorpay Phase 2 fields ───────────────────────────────────────────────
    # These columns are present in the schema now so the Phase 2 migration is
    # a no-op — only the service logic needs to be filled in.
    razorpay_order_id:   Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    razorpay_payment_id: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    razorpay_signature:  Mapped[Optional[str]] = mapped_column(String(512), nullable=True)

    # unique=True enforces the one-payment-per-order invariant at DB level
    order_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("orders.id", ondelete="CASCADE"),
        nullable=False, unique=True, index=True,
    )

    order: Mapped[Order] = relationship(back_populates="payment", lazy="noload")

    def __repr__(self) -> str:
        return f"<Payment order={self.order_id} method={self.payment_method} status={self.status}>"
