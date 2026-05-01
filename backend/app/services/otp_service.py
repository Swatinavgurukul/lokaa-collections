from __future__ import annotations

import random
import string
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.otp import OTPCode

OTP_TTL_MINUTES = 10


def _generate_code() -> str:
    return ''.join(random.choices(string.digits, k=6))


class OTPService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def create_otp(self, identifier: str) -> str:
        """
        Generate a 6-digit OTP for the given identifier (email or phone),
        persist it, and return the code.

        Any previously unused OTPs for the same identifier are invalidated
        by simply letting them expire — we issue a fresh one each time.
        """
        code = _generate_code()
        now = datetime.now(timezone.utc)
        otp = OTPCode(
            identifier=identifier.lower().strip(),
            code=code,
            expires_at=now + timedelta(minutes=OTP_TTL_MINUTES),
            created_at=now,
            used=False,
        )
        self.db.add(otp)
        await self.db.flush()
        return code

    async def verify_otp(self, identifier: str, code: str) -> None:
        """
        Verify the OTP. Raises 400 if invalid/expired.
        Marks the OTP as used on success.
        """
        now = datetime.now(timezone.utc)
        result = await self.db.execute(
            select(OTPCode)
            .where(
                OTPCode.identifier == identifier.lower().strip(),
                OTPCode.code == code.strip(),
                OTPCode.used == False,          # noqa: E712
                OTPCode.expires_at > now,
            )
            .order_by(OTPCode.created_at.desc())
            .limit(1)
        )
        otp = result.scalar_one_or_none()
        if otp is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or expired OTP. Please request a new one.",
            )
        otp.used = True
        await self.db.flush()
