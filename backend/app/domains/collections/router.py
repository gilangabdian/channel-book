from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.core.models import User
from app.core.security import get_optional_current_user
from app.domains.collections import service
from app.domains.collections.schemas import CollectionDetailSchema, CollectionSummarySchema

router = APIRouter(prefix="/api/collections", tags=["Collections"])


@router.get("/public", response_model=list[CollectionSummarySchema])
async def get_public_collections(
    limit: int = Query(default=10, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
):
    """Return public collections for the Home page discovery carousel."""
    return await service.list_public_collections(db, limit=limit)


@router.get("/{collection_id}", response_model=CollectionDetailSchema)
async def get_collection_by_id(
    collection_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User | None = Depends(get_optional_current_user),
):
    """Return full details and items for a single public (or owned) collection."""
    viewer_id = current_user.id if current_user else None
    detail = await service.get_collection_detail(db, collection_id, viewer_user_id=viewer_id)
    if detail is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Collection not found",
        )
    return detail
