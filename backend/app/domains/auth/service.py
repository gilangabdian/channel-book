import re
import uuid
from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.models import User
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.domains.auth.schemas import AuthTokenResponse, LoginRequest, SignupRequest, UserResponse


def _to_user_response(user: User) -> UserResponse:
    return UserResponse(
        id=str(user.id),
        email=user.email,
        username=user.username,
        avatar_url=user.avatar_url,
    )


def _issue_tokens(user: User) -> AuthTokenResponse:
    return AuthTokenResponse(
        access_token=create_access_token(user.id, user.email, user.username),
        refresh_token=create_refresh_token(user.id),
        user=_to_user_response(user),
    )


async def signup_user(db: AsyncSession, data: SignupRequest) -> AuthTokenResponse:
    normalized_email = data.email.strip().lower()
    normalized_username = data.username.strip()

    existing_email = await db.execute(
        select(User).where(func.lower(User.email) == normalized_email)
    )
    if existing_email.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    existing_username = await db.execute(
        select(User).where(func.lower(User.username) == normalized_username.lower())
    )
    if existing_username.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This username is already taken.",
        )

    user = User(
        email=normalized_email,
        username=normalized_username,
        password_hash=hash_password(data.password),
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return _issue_tokens(user)


async def login_user(db: AsyncSession, data: LoginRequest) -> AuthTokenResponse:
    normalized_email = data.email.strip().lower()
    result = await db.execute(
        select(User).where(func.lower(User.email) == normalized_email)
    )
    user = result.scalar_one_or_none()
    if user is None or not user.password_hash or not verify_password(data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    return _issue_tokens(user)


async def refresh_user_tokens(db: AsyncSession, refresh_token: str) -> AuthTokenResponse:
    payload = decode_token(refresh_token, expected_type="refresh")
    try:
        user_uuid = uuid.UUID(payload["sub"])
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token.",
        )

    result = await db.execute(select(User).where(User.id == user_uuid))
    user = result.scalar_one_or_none()
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found.",
        )
    return _issue_tokens(user)


async def upsert_google_user(
    db: AsyncSession,
    google_id: str,
    email: str,
    name: str | None = None,
    avatar_url: str | None = None,
) -> AuthTokenResponse:
    normalized_email = email.strip().lower()
    result = await db.execute(
        select(User).where((User.google_id == google_id) | (func.lower(User.email) == normalized_email))
    )
    user = result.scalar_one_or_none()

    if user is not None:
        if not user.google_id:
            user.google_id = google_id
        if avatar_url and not user.avatar_url:
            user.avatar_url = avatar_url
        await db.commit()
        await db.refresh(user)
        return _issue_tokens(user)

    base_username = re.sub(r"[^a-zA-Z0-9_]", "_", (name or normalized_email.split("@")[0])).strip("_")
    base_username = (base_username or "reader")[:15]
    candidate = base_username
    suffix = 1
    while True:
        check = await db.execute(select(User).where(func.lower(User.username) == candidate.lower()))
        if check.scalar_one_or_none() is None:
            break
        candidate = f"{base_username[:12]}_{suffix}"
        suffix += 1

    user = User(
        email=normalized_email,
        username=candidate,
        google_id=google_id,
        avatar_url=avatar_url,
        password_hash=None,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return _issue_tokens(user)
