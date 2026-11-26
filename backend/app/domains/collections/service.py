import uuid
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.models import Collection, SavedCollection
from app.domains.collections.schemas import (
    CollectionBookSchema,
    CollectionDetailSchema,
    CollectionItemSchema,
    CollectionSummarySchema,
    CollectionUserSchema,
)


async def _get_saves_count_map(
    db: AsyncSession, collection_ids: list[uuid.UUID]
) -> dict[uuid.UUID, int]:
    if not collection_ids:
        return {}
    stmt = (
        select(SavedCollection.collection_id, func.count(SavedCollection.id))
        .where(SavedCollection.collection_id.in_(collection_ids))
        .group_by(SavedCollection.collection_id)
    )
    rows = (await db.execute(stmt)).all()
    return {col_id: int(count) for col_id, count in rows}


async def list_public_collections(
    db: AsyncSession, limit: int = 10
) -> list[CollectionSummarySchema]:
    stmt = (
        select(Collection)
        .where(Collection.is_public.is_(True))
        .options(selectinload(Collection.owner), selectinload(Collection.items))
        .order_by(Collection.created_at.desc())
        .limit(limit)
    )
    collections = (await db.execute(stmt)).scalars().all()
    saves_map = await _get_saves_count_map(db, [c.id for c in collections])

    results: list[CollectionSummarySchema] = []
    for col in collections:
        owner = col.owner
        results.append(
            CollectionSummarySchema(
                id=str(col.id),
                title=col.title,
                description=col.description,
                cover_url=col.cover_url,
                user_id=str(col.user_id),
                is_public=col.is_public,
                saves_count=saves_map.get(col.id, 0),
                user=CollectionUserSchema(
                    id=str(owner.id) if owner else str(col.user_id),
                    username=owner.username if owner else "curator",
                    avatar_url=owner.avatar_url if owner else None,
                ),
                books=[
                    CollectionBookSchema(
                        book_id=item.item_id,
                        title=item.title,
                        cover_url=item.cover_url,
                        item_type=item.item_type or "book",
                    )
                    for item in col.items
                ],
            )
        )
    return results


async def get_collection_detail(
    db: AsyncSession, collection_id: str, viewer_user_id: uuid.UUID | None = None
) -> CollectionDetailSchema | None:
    try:
        col_uuid = uuid.UUID(collection_id)
    except ValueError:
        return None

    stmt = (
        select(Collection)
        .where(Collection.id == col_uuid)
        .options(selectinload(Collection.owner), selectinload(Collection.items))
    )
    col = (await db.execute(stmt)).scalar_one_or_none()
    if col is None:
        return None

    if not col.is_public and (viewer_user_id is None or col.user_id != viewer_user_id):
        return None

    saves_map = await _get_saves_count_map(db, [col.id])
    owner = col.owner

    return CollectionDetailSchema(
        id=str(col.id),
        title=col.title,
        description=col.description or "A specially curated collection of reading materials.",
        cover_url=col.cover_url,
        user_id=str(col.user_id),
        is_public=col.is_public,
        created_at=col.created_at,
        saves_count=saves_map.get(col.id, 0),
        user=CollectionUserSchema(
            id=str(owner.id) if owner else str(col.user_id),
            username=owner.username if owner else "curator",
            avatar_url=owner.avatar_url if owner else None,
        ),
        items=[
            CollectionItemSchema(
                id=item.item_id,
                title=item.title,
                cover_image=item.cover_url,
                type=item.item_type or "book",
                authors=list(item.authors) if item.authors else ["Curated Author"],
                rating=item.rating,
                published_date=item.published_date,
                description=item.description or "Part of this curated reading collection.",
                categories=list(item.categories) if item.categories else ["Reading"],
            )
            for item in col.items
        ],
    )
