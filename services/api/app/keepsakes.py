"""The keepsakes a player has kept (see the Keepsake model), and which of them they have seen."""

import uuid
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import CurrentUser
from app.db import get_session
from app.models import Day, Keepsake

router = APIRouter(prefix="/api")
Db = Annotated[AsyncSession, Depends(get_session)]


class KeptKeepsake(BaseModel):
    keepsake_id: str
    step: int
    kept_at: datetime
    # The survey number it was kept on ("Survey No. 118"). None when kept in multiplayer.
    survey: int | None
    # Not seen on the shelf yet: it wears the "new" tag.
    is_new: bool


async def kept_by(db: AsyncSession, user_id: uuid.UUID) -> list[KeptKeepsake]:
    rows = await db.execute(
        select(Keepsake, Day.number)
        .outerjoin(Day, Day.id == Keepsake.day_id)
        .where(Keepsake.user_id == user_id)
        .order_by(Keepsake.kept_at)
    )
    return [
        KeptKeepsake(
            keepsake_id=k.keepsake_id,
            step=k.step,
            kept_at=k.kept_at,
            survey=number,
            is_new=k.seen_at is None,
        )
        for k, number in rows.all()
    ]


@router.get("/me/keepsakes")
async def my_keepsakes(me: CurrentUser, db: Db) -> list[KeptKeepsake]:
    if me is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not signed in.")
    return await kept_by(db, me.id)


async def mark_seen(db: AsyncSession, user_id: uuid.UUID, keepsake_id: str) -> None:
    """The player opened it on the shelf: it loses its "new" tag (until it grows a step)."""
    await db.execute(
        update(Keepsake)
        .where(
            Keepsake.user_id == user_id,
            Keepsake.keepsake_id == keepsake_id,
            Keepsake.seen_at.is_(None),
        )
        .values(seen_at=datetime.now(UTC))
    )
    await db.commit()


@router.post("/me/keepsakes/{keepsake_id}/seen", status_code=status.HTTP_204_NO_CONTENT)
async def keepsake_seen(keepsake_id: str, me: CurrentUser, db: Db) -> None:
    if me is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not signed in.")
    await mark_seen(db, me.id, keepsake_id)
