from typing import Literal
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status

from app.core.models import User
from app.core.security import get_current_user
from app.core.storage import upload_object
from app.domains.storage.schemas import UploadResponse

router = APIRouter(prefix="/api/storage", tags=["Storage"])

MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB

ALLOWED_CONTENT_TYPES: dict[str, str] = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "application/pdf": "pdf",
}


@router.post("/upload", response_model=UploadResponse, status_code=201)
async def upload_media(
    file: UploadFile = File(...),
    folder: Literal["avatars", "collections", "chat-uploads"] = Form(default="collections"),
    _current_user: User = Depends(get_current_user),
):
    """
    Upload an image (or PDF for chat-uploads) to MinIO object storage.
    Public prefixes: avatars/, collections/. Private prefix: chat-uploads/.
    """
    content_type = (file.content_type or "").lower()
    if content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type '{content_type}'. Allowed: JPEG, PNG, WEBP, GIF, PDF.",
        )

    if content_type == "application/pdf" and folder != "chat-uploads":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="PDF files can only be uploaded to the 'chat-uploads' folder.",
        )

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(raw_bytes) > MAX_FILE_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File exceeds maximum size of 5 MB.",
        )

    ext = ALLOWED_CONTENT_TYPES[content_type]
    try:
        key, url = await upload_object(
            data=raw_bytes,
            content_type=content_type,
            folder=folder,
            extension=ext,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Object storage temporarily unavailable: {exc}",
        )

    return UploadResponse(
        key=key,
        url=url,
        content_type=content_type,
        size_bytes=len(raw_bytes),
    )
