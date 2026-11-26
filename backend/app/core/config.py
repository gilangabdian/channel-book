import os
from dotenv import load_dotenv

# Load environment variables from .env file located at the root of the backend folder
load_dotenv()


class Settings:
    APP_NAME: str = os.getenv("APP_NAME", "Channel Book AI API")
    APP_ENV: str = os.getenv("APP_ENV", "development")

    # AI Providers
    GEMINI_API_KEY: str | None = os.getenv("GEMINI_API_KEY")
    GROQ_API_KEY: str | None = os.getenv("GROQ_API_KEY")
    DEFAULT_AI_PROVIDER: str = os.getenv("AI_PROVIDER", "groq")

    # Google Books
    GOOGLE_BOOKS_API_KEY: str | None = os.getenv("GOOGLE_BOOKS_API_KEY")

    # PostgreSQL (Async SQLAlchemy)
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        "postgresql+asyncpg://channel:channel_dev_password@localhost:5433/channel_db",
    )

    # MinIO / S3-compatible Object Storage
    MINIO_ENDPOINT: str = os.getenv("MINIO_ENDPOINT", "localhost:9000")
    MINIO_ACCESS_KEY: str = os.getenv("MINIO_ACCESS_KEY", "channel_minio")
    MINIO_SECRET_KEY: str = os.getenv("MINIO_SECRET_KEY", "channel_minio_secret_123")
    MINIO_SECURE: bool = os.getenv("MINIO_SECURE", "false").lower() == "true"
    MINIO_BUCKET: str = os.getenv("MINIO_BUCKET", "channel-media")
    MINIO_PUBLIC_URL: str = os.getenv("MINIO_PUBLIC_URL", "http://localhost:9000")

    # JWT Authentication
    JWT_SECRET_KEY: str = os.getenv(
        "JWT_SECRET_KEY",
        "channel-dev-jwt-secret-change-in-production-32bytes!",
    )
    JWT_ALGORITHM: str = os.getenv("JWT_ALGORITHM", "HS256")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60"))
    REFRESH_TOKEN_EXPIRE_DAYS: int = int(os.getenv("REFRESH_TOKEN_EXPIRE_DAYS", "30"))

    # Google OAuth (optional)
    GOOGLE_CLIENT_ID: str | None = os.getenv("GOOGLE_CLIENT_ID")
    GOOGLE_CLIENT_SECRET: str | None = os.getenv("GOOGLE_CLIENT_SECRET")

    # Frontend URL (for CORS & OAuth redirects)
    FRONTEND_URL: str = os.getenv("FRONTEND_URL", "http://localhost:3000")
    BACKEND_PUBLIC_URL: str = os.getenv("BACKEND_PUBLIC_URL", "http://localhost:8000")


settings = Settings()
