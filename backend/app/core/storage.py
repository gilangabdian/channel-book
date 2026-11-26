"""
Resilient MinIO / S3-compatible object storage client.
Implements Fail-Fast Resilient Boot:
- Strict connect=1.5s, read=3.0s timeouts
- Non-blocking startup bucket check (never freezes or crashes boot)
- Lazy bucket initialization on first upload if storage was cold at startup
"""
import asyncio
import io
import json
import logging
import uuid
import urllib3
from minio import Minio
from app.core.config import settings

logger = logging.getLogger(__name__)

_minio_client: Minio | None = None
_bucket_ready: bool = False


def get_storage_client() -> Minio:
    """Return a singleton MinIO client configured with strict fail-fast timeouts."""
    global _minio_client
    if _minio_client is None:
        http_client = urllib3.PoolManager(
            timeout=urllib3.Timeout(connect=1.5, read=3.0),
            retries=urllib3.Retry(total=1, backoff_factor=0.2),
        )
        endpoint = (
            settings.MINIO_ENDPOINT
            .replace("http://", "")
            .replace("https://", "")
            .strip("/")
        )
        _minio_client = Minio(
            endpoint=endpoint,
            access_key=settings.MINIO_ACCESS_KEY,
            secret_key=settings.MINIO_SECRET_KEY,
            secure=settings.MINIO_SECURE,
            http_client=http_client,
        )
    return _minio_client


def _public_read_policy(bucket_name: str) -> str:
    """Allow anonymous GET only for public media prefixes (avatars/ and collections/)."""
    policy = {
        "Version": "2012-10-17",
        "Statement": [
            {
                "Effect": "Allow",
                "Principal": {"AWS": ["*"]},
                "Action": ["s3:GetObject"],
                "Resource": [
                    f"arn:aws:s3:::{bucket_name}/avatars/*",
                    f"arn:aws:s3:::{bucket_name}/collections/*",
                ],
            }
        ],
    }
    return json.dumps(policy)


def _sync_ensure_bucket(bucket_name: str) -> bool:
    global _bucket_ready
    client = get_storage_client()
    if not client.bucket_exists(bucket_name):
        client.make_bucket(bucket_name)
    client.set_bucket_policy(bucket_name, _public_read_policy(bucket_name))
    _bucket_ready = True
    return True


async def ensure_bucket_exists_nonblocking(bucket_name: str | None = None) -> bool:
    """Non-blocking bucket verification that never freezes FastAPI startup."""
    target_bucket = bucket_name or settings.MINIO_BUCKET
    try:
        await asyncio.wait_for(
            asyncio.to_thread(_sync_ensure_bucket, target_bucket),
            timeout=3.0,
        )
        logger.info("Storage bucket '%s' ready.", target_bucket)
        return True
    except Exception as exc:
        logger.warning(
            "Storage bucket check skipped during boot (%s). "
            "Server will continue booting in degraded mode.",
            exc,
        )
        return False


async def check_storage_alive(timeout_seconds: float = 1.5) -> bool:
    """Bounded health check against MinIO."""
    try:
        client = get_storage_client()
        await asyncio.wait_for(
            asyncio.to_thread(client.bucket_exists, settings.MINIO_BUCKET),
            timeout=timeout_seconds,
        )
        return True
    except Exception as exc:
        logger.warning("Storage health probe failed: %s", exc)
        return False


async def upload_object(
    data: bytes,
    content_type: str,
    folder: str,
    extension: str,
) -> tuple[str, str]:
    """
    Upload bytes into MinIO under <folder>/<uuid>.<ext>.
    Lazily initializes bucket if it was unavailable during boot.
    Returns (object_key, public_url).
    """
    global _bucket_ready
    bucket = settings.MINIO_BUCKET
    if not _bucket_ready:
        await asyncio.to_thread(_sync_ensure_bucket, bucket)

    clean_folder = folder.strip("/")
    clean_ext = extension.lstrip(".") or "bin"
    object_key = f"{clean_folder}/{uuid.uuid4().hex}.{clean_ext}"

    def _put():
        client = get_storage_client()
        client.put_object(
            bucket_name=bucket,
            object_name=object_key,
            data=io.BytesIO(data),
            length=len(data),
            content_type=content_type,
        )

    await asyncio.to_thread(_put)
    public_base = settings.MINIO_PUBLIC_URL.rstrip("/")
    public_url = f"{public_base}/{bucket}/{object_key}"
    return object_key, public_url
