from __future__ import annotations

import re
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User, UserRole
from app.schemas.auth import SignupRequest


class AuthService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    # ── Queries ─────────────────────────────────────────────────────────────

    async def get_by_email(self, email: str) -> User | None:
        result = await self.db.execute(select(User).where(User.email == email))
        return result.scalar_one_or_none()

    async def get_by_phone(self, phone: str) -> User | None:
        result = await self.db.execute(select(User).where(User.phone == phone))
        return result.scalar_one_or_none()

    async def get_by_identifier(self, identifier: str) -> User | None:
        identifier = identifier.strip()
        if "@" in identifier:
            return await self.get_by_email(identifier.lower())
        cleaned = re.sub(r'[\s\-()]', '', identifier)
        return await self.get_by_phone(cleaned)

    async def get_by_id(self, user_id: UUID) -> User | None:
        result = await self.db.execute(select(User).where(User.id == user_id))
        return result.scalar_one_or_none()

    async def list_users(
        self,
        page: int = 1,
        page_size: int = 20,
        role: UserRole | None = None,
    ) -> tuple[list[User], int]:
        query = select(User)
        count_query = select(func.count()).select_from(User)
        if role:
            query = query.where(User.role == role)
            count_query = count_query.where(User.role == role)
        query = query.order_by(User.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
        users = (await self.db.execute(query)).scalars().all()
        total = (await self.db.execute(count_query)).scalar_one()
        return list(users), total

    # ── Commands ─────────────────────────────────────────────────────────────

    async def create_user(self, payload: SignupRequest) -> User:
        if payload.email and await self.get_by_email(payload.email.lower()):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT,
                                detail="An account with this email already exists.")
        if payload.phone and await self.get_by_phone(payload.phone):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT,
                                detail="An account with this phone number already exists.")
        user = User(
            name=payload.name,
            email=payload.email.lower() if payload.email else None,
            phone=payload.phone,
            password=None,   # OTP-based — no password stored
            role=payload.role,
            address=payload.address,
        )
        self.db.add(user)
        await self.db.flush()
        await self.db.refresh(user)
        return user

    async def get_or_raise(self, identifier: str) -> User:
        """Return user by email/phone or raise 404."""
        user = await self.get_by_identifier(identifier)
        if user is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND,
                                detail="No account found for this email / phone number.")
        if not user.is_active:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN,
                                detail="This account has been deactivated.")
        return user

    async def update_profile(self, user: User, address: str | None = None, phone: str | None = None) -> User:
        if address is not None:
            user.address = address
        if phone is not None:
            user.phone = phone
        await self.db.flush()
        await self.db.refresh(user)
        return user
