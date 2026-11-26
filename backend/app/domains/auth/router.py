from urllib.parse import urlencode
import httpx
from fastapi import APIRouter, Depends, Query
from fastapi.responses import RedirectResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.db import get_db
from app.core.models import User
from app.core.security import get_current_user
from app.domains.auth import service
from app.domains.auth.schemas import (
    AuthTokenResponse,
    LoginRequest,
    RefreshRequest,
    SignupRequest,
    UserResponse,
)

router = APIRouter(prefix="/api/auth", tags=["Auth"])


@router.post("/signup", response_model=AuthTokenResponse, status_code=201)
async def signup(payload: SignupRequest, db: AsyncSession = Depends(get_db)):
    """Register a new user with email, username, and password."""
    return await service.signup_user(db, payload)


@router.post("/login", response_model=AuthTokenResponse)
async def login(payload: LoginRequest, db: AsyncSession = Depends(get_db)):
    """Authenticate an existing user with email and password."""
    return await service.login_user(db, payload)


@router.post("/refresh", response_model=AuthTokenResponse)
async def refresh(payload: RefreshRequest, db: AsyncSession = Depends(get_db)):
    """Refresh an expired access token using a valid refresh token."""
    return await service.refresh_user_tokens(db, payload.refresh_token)


@router.get("/me", response_model=UserResponse)
async def me(current_user: User = Depends(get_current_user)):
    """Return the authenticated user's profile."""
    return UserResponse(
        id=str(current_user.id),
        email=current_user.email,
        username=current_user.username,
        avatar_url=current_user.avatar_url,
    )


@router.get("/google/login")
async def google_login():
    """Redirect to Google OAuth consent screen if configured in backend/.env."""
    if not settings.GOOGLE_CLIENT_ID or not settings.GOOGLE_CLIENT_SECRET:
        error_q = urlencode({"error": "Google OAuth is not configured yet in backend/.env"})
        return RedirectResponse(url=f"{settings.FRONTEND_URL}/login?{error_q}")

    redirect_uri = f"{settings.BACKEND_PUBLIC_URL.rstrip('/')}/api/auth/google/callback"
    params = urlencode(
        {
            "client_id": settings.GOOGLE_CLIENT_ID,
            "redirect_uri": redirect_uri,
            "response_type": "code",
            "scope": "openid email profile",
            "access_type": "offline",
            "prompt": "select_account",
        }
    )
    return RedirectResponse(url=f"https://accounts.google.com/o/oauth2/v2/auth?{params}")


@router.get("/google/callback")
async def google_callback(
    code: str | None = Query(default=None),
    error: str | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    """Exchange Google OAuth code for user profile, issue JWTs, and hand off to frontend callback."""
    if error or not code or not settings.GOOGLE_CLIENT_ID or not settings.GOOGLE_CLIENT_SECRET:
        error_q = urlencode({"error": error or "Could not authenticate with Google"})
        return RedirectResponse(url=f"{settings.FRONTEND_URL}/login?{error_q}")

    redirect_uri = f"{settings.BACKEND_PUBLIC_URL.rstrip('/')}/api/auth/google/callback"
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            token_resp = await client.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "code": code,
                    "client_id": settings.GOOGLE_CLIENT_ID,
                    "client_secret": settings.GOOGLE_CLIENT_SECRET,
                    "redirect_uri": redirect_uri,
                    "grant_type": "authorization_code",
                },
            )
            token_resp.raise_for_status()
            google_access_token = token_resp.json().get("access_token")

            userinfo_resp = await client.get(
                "https://www.googleapis.com/oauth2/v2/userinfo",
                headers={"Authorization": f"Bearer {google_access_token}"},
            )
            userinfo_resp.raise_for_status()
            info = userinfo_resp.json()
    except Exception:
        error_q = urlencode({"error": "Google OAuth exchange failed"})
        return RedirectResponse(url=f"{settings.FRONTEND_URL}/login?{error_q}")

    tokens = await service.upsert_google_user(
        db=db,
        google_id=str(info["id"]),
        email=info["email"],
        name=info.get("name"),
        avatar_url=info.get("picture"),
    )

    callback_params = urlencode(
        {
            "access_token": tokens.access_token,
            "refresh_token": tokens.refresh_token,
        }
    )
    return RedirectResponse(url=f"{settings.FRONTEND_URL}/auth/callback?{callback_params}")
