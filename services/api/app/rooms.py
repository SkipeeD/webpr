"""Questions and answer checking for stargazing rooms (apps/rooms).

GET  /api/rooms/questions?count=6   random targets, at most one from any survey
POST /api/rooms/check               {prompt_id, text} -> the answer it matches, if any

A past survey can lend any of its targets. Today's and later ones are still to be played, so
each lends one target, always the same one: however many games are played, the other six stay
unseen. Neither endpoint needs a secret, as they reach nothing but those targets.
"""

import random
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import ColumnElement, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_session
from app.game import PLAYABLE, PROMPTS_PER_DAY, today
from app.matching import match
from app.models import Answer, AnswerAlias, Day, Prompt

router = APIRouter(prefix="/api/rooms")
Db = Annotated[AsyncSession, Depends(get_session)]


def usable() -> tuple[ColumnElement[bool], ...]:
    """Prompts, joined to their day, that rooms may use."""
    # The target a day lends before it is over. It moves along with the day number.
    lent = Prompt.position == Day.number % PROMPTS_PER_DAY + 1
    return (
        Day.status.in_(PLAYABLE),
        Prompt.status == "approved",
        or_(Day.date < today(), lent),
    )


class Question(BaseModel):
    prompt_id: int
    text: str


class CheckIn(BaseModel):
    prompt_id: int
    text: Annotated[str, Field(max_length=200)]


class CheckOut(BaseModel):
    answer_id: int | None
    answer: str | None


@router.get("/questions")
async def questions(
    db: Db, count: Annotated[int, Query(ge=1, le=12)] = 6
) -> list[Question]:
    rows = await db.execute(
        select(Day.id, Prompt.id, Prompt.text)
        .join(Day, Day.id == Prompt.day_id)
        .where(*usable())
    )
    by_day: dict[int, list[Question]] = {}
    for day_id, prompt_id, text in rows.all():
        by_day.setdefault(day_id, []).append(Question(prompt_id=prompt_id, text=text))
    days = random.sample(list(by_day), min(count, len(by_day)))
    return [random.choice(by_day[day]) for day in days]


@router.post("/check")
async def check(body: CheckIn, db: Db) -> CheckOut:
    known = await db.scalar(
        select(Prompt.id)
        .join(Day, Day.id == Prompt.day_id)
        .where(Prompt.id == body.prompt_id, *usable())
    )
    if known is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No such question.")
    rows = (
        await db.execute(
            select(AnswerAlias.alias, Answer.id, Answer.canonical)
            .join(Answer, Answer.id == AnswerAlias.answer_id)
            .where(Answer.prompt_id == body.prompt_id)
        )
    ).all()
    found = match(body.text, {alias: i for alias, i, _ in rows})
    names = {i: name for _, i, name in rows}
    return CheckOut(answer_id=found.answer_id, answer=names.get(found.answer_id or -1))
