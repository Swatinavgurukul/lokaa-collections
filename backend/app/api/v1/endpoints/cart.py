from fastapi import APIRouter, status

from app.core.dependencies import CurrentUser, DBSession
from app.schemas.cart import AddToCartRequest, CartResponse, UpdateCartItemRequest
from app.schemas.common import APIResponse
from app.services.cart_service import CartService

router = APIRouter()


@router.get(
    "",
    response_model=APIResponse[CartResponse],
    summary="Get current user's cart",
)
async def get_cart(db: DBSession, current_user: CurrentUser):
    """Returns the cart with all items, product details, and computed totals."""
    svc = CartService(db)
    cart = await svc.get_cart(current_user.id)
    return APIResponse(data=CartResponse.model_validate(cart))


@router.post(
    "/items",
    response_model=APIResponse[CartResponse],
    status_code=status.HTTP_201_CREATED,
    summary="Add a product to the cart",
)
async def add_to_cart(
    payload: AddToCartRequest,
    db: DBSession,
    current_user: CurrentUser,
):
    """
    Adds the requested quantity to the cart.
    If the product is already in the cart, the quantities are summed.
    Raises **409** if the combined quantity exceeds available stock.
    """
    svc = CartService(db)
    cart = await svc.add_item(current_user.id, payload.product_id, payload.quantity)
    return APIResponse(
        message="Item added to cart.", data=CartResponse.model_validate(cart)
    )


@router.patch(
    "/items/{item_id}",
    response_model=APIResponse[CartResponse],
    summary="Update the quantity of a cart item",
)
async def update_cart_item(
    item_id: str,
    payload: UpdateCartItemRequest,
    db: DBSession,
    current_user: CurrentUser,
):
    """
    Sets the cart item quantity to the supplied value (not a delta).
    Use `DELETE /cart/items/{item_id}` to remove an item entirely.
    Raises **409** if the new quantity exceeds available stock.
    """
    from uuid import UUID
    svc = CartService(db)
    cart = await svc.update_item(current_user.id, UUID(item_id), payload.quantity)
    return APIResponse(
        message="Cart item updated.", data=CartResponse.model_validate(cart)
    )


@router.delete(
    "/items/{item_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Remove a single item from the cart",
)
async def remove_cart_item(
    item_id: str,
    db: DBSession,
    current_user: CurrentUser,
):
    from uuid import UUID
    svc = CartService(db)
    await svc.remove_item(current_user.id, UUID(item_id))


@router.delete(
    "",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Clear all items from the cart",
)
async def clear_cart(db: DBSession, current_user: CurrentUser):
    svc = CartService(db)
    await svc.clear_cart(current_user.id)
