from datetime import datetime
from pydantic import BaseModel


class CollectionUserSchema(BaseModel):
    id: str
    username: str
    avatar_url: str | None = None


class CollectionBookSchema(BaseModel):
    book_id: str
    title: str
    cover_url: str | None = None
    item_type: str = "book"


class CollectionSummarySchema(BaseModel):
    id: str
    title: str
    description: str | None = None
    cover_url: str | None = None
    user_id: str
    is_public: bool
    user: CollectionUserSchema
    saves_count: int = 0
    books: list[CollectionBookSchema] = []


class CollectionItemSchema(BaseModel):
    id: str
    title: str
    cover_image: str | None = None
    type: str = "book"
    authors: list[str] = []
    rating: float | None = None
    published_date: str | None = None
    description: str | None = None
    categories: list[str] = []


class CollectionDetailSchema(BaseModel):
    id: str
    title: str
    description: str | None = None
    cover_url: str | None = None
    user_id: str
    is_public: bool
    created_at: datetime | None = None
    saves_count: int = 0
    user: CollectionUserSchema
    items: list[CollectionItemSchema] = []
