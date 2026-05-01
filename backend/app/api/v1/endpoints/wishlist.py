from uuid import UUID

from fastapi import APIRouter, status

from app.core.dependencies import CurrentUser, DBSession
from app.schemas.common import APIResponse
from app.schemas.wishlist import AddToWishlistRequest, WishlistResponse
from app.services.wishlist_service import WishlistService

router = APIRouter()


@router.get(
    "",
    response_model=APIResponse[WishlistResponse],
    summary="Get the current user's wishlist",
)
async def get_wishlist(db: DBSession, current_user: CurrentUser):
    """Returns the wishlist with full product details. Creates an empty one on first access."""
    svc = WishlistService(db)
    wishlist = await svc.get_wishlist(current_user.id)
    return APIResponse(data=WishlistResponse.model_validate(wishlist))


@router.post(
    "/items",
    response_model=APIResponse[WishlistResponse],
    status_code=status.HTTP_201_CREATED,
    summary="Add a product to the wishlist",
)
async def add_to_wishlist(
    payload: AddToWishlistRequest,
    db: DBSession,
    current_user: CurrentUser,
):
    """
    Returns **409** if the product is already wishlisted.
    Returns **404** if the product does not exist or is inactive.
    """
    svc = WishlistService(db)
    wishlist = await svc.add_item(current_user.id, payload.product_id)
    return APIResponse(
        message="Product added to wishlist.",
        data=WishlistResponse.model_validate(wishlist),
    )


@router.delete(
    "/items/{product_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Remove a product from the wishlist",
)
async def remove_from_wishlist(
    product_id: UUID,
    db: DBSession,
    current_user: CurrentUser,
):
    svc = WishlistService(db)
    await svc.remove_item(current_user.id, product_id)
