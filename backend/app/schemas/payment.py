from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict

from app.models.payment import PaymentMethod, PaymentStatus


# ── Requests ─────────────────────────────────────────────────────────────────

class InitiatePaymentRequest(BaseModel):
    order_id: UUID
    payment_method: PaymentMethod


# ── Responses ────────────────────────────────────────────────────────────────

class PaymentResponse(BaseModel):
    id: UUID
    order_id: UUID
    amount: Decimal
    payment_method: PaymentMethod
    status: PaymentStatus
    transaction_id: str | None = None
    # Razorpay fields — null until Phase 2 is activated
    razorpay_order_id:   str | None = None
    razorpay_payment_id: str | None = None
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


# ── Razorpay Phase 2 structures ───────────────────────────────────────────────

class RazorpayCheckoutData(BaseModel):
    """
    Returned to the frontend when Razorpay payment is initiated (Phase 2).
    The frontend uses this to render the Razorpay checkout widget.
    """
    razorpay_order_id: str
    amount_paise: int      # Razorpay expects amounts in the smallest currency unit
    currency: str = "INR"
    key_id: str            # public key — safe to expose to frontend
    order_id: str          # Lokaa internal order UUID


class RazorpayWebhookPayload(BaseModel):
    """
    Payload sent by Razorpay after the user completes payment (Phase 2).
    The service verifies the HMAC signature before trusting this data.
    """
    razorpay_order_id:   str
    razorpay_payment_id: str
    razorpay_signature:  str
