import asyncio
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile, status

UPLOAD_DIR = Path("uploads/images")
ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_FILE_SIZE = 5 * 1024 * 1024  # 5 MB


def _write_to_disk(path: Path, content: bytes) -> None:
    """Synchronous write — called via asyncio.to_thread to stay non-blocking."""
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(content)


def _delete_from_disk(path: Path) -> None:
    if path.exists():
        path.unlink()


async def upload_image(file: UploadFile, base_url: str = "http://localhost:8000") -> str:
    """
    Saves the uploaded file locally and returns a publicly accessible URL.

    Production swap: replace this function body with a boto3 S3 put_object call
    and return the resulting S3 URL — the rest of the codebase stays unchanged.
    """
    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Unsupported file type '{file.content_type}'. Allowed: JPEG, PNG, WebP.",
        )

    content = await file.read()

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File exceeds the 5 MB size limit.",
        )

    ext = file.filename.rsplit(".", 1)[-1].lower() if file.filename and "." in file.filename else "jpg"
    filename = f"{uuid.uuid4().hex}.{ext}"
    dest = UPLOAD_DIR / filename

    await asyncio.to_thread(_write_to_disk, dest, content)

    return f"{base_url}/static/uploads/images/{filename}"


async def delete_image(image_url: str) -> None:
    """Removes the local file for a given URL. No-ops for non-local (S3) URLs."""
    filename = image_url.rsplit("/", 1)[-1]
    await asyncio.to_thread(_delete_from_disk, UPLOAD_DIR / filename)
