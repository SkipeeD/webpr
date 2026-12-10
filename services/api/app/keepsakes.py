"""The keepsakes a player has kept (see the Keepsake model). Awarding them comes later."""

import uuid
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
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
