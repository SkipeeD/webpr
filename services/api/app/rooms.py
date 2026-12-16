"""Questions and answer checking for stargazing rooms (apps/rooms).

GET  /api/rooms/questions?count=6&exclude=4   random targets from any built survey
POST /api/rooms/check                         {prompt_id, text} -> the answer it matches, with
                                              its tier and points as they stand in the daily
                                              survey, or else at most one answer to suggest

Rooms draw from every built survey, days still to come included, so a game can show a question
before its day. Neither endpoint needs a secret or writes anything: rooms don't count towards
the survey's shares.
"""

import random
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import ColumnElement, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_session
from app.game import PLAYABLE
from app.matching import match, suggest
from app.models import Answer, AnswerAlias, AnswerCount, Day, Prompt
from app.scoring import score

router = APIRouter(prefix="/api/rooms")
Db = Annotated[AsyncSession, Depends(get_session)]


def usable() -> tuple[ColumnElement[bool], ...]:
    """Prompts, joined to their day, that rooms may use."""
    return (Day.status.in_(PLAYABLE), Prompt.status == "approved")


class Question(BaseModel):
    prompt_id: int
    text: str
    # How many answers it has: rooms give longer to name more.
    answers: int


class CheckIn(BaseModel):
    prompt_id: int
    text: Annotated[str, Field(max_length=200)]


class CheckOut(BaseModel):
    answer_id: int | None
    answer: str | None
    tier: str | None = None
    points: int = 0
    # On a miss, or a match that had to be guessed, the one answer to ask about.
    suggestion: str | None = None


@router.get("/questions")
async def questions(
    db: Db,
    count: Annotated[int, Query(ge=1, le=12)] = 6,
    # What this room has already asked: only used again once nothing else is left.
    exclude: Annotated[list[int] | None, Query(max_length=300)] = None,
) -> list[Question]:
    size = (
        select(func.count())
        .where(Answer.prompt_id == Prompt.id)
        .correlate(Prompt)
        .scalar_subquery()
    )
    rows = await db.execute(
        select(Prompt.id, Prompt.text, size)
        .join(Day, Day.id == Prompt.day_id)
        .where(*usable())
    )
    # The same wording comes round on different days: one of those per game.
    by_text: dict[str, list[Question]] = {}
    for prompt_id, text, answers in rows.all():
        question = Question(prompt_id=prompt_id, text=text, answers=answers)
        by_text.setdefault(text, []).append(question)
    asked = set(exclude or [])
    fresh: list[Question] = []
    stale: list[Question] = []
    for same in by_text.values():
        used = any(q.prompt_id in asked for q in same)
        (stale if used else fresh).append(random.choice(same))
    random.shuffle(fresh)
    random.shuffle(stale)
    return (fresh + stale)[:count]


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
            select(AnswerAlias.alias, Answer.id, Answer.canonical, Answer.prior_p)
            .join(Answer, Answer.id == AnswerAlias.answer_id)
            .where(Answer.prompt_id == body.prompt_id)
        )
    ).all()
    found = match(body.text, {alias: i for alias, i, _, _ in rows})
    answers = {i: (name, prior) for _, i, name, prior in rows}
    if found.answer_id is None or found.guessed:
        # A guess is only offered: the player sends it if it is what they meant.
        hint = found.answer_id or suggest(
            body.text, {alias: i for alias, i, _, _ in rows}
        )
        return CheckOut(
            answer_id=None,
            answer=None,
            suggestion=answers[hint][0] if hint is not None else None,
        )
    name, prior = answers[found.answer_id]
    counts = dict(
        (
            await db.execute(
                select(AnswerCount.answer_id, AnswerCount.count).where(
                    AnswerCount.prompt_id == body.prompt_id
                )
            )
        )
        .tuples()
        .all()
    )
    result = score(
        counts.get(found.answer_id, 0), sum(counts.values()), prior, len(answers)
    )
    return CheckOut(
        answer_id=found.answer_id,
        answer=name,
        tier=result.tier,
        points=result.points,
    )
