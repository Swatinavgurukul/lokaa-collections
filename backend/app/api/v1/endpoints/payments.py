from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, HTTPException, status

from app.core.config import settings
from app.core.dependencies import CurrentUser, DBSession, require_role
from app.models.user import User, UserRole
from app.schemas.common import APIResponse
from app.schemas.payment import (
    InitiatePaymentRequest,
    PaymentResponse,
    RazorpayWebhookPayload,
)
from app.services.payment_service import PaymentService

router = APIRouter()


@router.post(
    "/initiate",
    response_model=APIResponse[PaymentResponse],
    status_code=status.HTTP_201_CREATED,
    summary="Initiate payment for an order",
)
async def initiate_payment(
    payload: InitiatePaymentRequest,
    db: DBSession,
    current_user: CurrentUser,
):
    """
    Supported methods:
    - **cod** — Creates a pending payment record. Delivery agent confirms on receipt.
    - **razorpay** — Returns a Razorpay order ID for the frontend checkout widget (Phase 2).
    """
    svc = PaymentService(db)
    payment = await svc.initiate(payload.order_id, payload.payment_method, current_user)
    return APIResponse(
        message="Payment initiated.",
        data=PaymentResponse.model_validate(payment),
    )


@router.get(
    "/{order_id}",
    response_model=APIResponse[PaymentResponse],
    summary="Get payment status for an order",
)
async def get_payment(order_id: UUID, db: DBSession, current_user: CurrentUser):
    svc = PaymentService(db)
    payment = await svc.get_by_order(order_id, current_user)
    return APIResponse(data=PaymentResponse.model_validate(payment))


@router.post(
    "/cod/confirm/{order_id}",
    response_model=APIResponse[PaymentResponse],
    summary="Confirm COD receipt (admin / seller)",
)
async def confirm_cod_payment(
    order_id: UUID,
    db: DBSession,
    _: Annotated[User, require_role(UserRole.admin, UserRole.seller)],
):
    """
    Called when the delivery agent physically receives cash.
    Marks Payment → completed and Order → paid.
    """
    svc = PaymentService(db)
    payment = await svc.confirm_cod(order_id)
    return APIResponse(
        message="COD payment confirmed. Order marked as paid.",
        data=PaymentResponse.model_validate(payment),
    )


@router.post(
    "/mock/complete/{order_id}",
    response_model=APIResponse[PaymentResponse],
    summary="[DEV ONLY] Instantly complete a payment",
)
async def mock_complete_payment(
    order_id: UUID,
    db: DBSession,
    current_user: CurrentUser,
):
    """
    Development-only convenience endpoint — simulates a successful gateway callback.

    **Automatically returns 404 in any environment other than `development`.**
    Use this to test the post-payment order flow without a real gateway.
    """
    if settings.APP_ENV != "development":
        # Return a generic 404 so the endpoint's existence is not revealed
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found.")

    svc = PaymentService(db)
    payment = await svc.mock_complete(order_id, current_user)
    return APIResponse(
        message=f"Payment completed (mock). Transaction ID: {payment.transaction_id}",
        data=PaymentResponse.model_validate(payment),
    )


@router.post(
    "/razorpay/webhook",
    include_in_schema=False,   # hidden from Swagger until Phase 2 is live
    summary="[Phase 2] Razorpay payment webhook receiver",
)
async def razorpay_webhook(payload: RazorpayWebhookPayload, db: DBSession):
    """
    Razorpay POSTs here after the customer completes payment in their checkout widget.
    The service verifies the HMAC-SHA256 signature before trusting the payload.
    Full implementation in Phase 2 — see PaymentService.handle_razorpay_webhook().
    """
    svc = PaymentService(db)
    payment = await svc.handle_razorpay_webhook(
        payload.razorpay_order_id,
        payload.razorpay_payment_id,
        payload.razorpay_signature,
    )
    # Razorpay expects a plain 200 acknowledgement
    return {"status": "ok"}
