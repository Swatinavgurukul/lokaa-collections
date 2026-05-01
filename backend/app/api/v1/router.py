from fastapi import APIRouter

from app.api.v1.endpoints.auth import router as auth_router
from app.api.v1.endpoints.cart import router as cart_router
from app.api.v1.endpoints.orders import router as orders_router
from app.api.v1.endpoints.payments import router as payments_router
from app.api.v1.endpoints.products import router as products_router
from app.api.v1.endpoints.reviews import router as reviews_router
from app.api.v1.endpoints.wishlist import router as wishlist_router

api_router = APIRouter()

api_router.include_router(auth_router,     prefix="/auth",      tags=["Auth"])
api_router.include_router(products_router, prefix="/products",  tags=["Products"])
api_router.include_router(cart_router,     prefix="/cart",      tags=["Cart"])
api_router.include_router(orders_router,   prefix="/orders",    tags=["Orders"])
api_router.include_router(payments_router, prefix="/payments",  tags=["Payments"])
api_router.include_router(wishlist_router, prefix="/wishlist",  tags=["Wishlist"])
api_router.include_router(reviews_router,  prefix="/reviews",   tags=["Reviews"])


@api_router.get("/health", tags=["Health"])
async def health_check():
    """Liveness probe — confirms the API is running."""
    return {"status": "ok", "service": "lokaa-collections-api"}
