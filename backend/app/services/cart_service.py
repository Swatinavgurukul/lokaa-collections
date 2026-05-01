from __future__ import annotations

from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.cart import Cart, CartItem
from app.models.product import Product, ProductImage


class CartService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    # ══════════════════════════════════════════════════════════════════════════
    # Cart retrieval
    # ══════════════════════════════════════════════════════════════════════════

    async def get_cart(self, user_id: UUID) -> Cart:
        """Returns the cart with all items + product details (creates if absent)."""
        cart = await self._get_or_create_cart(user_id)

        result = await self.db.execute(
            select(Cart)
            .where(Cart.id == cart.id)
            .options(
                selectinload(Cart.items)
                .selectinload(CartItem.product)
                .selectinload(Product.images),
                selectinload(Cart.items)
                .selectinload(CartItem.product)
                .selectinload(Product.category),
            )
            .execution_options(populate_existing=True)
        )
        return result.scalar_one()

    # ══════════════════════════════════════════════════════════════════════════
    # Cart mutations
    # ══════════════════════════════════════════════════════════════════════════

    async def add_item(
        self, user_id: UUID, product_id: UUID, quantity: int
    ) -> Cart:
        product = await self._require_product(product_id)
        cart = await self._get_or_create_cart(user_id)

        existing = await self._get_item(cart.id, product_id)

        if existing:
            new_qty = existing.quantity + quantity
            self._check_stock(product, new_qty)
            existing.quantity = new_qty
        else:
            self._check_stock(product, quantity)
            self.db.add(CartItem(
                cart_id=cart.id,
                product_id=product_id,
                quantity=quantity,
            ))

        await self.db.flush()
        return await self.get_cart(user_id)

    async def update_item(
        self, user_id: UUID, item_id: UUID, quantity: int
    ) -> Cart:
        item = await self._require_owned_item(item_id, user_id)
        product = await self._require_product(item.product_id)

        self._check_stock(product, quantity)
        item.quantity = quantity

        await self.db.flush()
        return await self.get_cart(user_id)

    async def remove_item(self, user_id: UUID, item_id: UUID) -> None:
        item = await self._require_owned_item(item_id, user_id)
        await self.db.delete(item)
        await self.db.flush()

    async def clear_cart(self, user_id: UUID) -> None:
        cart = await self._get_or_create_cart(user_id)
        await self.db.execute(
            delete(CartItem).where(CartItem.cart_id == cart.id)
        )
        await self.db.flush()

    # ══════════════════════════════════════════════════════════════════════════
    # Private helpers
    # ══════════════════════════════════════════════════════════════════════════

    async def _get_or_create_cart(self, user_id: UUID) -> Cart:
        result = await self.db.execute(
            select(Cart).where(Cart.user_id == user_id)
        )
        cart = result.scalar_one_or_none()
        if cart is None:
            cart = Cart(user_id=user_id)
            self.db.add(cart)
            await self.db.flush()
            await self.db.refresh(cart)
        return cart

    async def _get_item(self, cart_id: UUID, product_id: UUID) -> CartItem | None:
        result = await self.db.execute(
            select(CartItem).where(
                CartItem.cart_id == cart_id,
                CartItem.product_id == product_id,
            )
        )
        return result.scalar_one_or_none()

    async def _require_owned_item(self, item_id: UUID, user_id: UUID) -> CartItem:
        result = await self.db.execute(
            select(CartItem)
            .join(Cart, Cart.id == CartItem.cart_id)
            .where(CartItem.id == item_id, Cart.user_id == user_id)
        )
        item = result.scalar_one_or_none()
        if item is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Cart item not found.",
            )
        return item

    async def _require_product(self, product_id: UUID) -> Product:
        result = await self.db.execute(
            select(Product).where(
                Product.id == product_id,
                Product.is_active == True,
            )
        )
        product = result.scalar_one_or_none()
        if product is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Product not found or no longer available.",
            )
        return product

    @staticmethod
    def _check_stock(product: Product, requested_qty: int) -> None:
        if product.stock < requested_qty:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    f"Insufficient stock for '{product.name}'. "
                    f"Requested: {requested_qty}, available: {product.stock}."
                ),
            )
