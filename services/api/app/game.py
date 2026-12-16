"""Single-player daily run: 1-engineering.md "REST" and 2-scoring.md "The daily run".

GET  /api/days/today          today's day number and prompt count, plus the player's progress
POST /api/runs/today/next     reveal the next target and start its server timer
POST /api/runs/today/answer   {prompt_id, text} -> {status, tier, points, distance_ly}

Guests can play: a player with no session gets a guest user and a session cookie on their first
request, and signing in with Google later turns that guest into the account (see auth.py).
"""

import uuid
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app import auth
from app.awards import KeptOut, award_night, keep
from app.days import survey_date
from app.db import get_session
from app.matching import match, suggest
from app.models import (
    Answer,
    AnswerAlias,
    AnswerCount,
    Day,
    Prompt,
    Run,
    Submission,
    User,
)
from app.scoring import POINTS, light_years, p_hat, score, tier_for

ANSWER_SECONDS = 25
GRACE = timedelta(milliseconds=750)
PROMPTS_PER_DAY = 7
PLAYABLE = ("scheduled", "live", "settled")

router = APIRouter(prefix="/api")
Db = Annotated[AsyncSession, Depends(get_session)]


def now() -> datetime:
    return datetime.now(UTC)


def today() -> date:
    return survey_date(now())


# ---- Responses ----------------------------------------------------------------------------


class ResultOut(BaseModel):
    position: int
    prompt: str
    typed: str
    answer: str | None
    tier: str | None
    points: int


class RunState(BaseModel):
    position: int = Field(
        description="0 before the first target, else the last one revealed"
    )
    finished: bool
    points: int
    distance_ly: int
    results: list[ResultOut]


class TodayOut(BaseModel):
    date: date
    number: int
    prompt_count: int
    run: RunState | None


class TargetOut(BaseModel):
    prompt_id: int
    position: int
    prompt_count: int
    text: str
    category: str
    deadline_at: datetime
    seconds_left: float


class AnswerIn(BaseModel):
    prompt_id: int
    text: Annotated[str, Field(max_length=200)]
    # Sent when the timer ran out: score what's there, no second try.
    final: bool = False
    # The player's clock, in minutes ahead of UTC: for the "after midnight" keepsake.
    utc_offset_min: Annotated[int | None, Field(ge=-840, le=840)] = None


class Common(BaseModel):
    answer: str
    share: float


class AnswerOut(BaseModel):
    position: int
    # retry: it didn't land, the target stays open and the player can try again.
    status: Literal["accepted", "miss", "retry"]
    tier: str | None
    points: int
    distance_ly: int
    answer: str | None = Field(description="The answer it matched, as we spell it")
    reason: Literal["matched", "late", "empty", "unknown", "ambiguous", "unsure"]
    share: float | None = Field(description="p̂ of the answer when it was scored")
    most_common: list[Common]
    # Keepsakes kept (or grown) by finishing the survey with this answer.
    kept: list[KeptOut] = []
    suggestion: str | None = Field(
        default=None,
        description="On retry: the one answer they were probably going for",
    )
    total_points: int | None = Field(
        description="The run's points including this answer"
    )
    finished: bool


# ---- Players ------------------------------------------------------------------------------


async def player(request: Request, response: Response, db: AsyncSession) -> User:
    """The signed-in player, or a new guest with a session cookie."""
    user = await auth.user_for_token(db, request.cookies.get(auth.SESSION_COOKIE))
    if user is not None:
        return user
    user = User(kind="guest")
    db.add(user)
    await db.flush()
    token = await auth.start_session(db, user.id)
    auth.set_session_cookie(response, token)
    return user


# ---- Queries ------------------------------------------------------------------------------


async def playable_day(db: AsyncSession, on: date) -> Day:
    day = (
        await db.execute(select(Day).where(Day.date == on, Day.status.in_(PLAYABLE)))
    ).scalar_one_or_none()
    if day is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No survey tonight yet.")
    return day


async def run_state(db: AsyncSession, user_id: uuid.UUID, day: Day) -> RunState | None:
    run = await db.get(Run, (user_id, day.id))
    if run is None:
        return None
    rows = await db.execute(
        select(Prompt.position, Prompt.text, Submission, Answer.canonical)
        .join(Prompt, Prompt.id == Submission.prompt_id)
        .outerjoin(Answer, Answer.id == Submission.answer_id)
        .where(Submission.user_id == user_id, Prompt.day_id == day.id)
        .order_by(Prompt.position)
    )
    results = [
        ResultOut(
            position=position,
            prompt=prompt_text,
            typed=sub.raw_text,
            answer=canonical,
            tier=sub.tier,
            points=sub.points,
        )
        for position, prompt_text, sub, canonical in rows.all()
    ]
    points = sum(r.points for r in results)
    return RunState(
        position=run.current_position,
        finished=run.finished_at is not None,
        points=points,
        distance_ly=light_years(points),
        results=results,
    )


async def most_common(db: AsyncSession, prompt_id: int, top: int = 2) -> list[Common]:
    """The answers with the highest p̂ right now, live counts blended with the prior."""
    rows = (
        await db.execute(
            select(
                Answer.canonical, Answer.prior_p, func.coalesce(AnswerCount.count, 0)
            )
            .outerjoin(
                AnswerCount,
                (AnswerCount.answer_id == Answer.id)
                & (AnswerCount.prompt_id == prompt_id),
            )
            .where(Answer.prompt_id == prompt_id)
        )
    ).all()
    total = sum(count for _, _, count in rows)
    shares = [
        (name, p_hat(count, total, prior, len(rows))) for name, prior, count in rows
    ]
    shares.sort(key=lambda pair: pair[1], reverse=True)
    return [Common(answer=name, share=share) for name, share in shares[:top]]


async def run_points(db: AsyncSession, user_id: uuid.UUID, day_id: int) -> int:
    return (
        await db.execute(
            select(func.coalesce(func.sum(Submission.points), 0))
            .join(Prompt, Prompt.id == Submission.prompt_id)
            .where(Submission.user_id == user_id, Prompt.day_id == day_id)
        )
    ).scalar_one()


async def prompt_at(db: AsyncSession, day_id: int, position: int) -> Prompt:
    found = (
        await db.execute(
            select(Prompt).where(
                Prompt.day_id == day_id,
                Prompt.position == position,
                Prompt.status == "approved",
            )
        )
    ).scalar_one_or_none()
    if found is None:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND, "This night's survey is incomplete."
        )
    return found


async def lock_run(db: AsyncSession, user_id: uuid.UUID, day_id: int) -> Run | None:
    return (
        await db.execute(
            select(Run)
            .where(Run.user_id == user_id, Run.day_id == day_id)
            .with_for_update()
        )
    ).scalar_one_or_none()


async def record_miss(
    db: AsyncSession, user_id: uuid.UUID, prompt_id: int, raw: str
) -> None:
    await db.execute(
        insert(Submission)
        .values(
            user_id=user_id, prompt_id=prompt_id, raw_text=raw, status="miss", points=0
        )
        .on_conflict_do_nothing(constraint="uq_submissions_user_id_prompt_id")
    )


# ---- Scoring an answer ----------------------------------------------------------------------


@dataclass(frozen=True)
class Scored:
    status: Literal["accepted", "miss"]
    reason: Literal["matched", "empty", "unknown", "ambiguous", "unsure"]
    answer_id: int | None = None
    canonical: str | None = None
    tier: str | None = None
    points: int = 0
    p_hat: float | None = None


async def score_answer(
    db: AsyncSession, prompt_id: int, typed: str, *, final: bool
) -> tuple[Scored, list[Common], str | None]:
    """Match and score one answer. Returns the result, the most common answers and, when it
    didn't land, one suggestion."""
    rows = (
        await db.execute(
            select(AnswerAlias.alias, Answer.id, Answer.canonical, Answer.prior_p)
            .join(Answer, Answer.id == AnswerAlias.answer_id)
            .where(Answer.prompt_id == prompt_id)
        )
    ).all()
    aliases = {alias: answer_id for alias, answer_id, _, _ in rows}
    answers = {answer_id: (name, prior) for _, answer_id, name, prior in rows}
    found = match(typed, aliases)
    if found.answer_id is None:
        reason = {"empty": "empty", "ambiguous": "ambiguous"}.get(found.kind, "unknown")
        hint = None if final else suggest(typed, aliases)
        name = answers[hint][0] if hint is not None else None
        return Scored(status="miss", reason=reason), [], name  # type: ignore[arg-type]

    name, prior = answers[found.answer_id]
    if found.guessed and not final:
        # Ask first. When time runs out there is nobody to ask, and the guess counts.
        return Scored(status="miss", reason="unsure"), [], name
    # Count this answer, holding its counter row until commit so two players at the same
    # moment can't read the same count. Scored on the counts before it.
    count = (
        await db.execute(
            insert(AnswerCount)
            .values(prompt_id=prompt_id, answer_id=found.answer_id, count=1)
            .on_conflict_do_update(
                index_elements=[AnswerCount.prompt_id, AnswerCount.answer_id],
                set_={"count": AnswerCount.count + 1},
            )
            .returning(AnswerCount.count)
        )
    ).scalar_one() - 1
    counts = dict(
        (
            await db.execute(
                select(AnswerCount.answer_id, AnswerCount.count).where(
                    AnswerCount.prompt_id == prompt_id
                )
            )
        ).all()
    )
    total = sum(counts.values())
    result = score(count, total - 1, prior, len(answers))
    # "Most wrote" is about everyone else: leave this answer out, or with few players the
    # player is shown their own answer back.
    counts[found.answer_id] -= 1
    shares = sorted(
        (
            (p_hat(counts.get(i, 0), total - 1, p, len(answers)), n)
            for i, (n, p) in answers.items()
        ),
        reverse=True,
    )
    common = [Common(answer=n, share=sh) for sh, n in shares[:2]]
    scored = Scored(
        status="accepted",
        reason="matched",
        answer_id=found.answer_id,
        canonical=name,
        tier=result.tier,
        points=result.points,
        p_hat=result.p_hat,
    )
    return scored, common, None


# ---- Endpoints ----------------------------------------------------------------------------


@router.get("/days/today")
async def read_today(db: Db, me: auth.CurrentUser) -> TodayOut:
    day = await playable_day(db, today())
    count = (
        await db.execute(
            select(func.count())
            .select_from(Prompt)
            .where(Prompt.day_id == day.id, Prompt.status == "approved")
        )
    ).scalar_one()
    state = await run_state(db, me.id, day) if me is not None else None
    return TodayOut(date=day.date, number=day.number, prompt_count=count, run=state)


@router.post("/runs/today/next")
async def next_target(request: Request, response: Response, db: Db) -> TargetOut:
    user = await player(request, response, db)
    day = await playable_day(db, today())
    run = await lock_run(db, user.id, day.id)
    if run is None:
        run = Run(user_id=user.id, day_id=day.id, current_position=0)
        db.add(run)
        await db.flush()

    if run.finished_at is not None:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "You've finished tonight's survey."
        )

    t = now()
    if run.deadline_at is not None:
        # A target is open. Within its time, show it again (a reload doesn't reset the timer).
        current = await prompt_at(db, day.id, run.current_position)
        if t <= run.deadline_at + GRACE:
            await db.commit()
            return _target(current, run.deadline_at, t)
        # Its time ran out without an answer: that's a miss, and we move on.
        await record_miss(db, user.id, current.id, "")
        run.deadline_at = None
        if run.current_position >= PROMPTS_PER_DAY:
            run.finished_at = t
            await award_night(db, user.id, day, t)
            await db.commit()
            raise HTTPException(
                status.HTTP_409_CONFLICT, "You've finished tonight's survey."
            )

    run.current_position += 1
    target = await prompt_at(db, day.id, run.current_position)
    run.deadline_at = t + timedelta(seconds=ANSWER_SECONDS)
    deadline = run.deadline_at
    await db.commit()
    return _target(target, deadline, t)


def _target(prompt: Prompt, deadline: datetime, t: datetime) -> TargetOut:
    return TargetOut(
        prompt_id=prompt.id,
        position=prompt.position,
        prompt_count=PROMPTS_PER_DAY,
        text=prompt.text,
        category=prompt.category,
        deadline_at=deadline,
        seconds_left=max(0.0, (deadline - t).total_seconds()),
    )


@router.post("/runs/today/answer")
async def answer_target(body: AnswerIn, request: Request, db: Db) -> AnswerOut:
    t = now()
    user = await auth.user_for_token(db, request.cookies.get(auth.SESSION_COOKIE))
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Start the survey first.")
    # Tonight's run and its open target in one round trip, holding the run until commit.
    found = (
        await db.execute(
            select(Run, Prompt)
            .join(Day, Day.id == Run.day_id)
            .join(
                Prompt,
                (Prompt.day_id == Day.id) & (Prompt.position == Run.current_position),
            )
            .where(
                Run.user_id == user.id,
                Day.date == today(),
                Day.status.in_(PLAYABLE),
                Prompt.status == "approved",
            )
            .with_for_update(of=Run)
        )
    ).one_or_none()
    if found is None:
        raise HTTPException(status.HTTP_409_CONFLICT, "No target is open.")
    run, current = found
    if run.deadline_at is None or run.finished_at is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "No target is open.")
    if current.id != body.prompt_id:
        raise HTTPException(status.HTTP_409_CONFLICT, "That isn't the open target.")

    started = run.deadline_at - timedelta(seconds=ANSWER_SECONDS)
    ms_taken = int((t - started).total_seconds() * 1000)
    late = t > run.deadline_at + GRACE
    common: list[Common] = []
    hint = None
    if late:
        result = Scored(status="miss", reason="unknown")
    else:
        result, common, hint = await score_answer(
            db, current.id, body.text, final=body.final
        )
        if result.status == "miss" and not body.final:
            # It didn't land, and there's still time: nothing is recorded, the target stays open.
            position = current.position
            await db.rollback()
            return AnswerOut(
                position=position,
                status="retry",
                tier=None,
                points=0,
                distance_ly=0,
                answer=None,
                reason=result.reason,
                share=None,
                most_common=[],
                suggestion=hint,
                total_points=None,
                finished=False,
            )

    if result.status == "miss":
        # Shown on the reveal: what most people wrote instead.
        common = await most_common(db, current.id)
    db.add(
        Submission(
            user_id=user.id,
            prompt_id=current.id,
            raw_text=body.text,
            answer_id=result.answer_id,
            status=result.status,
            tier=result.tier,
            points=result.points,
            p_at_submit=result.p_hat,
            ms_taken=ms_taken,
        )
    )
    run.deadline_at = None
    finished = run.current_position >= PROMPTS_PER_DAY
    kept: list[KeptOut] = []
    if finished:
        run.finished_at = t
        day = await db.get(Day, run.day_id)
        assert day is not None
        kept = await award_night(db, user.id, day, t, body.utc_offset_min)
    await db.flush()
    total_points = await run_points(db, user.id, run.day_id)
    await db.commit()

    return AnswerOut(
        position=current.position,
        status=result.status,
        tier=result.tier,
        points=result.points,
        distance_ly=light_years(result.points),
        answer=result.canonical,
        reason="late" if late else result.reason,
        share=result.p_hat,
        most_common=common,
        kept=kept,
        total_points=total_points,
        finished=finished,
    )


class ChartAnswer(BaseModel):
    answer: str
    share: float
    tier: str
    points: int
    yours: bool


class ChartOut(BaseModel):
    position: int
    prompt: str
    answers: list[ChartAnswer]
    total: int = Field(description="Valid answers in all; `answers` holds the top ones")


# Enough for every answer to any prompt in the bank; the recap filters them by tier.
CHART_LIMIT = 1000


@router.get("/runs/today/chart/{position}")
async def read_chart(position: int, db: Db, me: auth.CurrentUser) -> ChartOut:
    """Every valid answer to one of tonight's targets, with what it's worth right now.

    Only once the player has finished tonight's survey: before that it would hand out answers.
    """
    if me is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Start the survey first.")
    day = await playable_day(db, today())
    run = await db.get(Run, (me.id, day.id))
    if run is None or run.finished_at is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Finish tonight's survey first.")
    prompt = await prompt_at(db, day.id, position)
    rows = (
        await db.execute(
            select(Answer.id, Answer.canonical, Answer.prior_p, AnswerCount.count)
            .outerjoin(
                AnswerCount,
                (AnswerCount.answer_id == Answer.id)
                & (AnswerCount.prompt_id == prompt.id),
            )
            .where(Answer.prompt_id == prompt.id)
        )
    ).all()
    mine = (
        await db.execute(
            select(
                Submission.answer_id,
                Submission.tier,
                Submission.points,
                Submission.p_at_submit,
            ).where(Submission.user_id == me.id, Submission.prompt_id == prompt.id)
        )
    ).one_or_none()
    mine_id = mine.answer_id if mine else None
    # Everyone else's answers, as the player's own was scored: leave theirs out, or with few
    # players it inflates its own share (one answer of one is 100%).
    counts = {answer_id: count or 0 for answer_id, _, _, count in rows}
    if mine_id in counts and counts[mine_id] > 0:
        counts[mine_id] -= 1
    total = sum(counts.values())
    chart = []
    for answer_id, name, prior, _ in rows:
        share = p_hat(counts[answer_id], total, prior, len(rows))
        if mine and mine.tier and answer_id == mine_id:
            # What they were given when they answered, which never changes afterwards.
            chart.append(
                ChartAnswer(
                    answer=name,
                    share=mine.p_at_submit if mine.p_at_submit is not None else share,
                    tier=mine.tier,
                    points=mine.points,
                    yours=True,
                )
            )
            continue
        tier = tier_for(share)
        chart.append(
            ChartAnswer(
                answer=name, share=share, tier=tier, points=POINTS[tier], yours=False
            )
        )
    chart.sort(key=lambda a: a.share, reverse=True)
    # Keep the player's own answer even when it's past the cut.
    top = chart[:CHART_LIMIT] + [a for a in chart[CHART_LIMIT:] if a.yours]
    return ChartOut(
        position=position, prompt=prompt.text, answers=top, total=len(chart)
    )


@router.post("/runs/today/shared")
async def shared_today(db: Db, me: auth.CurrentUser) -> list[KeptOut]:
    """The player copied tonight's result to share it: that keeps the "shared" keepsake."""
    if me is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Start the survey first.")
    day = await playable_day(db, today())
    run = await db.get(Run, (me.id, day.id))
    if run is None or run.finished_at is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Finish tonight's survey first.")
    kept = await keep(db, me.id, day.id, {"shared": 0}, now())
    await db.commit()
    return kept
