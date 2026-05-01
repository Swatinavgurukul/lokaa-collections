from __future__ import annotations

import re
from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.models.user import UserRole

_PHONE_RE = re.compile(r'^\+?\d{10,15}$')


# ── Request schemas ─────────────────────────────────────────────────────────

class SendOTPRequest(BaseModel):
    identifier: str = Field(..., description="Email address or phone number")


class SignupRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr | None = Field(default=None)
    phone: str | None = Field(default=None, max_length=20)
    otp: str = Field(..., min_length=6, max_length=6)
    role: UserRole = Field(default=UserRole.customer)
    address: str | None = Field(default=None, max_length=1000)

    @field_validator("name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        return v.strip()

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str | None) -> str | None:
        if v is None:
            return v
        cleaned = re.sub(r'[\s\-()]', '', v)
        if not _PHONE_RE.match(cleaned):
            raise ValueError("Enter a valid phone number (10–15 digits, optional leading +).")
        return cleaned

    def model_post_init(self, __context) -> None:
        if not self.email and not self.phone:
            raise ValueError("Provide at least one of email or phone.")


class LoginRequest(BaseModel):
    identifier: str = Field(..., description="Email address or phone number")
    otp: str = Field(..., min_length=6, max_length=6)


# ── Response schemas ────────────────────────────────────────────────────────

class UserResponse(BaseModel):
    id: UUID
    name: str
    email: str | None = None
    phone: str | None = None
    role: UserRole
    is_active: bool
    address: str | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class UpdateProfileRequest(BaseModel):
    address: str | None = Field(default=None, max_length=1000)
    phone: str | None = Field(default=None, max_length=20)

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str | None) -> str | None:
        if v is None:
            return v
        cleaned = re.sub(r'[\s\-()]', '', v)
        if not _PHONE_RE.match(cleaned):
            raise ValueError("Enter a valid phone number (10–15 digits, optional leading +).")
        return cleaned


class SendOTPResponse(BaseModel):
    message: str
    # Only populated in non-production so developers can test without real SMS/email
    dev_otp: str | None = None


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class TokenPayload(BaseModel):
    sub: str
    type: str
    role: str | None = None
