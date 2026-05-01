from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.product import Product, ProductImage
from app.models.wishlist import Wishlist, WishlistItem


class WishlistService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    # ══════════════════════════════════════════════════════════════════════════
    # Queries
    # ══════════════════════════════════════════════════════════════════════════

    async def get_wishlist(self, user_id: UUID) -> Wishlist:
        """Returns the wishlist with full product details (creates one if absent)."""
        wishlist = await self._get_or_create(user_id)
        return await self._load_wishlist(wishlist.id)

    # ══════════════════════════════════════════════════════════════════════════
    # Mutations
    # ══════════════════════════════════════════════════════════════════════════

    async def add_item(self, user_id: UUID, product_id: UUID) -> Wishlist:
        await self._require_active_product(product_id)

        wishlist = await self._get_or_create(user_id)

        already_exists = await self.db.scalar(
            select(WishlistItem).where(
                WishlistItem.wishlist_id == wishlist.id,
                WishlistItem.product_id == product_id,
            )
        )
        if already_exists:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Product is already in the wishlist.",
            )

        self.db.add(WishlistItem(wishlist_id=wishlist.id, product_id=product_id))
        await self.db.flush()
        return await self._load_wishlist(wishlist.id)

    async def remove_item(self, user_id: UUID, product_id: UUID) -> None:
        wishlist = await self._get_or_create(user_id)

        result = await self.db.execute(
            select(WishlistItem).where(
                WishlistItem.wishlist_id == wishlist.id,
                WishlistItem.product_id == product_id,
            )
        )
        item = result.scalar_one_or_none()
        if not item:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Product not found in wishlist.",
            )

        await self.db.delete(item)
        await self.db.flush()

    # ══════════════════════════════════════════════════════════════════════════
    # Private helpers
    # ══════════════════════════════════════════════════════════════════════════

    async def _get_or_create(self, user_id: UUID) -> Wishlist:
        result = await self.db.execute(
            select(Wishlist).where(Wishlist.user_id == user_id)
        )
        wishlist = result.scalar_one_or_none()
        if wishlist is None:
            wishlist = Wishlist(user_id=user_id)
            self.db.add(wishlist)
            await self.db.flush()
            await self.db.refresh(wishlist)
        return wishlist

    async def _load_wishlist(self, wishlist_id: UUID) -> Wishlist:
        result = await self.db.execute(
            select(Wishlist)
            .where(Wishlist.id == wishlist_id)
            .options(
                selectinload(Wishlist.items)
                .selectinload(WishlistItem.product)
                .selectinload(Product.images),
                selectinload(Wishlist.items)
                .selectinload(WishlistItem.product)
                .selectinload(Product.category),
            )
        )
        return result.scalar_one()

    async def _require_active_product(self, product_id: UUID) -> Product:
        result = await self.db.execute(
            select(Product).where(Product.id == product_id, Product.is_active == True)
        )
        product = result.scalar_one_or_none()
        if not product:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Product not found or unavailable.",
            )
        return product
