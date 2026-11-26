import sys
import uuid
from pathlib import Path
from unittest.mock import AsyncMock, patch
from fastapi.testclient import TestClient

sys.path.append(str(Path(__file__).parent.parent))

from app.core.security import create_access_token, decode_token, hash_password, verify_password
from app.main import app

client = TestClient(app)


def test_password_hashing_and_jwt_roundtrip():
    """Verify Argon2 password hashing and PyJWT access token creation/decoding."""
    raw = "StrongPass123!"
    hashed = hash_password(raw)
    assert hashed != raw
    assert verify_password(raw, hashed) is True
    assert verify_password("WrongPass!", hashed) is False

    uid = uuid.uuid4()
    token = create_access_token(uid, "reader@channel.local", "reader_one")
    payload = decode_token(token, expected_type="access")
    assert payload["sub"] == str(uid)
    assert payload["email"] == "reader@channel.local"
    assert payload["username"] == "reader_one"


def test_health_degraded_when_storage_down_but_db_up():
    """Fail-fast health probe returns 200 degraded if DB is up and MinIO is cold/down."""
    with patch("app.main.check_database_alive", new_callable=AsyncMock, return_value=True):
        with patch("app.main.check_storage_alive", new_callable=AsyncMock, return_value=False):
            res = client.get("/health")
            assert res.status_code == 200
            body = res.json()
            assert body["status"] == "degraded"
            assert body["database"] == "connected"
            assert body["storage"] == "disconnected"


def test_health_unhealthy_when_db_down():
    """Health probe returns 503 unhealthy when core PostgreSQL DB is unreachable."""
    with patch("app.main.check_database_alive", new_callable=AsyncMock, return_value=False):
        with patch("app.main.check_storage_alive", new_callable=AsyncMock, return_value=True):
            res = client.get("/health")
            assert res.status_code == 503
            body = res.json()
            assert body["status"] == "unhealthy"
            assert body["database"] == "disconnected"


def test_storage_upload_requires_auth():
    """Uploading media to MinIO requires a valid Bearer JWT."""
    res = client.post(
        "/api/storage/upload",
        files={"file": ("test.png", b"\x89PNG\r\n\x1a\n", "image/png")},
        data={"folder": "collections"},
    )
    assert res.status_code in (401, 403)
