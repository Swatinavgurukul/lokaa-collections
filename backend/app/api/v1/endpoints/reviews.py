from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query, status

from app.core.dependencies import CurrentUser, DBSession
from app.schemas.common import APIResponse
from app.schemas.review import (
    ProductReviewSummary,
    ReviewCreateRequest,
    ReviewResponse,
    ReviewerInfo,
    ReviewUpdateRequest,
)
from app.services.review_service import ReviewService

router = APIRouter()


@router.post(
    "",
    response_model=APIResponse[ReviewResponse],
    status_code=status.HTTP_201_CREATED,
    summary="Submit a product review",
)
async def add_review(
    payload: ReviewCreateRequest,
    db: DBSession,
    current_user: CurrentUser,
):
    """
    - Rating must be between **1** and **5**.
    - Returns **409** if the user has already reviewed this product.
    - Returns **404** if the product does not exist.
    """
    svc = ReviewService(db)
    review = await svc.add_review(current_user.id, payload)
    return APIResponse(
        message="Review submitted.",
        data=_to_response(review),
    )


@router.patch(
    "/{review_id}",
    response_model=APIResponse[ReviewResponse],
    summary="Update your review",
)
async def update_review(
    review_id: UUID,
    payload: ReviewUpdateRequest,
    db: DBSession,
    current_user: CurrentUser,
):
    """Admins can update any review. Customers can only update their own."""
    svc = ReviewService(db)
    review = await svc.update_review(review_id, current_user, payload)
    return APIResponse(
        message="Review updated.",
        data=_to_response(review),
    )


@router.delete(
    "/{review_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a review",
)
async def delete_review(
    review_id: UUID,
    db: DBSession,
    current_user: CurrentUser,
):
    """Admins can delete any review. Customers can only delete their own."""
    svc = ReviewService(db)
    await svc.delete_review(review_id, current_user)


@router.get(
    "/product/{product_id}",
    response_model=APIResponse[ProductReviewSummary],
    summary="Get all reviews for a product",
)
async def get_product_reviews(
    product_id: UUID,
    db: DBSession,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
):
    """
    Returns paginated reviews alongside:
    - **total_reviews** — total count for this product
    - **avg_rating** — mean rating rounded to 2 decimal places (`null` if no reviews)
    """
    svc = ReviewService(db)
    reviews, total, avg_rating = await svc.get_product_reviews(
        product_id, page=page, page_size=page_size
    )

    review_responses = [
        ReviewResponse(
            id=r.id,
            product_id=r.product_id,
            rating=r.rating,
            comment=r.comment,
            reviewer=ReviewerInfo.model_validate(r.user) if r.user else None,
            created_at=r.created_at,
            updated_at=r.updated_at,
        )
        for r in reviews
    ]

    return APIResponse(
        data=ProductReviewSummary(
            product_id=product_id,
            total_reviews=total,
            avg_rating=avg_rating,
            reviews=review_responses,
        )
    )


@router.get(
    "/me",
    response_model=APIResponse[list[ReviewResponse]],
    summary="Get all reviews written by the current user",
)
async def get_my_reviews(db: DBSession, current_user: CurrentUser):
    svc = ReviewService(db)
    reviews = await svc.get_user_reviews(current_user.id)
    return APIResponse(data=[_to_response(r) for r in reviews])


# ── Helpers ──────────────────────────────────────────────────────────────────

def _to_response(review) -> ReviewResponse:
    """Builds a ReviewResponse, populating reviewer if the relation was loaded."""
    return ReviewResponse(
        id=review.id,
        product_id=review.product_id,
        rating=review.rating,
        comment=review.comment,
        reviewer=ReviewerInfo.model_validate(review.user) if review.user else None,
        created_at=review.created_at,
        updated_at=review.updated_at,
    )
