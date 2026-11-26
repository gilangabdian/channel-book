import sys
import uuid
from pathlib import Path
from types import SimpleNamespace
from fastapi.testclient import TestClient

# Setup paths to import app
sys.path.append(str(Path(__file__).parent.parent))

from app.core.security import get_current_user
from app.main import app

client = TestClient(app)


def test_read_root():
    """Test the root endpoint /"""
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["status"] == "online"


def test_health_live():
    """Test shallow liveness probe responds immediately without external I/O."""
    response = client.get("/health/live")
    assert response.status_code == 200
    assert response.json()["status"] == "alive"


def test_chat_requires_authentication():
    """Test the chat endpoint rejects unauthenticated requests."""
    response = client.post(
        "/api/chat",
        json={"message": "Halo!", "mascot": "narra"},
    )
    assert response.status_code in (401, 403)


def test_chat_invalid_mascot():
    """Test the chat endpoint returns 400 with an invalid mascot when authenticated."""
    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(
        id=uuid.uuid4(), email="test@channel.local", username="tester"
    )
    try:
        response = client.post(
            "/api/chat",
            json={"message": "Halo!", "mascot": "kucing"},
        )
        assert response.status_code == 400
        assert "Maskot tidak dikenal" in response.json()["detail"]
    finally:
        app.dependency_overrides.clear()
