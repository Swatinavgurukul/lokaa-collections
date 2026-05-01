from __future__ import annotations

from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.product import Product
from app.models.review import Review
from app.models.user import User, UserRole
from app.schemas.review import ReviewCreateRequest, ReviewUpdateRequest


class ReviewService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    # ══════════════════════════════════════════════════════════════════════════
    # Create / update / delete
    # ══════════════════════════════════════════════════════════════════════════

    async def add_review(self, user_id: UUID, payload: ReviewCreateRequest) -> Review:
        await self._require_product(payload.product_id)

        # Enforce the one-review-per-user-per-product rule before hitting the DB
        # constraint, so we can return a clear error message rather than a 500.
        duplicate = await self.db.scalar(
            select(Review).where(
                Review.user_id == user_id,
                Review.product_id == payload.product_id,
            )
        )
        if duplicate:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="You have already reviewed this product.",
            )

        review = Review(
            user_id=user_id,
            product_id=payload.product_id,
            rating=payload.rating,
            comment=payload.comment,
        )
        self.db.add(review)
        await self.db.flush()
        return await self._load_review(review.id)

    async def update_review(
        self, review_id: UUID, actor: User, payload: ReviewUpdateRequest
    ) -> Review:
        review = await self._require_review(review_id)
        self._assert_ownership(review, actor)

        for field, value in payload.model_dump(exclude_unset=True).items():
            setattr(review, field, value)

        await self.db.flush()
        return await self._load_review(review_id)

    async def delete_review(self, review_id: UUID, actor: User) -> None:
        review = await self._require_review(review_id)
        self._assert_ownership(review, actor)
        await self.db.delete(review)
        await self.db.flush()

    # ══════════════════════════════════════════════════════════════════════════
    # Queries
    # ══════════════════════════════════════════════════════════════════════════

    async def get_product_reviews(
        self,
        product_id: UUID,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[Review], int, float | None]:
        """
        Returns (reviews, total_count, avg_rating).
        avg_rating is None when the product has no reviews.
        """
        await self._require_product(product_id)

        base_where = Review.product_id == product_id

        # Count and average in a single query
        agg_result = await self.db.execute(
            select(
                func.count(Review.id).label("total"),
                func.avg(Review.rating).label("avg"),
            ).where(base_where)
        )
        agg = agg_result.one()
        total: int = agg.total or 0
        avg_rating: float | None = round(float(agg.avg), 2) if agg.avg else None

        # Paginated reviews with reviewer info
        reviews_result = await self.db.execute(
            select(Review)
            .where(base_where)
            .options(selectinload(Review.user))
            .order_by(Review.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        reviews = list(reviews_result.scalars().all())
        return reviews, total, avg_rating

    async def get_user_reviews(self, user_id: UUID) -> list[Review]:
        """Lists all reviews written by a user, newest first."""
        result = await self.db.execute(
            select(Review)
            .where(Review.user_id == user_id)
            .options(selectinload(Review.product))
            .order_by(Review.created_at.desc())
        )
        return list(result.scalars().all())

    # ══════════════════════════════════════════════════════════════════════════
    # Private helpers
    # ══════════════════════════════════════════════════════════════════════════

    async def _require_product(self, product_id: UUID) -> Product:
        result = await self.db.execute(
            select(Product).where(Product.id == product_id)
        )
        product = result.scalar_one_or_none()
        if not product:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Product not found.",
            )
        return product

    async def _require_review(self, review_id: UUID) -> Review:
        result = await self.db.execute(
            select(Review).where(Review.id == review_id)
        )
        review = result.scalar_one_or_none()
        if not review:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Review not found.",
            )
        return review

    async def _load_review(self, review_id: UUID) -> Review:
        result = await self.db.execute(
            select(Review)
            .where(Review.id == review_id)
            .options(selectinload(Review.user))
        )
        return result.scalar_one()

    @staticmethod
    def _assert_ownership(review: Review, actor: User) -> None:
        if actor.role == UserRole.admin:
            return
        if review.user_id != actor.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only modify your own reviews.",
            )
