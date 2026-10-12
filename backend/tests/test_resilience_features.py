import sys
from pathlib import Path
from unittest.mock import patch, AsyncMock
import httpx
import pytest
from fastapi.testclient import TestClient

sys.path.append(str(Path(__file__).parent.parent))

from app.main import app

client = TestClient(app)


def test_book_recommendations_graceful_fallback_on_503():
    """
    Test that when Google Books API fails with 503 Service Unavailable,
    the recommendations endpoint does NOT return 502, but gracefully returns 200 with empty items.
    """
    with patch("app.domains.books.google_books_service.get_book_detail", new_callable=AsyncMock) as mock_detail:
        from app.domains.books.schemas import BookDetail
        mock_detail.return_value = BookDetail(
            id="test-book-id",
            title="Test Book",
            authors=["Test Author"],
            categories=["Fiction"],
        )
        with patch("app.domains.books.google_books_service.search_books", new_callable=AsyncMock) as mock_search:
            # Simulate Google Books API throwing 503 error
            request = httpx.Request("GET", "https://www.googleapis.com/books/v1/volumes")
            response = httpx.Response(status_code=503, request=request)
            mock_search.side_effect = httpx.HTTPStatusError("503 Service Unavailable", request=request, response=response)

            res = client.get("/api/books/test-book-id/recommendations")
            assert res.status_code == 200
            data = res.json()
            assert data["query"] == "recommendations:test-book-id"
            assert data["total_items"] == 0
            assert data["items"] == []


def test_manga_popular_graceful_fallback_on_timeout():
    """
    Test that when AniList API fails or times out,
    the popular manga endpoint does NOT crash with 502, but gracefully returns 200 with empty items.
    """
    with patch("app.domains.manga.anilist_service.get_popular_mangas", new_callable=AsyncMock) as mock_manga:
        mock_manga.side_effect = httpx.ReadTimeout("The read operation timed out")

        res = client.get("/api/manga/popular?limit=10&page=999")
        assert res.status_code == 200
        data = res.json()
        assert data["query"] == "popular"
        assert data["total_items"] == 0
        assert data["items"] == []


def test_manga_recommendations_graceful_fallback():
    """
    Test that when AniList recommendations fail,
    it returns 200 with empty items instead of 502.
    """
    with patch("app.domains.manga.anilist_service.get_manga_recommendations", new_callable=AsyncMock) as mock_rec:
        mock_rec.side_effect = Exception("AniList connection dropped")

        res = client.get("/api/manga/105778/recommendations")
        assert res.status_code == 200
        data = res.json()
        assert data["query"] == "recommendations:105778"
        assert data["total_items"] == 0
        assert data["items"] == []
