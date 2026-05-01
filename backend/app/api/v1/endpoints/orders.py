from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, status

from app.core.dependencies import CurrentUser, DBSession, require_role
from app.models.user import User, UserRole
from app.schemas.common import APIResponse
from app.schemas.order import OrderResponse, OrderStatusUpdateRequest
from app.services.order_service import OrderService

router = APIRouter()

AdminUser       = Annotated[User, require_role(UserRole.admin)]
AdminSellerUser = Annotated[User, require_role(UserRole.admin, UserRole.seller)]


@router.post(
    "",
    response_model=APIResponse[OrderResponse],
    status_code=status.HTTP_201_CREATED,
    summary="Place an order from the current cart",
)
async def create_order(db: DBSession, current_user: CurrentUser):
    """
    Atomically converts the authenticated user's cart into a confirmed order.

    - Validates every item's stock (with row-level DB locks).
    - Decrements stock for each product.
    - Captures a price + name snapshot in every OrderItem.
    - Clears the cart on success.

    Returns **409** if any product has insufficient stock.
    """
    svc = OrderService(db)
    order = await svc.create_order_from_cart(current_user.id)
    return APIResponse(
        message="Order placed successfully.",
        data=OrderResponse.model_validate(order),
    )


@router.get(
    "",
    response_model=APIResponse[list[OrderResponse]],
    summary="List the current user's orders",
)
async def list_orders(db: DBSession, current_user: CurrentUser):
    svc = OrderService(db)
    orders = await svc.list_orders(current_user.id)
    return APIResponse(data=[OrderResponse.model_validate(o) for o in orders])


@router.get(
    "/{order_id}",
    response_model=APIResponse[OrderResponse],
    summary="Get a single order by ID",
)
async def get_order(order_id: UUID, db: DBSession, current_user: CurrentUser):
    svc = OrderService(db)
    order = await svc.get_order(order_id, current_user)
    return APIResponse(data=OrderResponse.model_validate(order))


@router.get(
    "/user/{user_id}",
    response_model=APIResponse[list[OrderResponse]],
    summary="Get all orders for a specific user (admin/seller only)",
)
async def list_orders_for_user(
    user_id: UUID,
    db: DBSession,
    _: AdminSellerUser,
):
    """Returns the complete order history for any given user. Requires admin or seller role."""
    svc = OrderService(db)
    orders = await svc.list_orders(user_id)
    return APIResponse(data=[OrderResponse.model_validate(o) for o in orders])


@router.patch(
    "/{order_id}/status",
    response_model=APIResponse[OrderResponse],
    summary="Update order status (admin only)",
)
async def update_order_status(
    order_id: UUID,
    payload: OrderStatusUpdateRequest,
    db: DBSession,
    current_user: AdminUser,
):
    """
    Transitions the order to the supplied status.
    Only valid state-machine moves are allowed (e.g. pending → paid, not delivered → pending).
    Cancelling via this endpoint also restores product stock.
    """
    svc = OrderService(db)
    order = await svc.update_status(order_id, payload.status, actor=current_user)
    return APIResponse(
        message=f"Order status updated to '{payload.status.value}'.",
        data=OrderResponse.model_validate(order),
    )


@router.post(
    "/{order_id}/cancel",
    response_model=APIResponse[OrderResponse],
    summary="Cancel an order",
)
async def cancel_order(order_id: UUID, db: DBSession, current_user: CurrentUser):
    """
    Customers can cancel their own pending or paid orders.
    Admins can cancel any order.
    Stock is restored automatically on cancellation.
    """
    svc = OrderService(db)
    order = await svc.cancel_order(order_id, current_user)
    return APIResponse(
        message="Order cancelled. Stock has been restored.",
        data=OrderResponse.model_validate(order),
    )
