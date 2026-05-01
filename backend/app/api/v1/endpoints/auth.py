from __future__ import annotations

import logging
from typing import Optional

from fastapi import APIRouter, Query, status

from app.core.config import settings
from app.core.dependencies import AdminUser, CurrentUser, DBSession
from app.core.security import create_access_token, create_refresh_token
from app.models.user import UserRole
from app.schemas.auth import (
    LoginRequest,
    SendOTPRequest,
    SendOTPResponse,
    SignupRequest,
    TokenResponse,
    UpdateProfileRequest,
    UserResponse,
)
from app.schemas.common import APIResponse, PaginatedResponse
from app.services.auth_service import AuthService
from app.services.otp_service import OTPService

router = APIRouter()
logger = logging.getLogger(__name__)


# ── OTP ───────────────────────────────────────────────────────────────────────

@router.post(
    "/send-otp",
    response_model=APIResponse[SendOTPResponse],
    summary="Send a 6-digit OTP to an email or phone number",
)
async def send_otp(payload: SendOTPRequest, db: DBSession):
    """
    Generates a 6-digit OTP valid for 10 minutes.

    In development (`APP_DEBUG=true`) the OTP is returned in the response body
    so you can test without a real email / SMS gateway.
    In production, integrate this endpoint with an SMS or email provider.
    """
    svc = OTPService(db)
    code = await svc.create_otp(payload.identifier)

    # Always log to server console for easy dev testing
    logger.info("OTP for %s: %s", payload.identifier, code)

    dev_otp = code if settings.APP_DEBUG else None
    return APIResponse(
        message=f"OTP sent to {payload.identifier}. Valid for 10 minutes.",
        data=SendOTPResponse(message="OTP sent.", dev_otp=dev_otp),
    )


# ── Signup ────────────────────────────────────────────────────────────────────

@router.post(
    "/signup",
    response_model=APIResponse[UserResponse],
    status_code=status.HTTP_201_CREATED,
    summary="Register a new user (OTP-verified)",
)
async def signup(payload: SignupRequest, db: DBSession):
    """
    Create a new account. The OTP must have been issued via /auth/send-otp
    for the same email / phone provided here.
    """
    identifier = payload.email or payload.phone
    otp_svc = OTPService(db)
    await otp_svc.verify_otp(identifier, payload.otp)

    auth_svc = AuthService(db)
    user = await auth_svc.create_user(payload)
    return APIResponse(message="Account created successfully.", data=UserResponse.model_validate(user))


# ── Login ─────────────────────────────────────────────────────────────────────

@router.post(
    "/login",
    response_model=APIResponse[TokenResponse],
    summary="Log in with email/phone + OTP",
)
async def login(payload: LoginRequest, db: DBSession):
    """
    Verify OTP then issue JWT access + refresh tokens.
    """
    otp_svc = OTPService(db)
    await otp_svc.verify_otp(payload.identifier, payload.otp)

    auth_svc = AuthService(db)
    user = await auth_svc.get_or_raise(payload.identifier)

    access_token  = create_access_token(user_id=user.id, role=user.role.value)
    refresh_token = create_refresh_token(user_id=user.id)
    return APIResponse(
        message="Login successful.",
        data=TokenResponse(access_token=access_token, refresh_token=refresh_token),
    )


# ── Token refresh ─────────────────────────────────────────────────────────────

@router.post(
    "/refresh",
    response_model=APIResponse[TokenResponse],
    summary="Rotate tokens using a refresh token",
)
async def refresh_token(payload: dict, db: DBSession):
    from uuid import UUID
    from fastapi import HTTPException
    from jose import JWTError
    from app.core.security import decode_token

    token_str = payload.get("refresh_token")
    if not token_str:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail="refresh_token field is required.")
    try:
        claims = decode_token(token_str)
    except JWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED,
                            detail="Invalid or expired refresh token.")
    if claims.get("type") != "refresh":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED,
                            detail="Token is not a refresh token.")

    auth_svc = AuthService(db)
    user = await auth_svc.get_by_id(UUID(claims["sub"]))
    if user is None or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED,
                            detail="User not found or inactive.")

    return APIResponse(
        message="Tokens refreshed.",
        data=TokenResponse(
            access_token=create_access_token(user_id=user.id, role=user.role.value),
            refresh_token=create_refresh_token(user_id=user.id),
        ),
    )


# ── Profile ───────────────────────────────────────────────────────────────────

@router.get("/me", response_model=APIResponse[UserResponse], summary="Get current user")
async def get_me(current_user: CurrentUser):
    return APIResponse(data=UserResponse.model_validate(current_user))


@router.patch("/me", response_model=APIResponse[UserResponse], summary="Update profile")
async def update_me(payload: UpdateProfileRequest, current_user: CurrentUser, db: DBSession):
    auth_svc = AuthService(db)
    user = await auth_svc.update_profile(current_user, address=payload.address, phone=payload.phone)
    return APIResponse(message="Profile updated.", data=UserResponse.model_validate(user))


# ── Admin: list users ─────────────────────────────────────────────────────────

@router.get(
    "/users",
    response_model=APIResponse[PaginatedResponse[UserResponse]],
    summary="List all registered users (admin only)",
)
async def list_users(
    admin: AdminUser,
    db: DBSession,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    role: Optional[UserRole] = Query(default=None),
):
    import math
    auth_svc = AuthService(db)
    users, total = await auth_svc.list_users(page=page, page_size=page_size, role=role)
    return APIResponse(
        data=PaginatedResponse(
            items=[UserResponse.model_validate(u) for u in users],
            total=total, page=page, page_size=page_size,
            total_pages=math.ceil(total / page_size) if total else 1,
        )
    )
