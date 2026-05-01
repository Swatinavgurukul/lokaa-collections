from decimal import Decimal
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.cart import Cart, CartItem
from app.models.order import (
    Order,
    OrderItem,
    OrderStatus,
    VALID_STATUS_TRANSITIONS,
)
from app.models.payment import PaymentStatus
from app.models.product import Product
from app.models.user import User, UserRole


class OrderService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    # ══════════════════════════════════════════════════════════════════════════
    # Checkout — core transactional operation
    # ══════════════════════════════════════════════════════════════════════════

    async def create_order_from_cart(self, user_id: UUID) -> Order:
        """
        Converts the user's cart into an Order inside a single DB transaction:
          1. Load cart items.
          2. Lock each product row (SELECT FOR UPDATE) to prevent race conditions.
          3. Validate stock for every item atomically.
          4. Decrement stock.
          5. Create Order + OrderItem snapshots (price + name captured at this moment).
          6. Clear the cart.

        If any product is out of stock the entire operation is rolled back by the
        exception handler in get_db().
        """
        cart_result = await self.db.execute(
            select(Cart)
            .where(Cart.user_id == user_id)
            .options(selectinload(Cart.items))
        )
        cart = cart_result.scalar_one_or_none()

        if not cart or not cart.items:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot place an order from an empty cart.",
            )

        total = Decimal("0.00")
        snapshot_items: list[dict] = []

        for cart_item in cart.items:
            # Row-level lock prevents two concurrent checkouts from both
            # succeeding when only one unit of stock remains.
            product_result = await self.db.execute(
                select(Product)
                .where(Product.id == cart_item.product_id, Product.is_active == True)
                .with_for_update()
            )
            product = product_result.scalar_one_or_none()

            if product is None:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="One or more products in your cart are no longer available.",
                )

            if product.stock < cart_item.quantity:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=(
                        f"Insufficient stock for '{product.name}'. "
                        f"Requested: {cart_item.quantity}, available: {product.stock}."
                    ),
                )

            snapshot_items.append({
                "product_id":   product.id,
                "product_name": product.name,        # snapshot — immune to future renames
                "quantity":     cart_item.quantity,
                "price":        product.price,       # snapshot — immune to future price changes
            })
            total += product.price * cart_item.quantity
            product.stock -= cart_item.quantity      # decrement inside the same transaction

        # Persist Order
        order = Order(user_id=user_id, total_amount=total)
        self.db.add(order)
        await self.db.flush()   # generates order.id without committing

        # Persist OrderItems
        for data in snapshot_items:
            self.db.add(OrderItem(order_id=order.id, **data))

        # Wipe the cart
        await self.db.execute(
            delete(CartItem).where(CartItem.cart_id == cart.id)
        )

        await self.db.flush()
        return await self._load_order(order.id)

    # ══════════════════════════════════════════════════════════════════════════
    # Queries
    # ══════════════════════════════════════════════════════════════════════════

    async def list_orders(self, user_id: UUID) -> list[Order]:
        result = await self.db.execute(
            select(Order)
            .where(Order.user_id == user_id)
            .options(selectinload(Order.items), selectinload(Order.payment))
            .order_by(Order.created_at.desc())
        )
        return list(result.scalars().all())

    async def list_all_orders(self) -> list[Order]:
        """Admin/seller: all orders across every user, newest first."""
        result = await self.db.execute(
            select(Order)
            .options(selectinload(Order.items), selectinload(Order.payment))
            .order_by(Order.created_at.desc())
        )
        return list(result.scalars().all())

    async def get_order(self, order_id: UUID, actor: User) -> Order:
        order = await self._load_order(order_id)
        if actor.role != UserRole.admin and order.user_id != actor.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have access to this order.",
            )
        return order

    # ══════════════════════════════════════════════════════════════════════════
    # Status transitions
    # ══════════════════════════════════════════════════════════════════════════

    async def update_status(
        self, order_id: UUID, new_status: OrderStatus, actor: User
    ) -> Order:
        order = await self._load_order(order_id)

        allowed = VALID_STATUS_TRANSITIONS.get(order.status, [])
        if new_status not in allowed:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    f"Cannot move order from '{order.status.value}' to '{new_status.value}'. "
                    f"Allowed next statuses: "
                    f"{[s.value for s in allowed] or ['none — terminal state']}."
                ),
            )

        if new_status == OrderStatus.cancelled:
            await self._restore_stock(order)
            # Void any pending payment so it can't be confirmed later
            if order.payment and order.payment.status == PaymentStatus.pending:
                order.payment.status = PaymentStatus.failed

        order.status = new_status
        await self.db.flush()
        return await self._load_order(order_id)

    async def cancel_order(self, order_id: UUID, actor: User) -> Order:
        """Customer cancels their own order; admin can cancel any order."""
        order = await self._load_order(order_id)

        if actor.role != UserRole.admin and order.user_id != actor.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only cancel your own orders.",
            )

        allowed = VALID_STATUS_TRANSITIONS.get(order.status, [])
        if OrderStatus.cancelled not in allowed:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Orders in '{order.status.value}' state cannot be cancelled.",
            )

        await self._restore_stock(order)

        if order.payment and order.payment.status == PaymentStatus.pending:
            order.payment.status = PaymentStatus.failed

        order.status = OrderStatus.cancelled
        await self.db.flush()
        return await self._load_order(order_id)

    # ══════════════════════════════════════════════════════════════════════════
    # Private helpers
    # ══════════════════════════════════════════════════════════════════════════

    async def _load_order(self, order_id: UUID) -> Order:
        result = await self.db.execute(
            select(Order)
            .where(Order.id == order_id)
            .options(
                selectinload(Order.items),
                selectinload(Order.payment),
            )
        )
        order = result.scalar_one_or_none()
        if not order:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Order not found.",
            )
        return order

    async def _restore_stock(self, order: Order) -> None:
        """
        Returns each item's quantity to the product's stock.
        Called when an order is cancelled. Uses row-level locking to stay
        consistent with concurrent checkout operations.
        """
        for item in order.items:
            if item.product_id is None:
                continue  # product was hard-deleted — nothing to restore
            result = await self.db.execute(
                select(Product)
                .where(Product.id == item.product_id)
                .with_for_update()
            )
            product = result.scalar_one_or_none()
            if product:
                product.stock += item.quantity

        await self.db.flush()
