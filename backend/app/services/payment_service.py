from __future__ import annotations

import uuid
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.order import Order, OrderStatus
from app.models.payment import Payment, PaymentMethod, PaymentStatus
from app.models.user import User, UserRole


class PaymentService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    # ══════════════════════════════════════════════════════════════════════════
    # Initiate payment
    # ══════════════════════════════════════════════════════════════════════════

    async def initiate(
        self, order_id: UUID, method: PaymentMethod, actor: User
    ) -> Payment:
        order = await self._require_order(order_id, actor)

        if order.status != OrderStatus.pending:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Order is in '{order.status.value}' state and cannot accept a payment.",
            )

        existing = await self._get_payment(order_id)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A payment has already been initiated for this order.",
            )

        if method == PaymentMethod.cod:
            return await self._initiate_cod(order)

        if method == PaymentMethod.razorpay:
            return await self._initiate_razorpay(order)

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported payment method: {method}",
        )

    # ══════════════════════════════════════════════════════════════════════════
    # COD
    # ══════════════════════════════════════════════════════════════════════════

    async def confirm_cod(self, order_id: UUID) -> Payment:
        """
        Admin / seller marks a COD order as received.
        Transitions: Payment pending → completed, Order pending → paid.
        """
        payment = await self._require_payment(order_id)

        if payment.payment_method != PaymentMethod.cod:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This order's payment method is not COD.",
            )
        if payment.status != PaymentStatus.pending:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Payment is already in '{payment.status.value}' state.",
            )

        payment.status = PaymentStatus.completed
        payment.order.status = OrderStatus.paid
        await self.db.flush()
        return payment

    # ══════════════════════════════════════════════════════════════════════════
    # Development mock
    # ══════════════════════════════════════════════════════════════════════════

    async def mock_complete(self, order_id: UUID, actor: User) -> Payment:
        """
        Instantly marks a payment as completed without a real gateway.
        The route layer ensures this is only reachable when APP_ENV=development.
        """
        order = await self._require_order(order_id, actor)
        payment = await self._require_payment(order_id)

        if payment.status != PaymentStatus.pending:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Payment is already in '{payment.status.value}' state.",
            )

        payment.status = PaymentStatus.completed
        payment.transaction_id = f"MOCK_{uuid.uuid4().hex[:8].upper()}"
        order.status = OrderStatus.paid

        await self.db.flush()
        return payment

    # ══════════════════════════════════════════════════════════════════════════
    # Queries
    # ══════════════════════════════════════════════════════════════════════════

    async def get_by_order(self, order_id: UUID, actor: User) -> Payment:
        await self._require_order(order_id, actor)   # ownership check
        return await self._require_payment(order_id)

    # ══════════════════════════════════════════════════════════════════════════
    # Razorpay — Phase 2 stubs
    # ══════════════════════════════════════════════════════════════════════════

    async def handle_razorpay_webhook(
        self,
        razorpay_order_id: str,
        razorpay_payment_id: str,
        razorpay_signature: str,
    ) -> Payment:
        """
        ── Phase 2 implementation guide ─────────────────────────────────────

        pip install razorpay

        import razorpay
        from app.core.config import settings

        client = razorpay.Client(
            auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET)
        )

        # 1. Verify Razorpay HMAC signature
        try:
            client.utility.verify_payment_signature({
                "razorpay_order_id":   razorpay_order_id,
                "razorpay_payment_id": razorpay_payment_id,
                "razorpay_signature":  razorpay_signature,
            })
        except razorpay.errors.SignatureVerificationError:
            raise HTTPException(400, "Invalid Razorpay signature.")

        # 2. Look up the Payment by razorpay_order_id
        result = await self.db.execute(
            select(Payment)
            .where(Payment.razorpay_order_id == razorpay_order_id)
            .options(selectinload(Payment.order))
        )
        payment = result.scalar_one_or_none()
        if not payment:
            raise HTTPException(404, "Payment not found for this Razorpay order.")

        # 3. Update fields and order status
        payment.razorpay_payment_id = razorpay_payment_id
        payment.razorpay_signature  = razorpay_signature
        payment.status              = PaymentStatus.completed
        payment.order.status        = OrderStatus.paid
        await self.db.flush()
        return payment
        ──────────────────────────────────────────────────────────────────── """
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail="Razorpay integration is scheduled for Phase 2.",
        )

    # ══════════════════════════════════════════════════════════════════════════
    # Private helpers
    # ══════════════════════════════════════════════════════════════════════════

    async def _initiate_cod(self, order: Order) -> Payment:
        payment = Payment(
            order_id=order.id,
            amount=order.total_amount,
            payment_method=PaymentMethod.cod,
            status=PaymentStatus.pending,
        )
        self.db.add(payment)
        await self.db.flush()
        await self.db.refresh(payment)
        return payment

    async def _initiate_razorpay(self, order: Order) -> Payment:
        """
        ── Phase 2 implementation guide ─────────────────────────────────────

        import razorpay
        from app.core.config import settings

        client = razorpay.Client(
            auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET)
        )
        rp_order = client.order.create({
            "amount":          int(order.total_amount * 100),  # rupees → paise
            "currency":        "INR",
            "receipt":         str(order.id),
            "payment_capture": 1,
        })
        payment = Payment(
            order_id=order.id,
            amount=order.total_amount,
            payment_method=PaymentMethod.razorpay,
            status=PaymentStatus.pending,
            razorpay_order_id=rp_order["id"],
        )
        self.db.add(payment)
        await self.db.flush()
        await self.db.refresh(payment)
        return payment
        ──────────────────────────────────────────────────────────────────── """
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail="Razorpay integration is scheduled for Phase 2.",
        )

    async def _require_order(self, order_id: UUID, actor: User) -> Order:
        result = await self.db.execute(
            select(Order)
            .where(Order.id == order_id)
            .options(selectinload(Order.payment))
        )
        order = result.scalar_one_or_none()
        if not order:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")
        if actor.role != UserRole.admin and order.user_id != actor.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
        return order

    async def _get_payment(self, order_id: UUID) -> Payment | None:
        result = await self.db.execute(
            select(Payment)
            .where(Payment.order_id == order_id)
            .options(selectinload(Payment.order))
        )
        return result.scalar_one_or_none()

    async def _require_payment(self, order_id: UUID) -> Payment:
        payment = await self._get_payment(order_id)
        if not payment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No payment record found for this order.",
            )
        return payment
