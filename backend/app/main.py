from contextlib import asynccontextmanager
from datetime import datetime, timezone
import logging
import sys
from pathlib import Path

sys.path.append(str(Path(__file__).parent.parent))

from fastapi import FastAPI, Response, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.core.config import settings
from app.core.db import check_database_alive, close_db_engine
from app.core.storage import check_storage_alive, ensure_bucket_exists_nonblocking
from app.domains.auth.router import router as auth_router
from app.domains.books.router import router as books_router
from app.domains.chat.router import router as chat_router
from app.domains.collections.router import router as collections_router
from app.domains.manga.router import router as manga_router
from app.domains.storage.router import router as storage_router


class _HealthCheckAccessFilter(logging.Filter):
    """Suppress noisy 200 OK access logs from Docker/K8s health probes while keeping failures visible."""

    def filter(self, record: logging.LogRecord) -> bool:
        message = record.getMessage()
        if ("GET /health " in message or "GET /health/live " in message) and " 200" in message:
            return False
        return True


logging.getLogger("uvicorn.access").addFilter(_HealthCheckAccessFilter())


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Fail-fast non-blocking storage check (never freezes or crashes boot)
    await ensure_bucket_exists_nonblocking()
    yield
    await close_db_engine()


app = FastAPI(
    title=settings.APP_NAME,
    description="API RESTful for Channel (Domain-Driven Design: PostgreSQL + MinIO)",
    version="2.0.0",
    lifespan=lifespan,
)

# Register routers (Domain-Based)
app.include_router(auth_router)
app.include_router(collections_router)
app.include_router(storage_router)
app.include_router(books_router)
app.include_router(chat_router)
app.include_router(manga_router)

# CORS Configuration
allowed_origins = list(
    {
        settings.FRONTEND_URL.rstrip("/"),
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    }
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class HealthResponse(BaseModel):
    status: str
    app: str
    environment: str
    timestamp: str
    database: str
    storage: str


@app.get("/")
def read_root():
    return {
        "status": "online",
        "message": "Selamat datang di API Channel Book! (DDD Version - PostgreSQL + MinIO)",
        "docs_url": "/docs",
    }


@app.get("/health/live", tags=["Health"])
def health_live():
    """Shallow liveness probe — responds immediately without external I/O."""
    return {
        "status": "alive",
        "app": settings.APP_NAME,
        "environment": settings.APP_ENV,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/health", response_model=HealthResponse, tags=["Health"])
async def health_check(response: Response) -> HealthResponse:
    """Deep readiness probe checking PostgreSQL and MinIO with strict fail-fast timeouts."""
    db_ok = await check_database_alive(timeout_seconds=1.5)
    storage_ok = await check_storage_alive(timeout_seconds=1.5)

    if not db_ok:
        overall = "unhealthy"
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    elif not storage_ok:
        overall = "degraded"
    else:
        overall = "healthy"

    return HealthResponse(
        status=overall,
        app=settings.APP_NAME,
        environment=settings.APP_ENV,
        timestamp=datetime.now(timezone.utc).isoformat(),
        database="connected" if db_ok else "disconnected",
        storage="connected" if storage_ok else "disconnected",
    )
