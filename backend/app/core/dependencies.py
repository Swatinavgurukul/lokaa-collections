from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import decode_token
from app.db.session import get_db
from app.models.user import User, UserRole

# ── Database session ────────────────────────────────────────────────────────

DBSession = Annotated[AsyncSession, Depends(get_db)]

# ── Bearer token extractor ──────────────────────────────────────────────────

_bearer = HTTPBearer(auto_error=True)


async def get_current_user(
    db: DBSession,
    credentials: HTTPAuthorizationCredentials = Depends(_bearer),
) -> User:
    """
    Validates the Bearer token and returns the matching active User.
    Raises 401 for any invalid / expired / missing token condition.
    """
    auth_error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired token.",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        claims = decode_token(credentials.credentials)
    except JWTError:
        raise auth_error

    if claims.get("type") != "access":
        # Reject refresh tokens being used as access tokens
        raise auth_error

    user_id: str | None = claims.get("sub")
    if not user_id:
        raise auth_error

    result = await db.execute(select(User).where(User.id == UUID(user_id)))
    user = result.scalar_one_or_none()

    if user is None or not user.is_active:
        raise auth_error

    return user


# Reusable annotated type — inject this into routes instead of repeating Depends(...)
CurrentUser = Annotated[User, Depends(get_current_user)]


# ── Role-based access control ───────────────────────────────────────────────

def require_role(*roles: UserRole):
    """
    Dependency factory for role-based access control.

    Usage in a route:
        async def admin_only(user: Annotated[User, require_role(UserRole.admin)]):
            ...

    Or as a route-level guard (user not injected):
        @router.get("/secret", dependencies=[require_role(UserRole.admin, UserRole.seller)])
        async def secret():
            ...
    """

    async def _enforce(current_user: CurrentUser) -> User:
        if current_user.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Allowed roles: {[r.value for r in roles]}",
            )
        return current_user

    return Depends(_enforce)


# ── Convenience type aliases for common role guards ─────────────────────────

AdminUser = Annotated[User, require_role(UserRole.admin)]
SellerUser = Annotated[User, require_role(UserRole.seller, UserRole.admin)]
