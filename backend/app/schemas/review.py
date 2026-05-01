from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator


# ── Requests ─────────────────────────────────────────────────────────────────

class ReviewCreateRequest(BaseModel):
    product_id: UUID
    rating: int = Field(..., ge=1, le=5, examples=[4])
    comment: str | None = Field(
        default=None,
        max_length=2000,
        examples=["Beautiful saree, exactly as described."],
    )


class ReviewUpdateRequest(BaseModel):
    rating: int | None = Field(default=None, ge=1, le=5)
    comment: str | None = Field(default=None, max_length=2000)

    @model_validator(mode="after")
    def at_least_one_field(self):
        if self.rating is None and self.comment is None:
            raise ValueError("Provide at least one of: rating, comment.")
        return self


# ── Responses ────────────────────────────────────────────────────────────────

class ReviewerInfo(BaseModel):
    """Minimal public user info shown alongside a review."""
    id: UUID
    name: str
    model_config = ConfigDict(from_attributes=True)


class ReviewResponse(BaseModel):
    id: UUID
    product_id: UUID
    rating: int
    comment: str | None
    reviewer: ReviewerInfo | None = None   # populated when listing by product
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


class ProductReviewSummary(BaseModel):
    """Aggregate wrapper returned by GET /reviews/product/{product_id}."""
    product_id: UUID
    total_reviews: int
    avg_rating: float | None       # None when there are no reviews
    reviews: list[ReviewResponse]
