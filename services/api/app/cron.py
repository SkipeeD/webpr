"""Scheduled jobs, called over HTTP by cron-job.org (ADR 0001).

POST /api/internal/cron/step    one bounded piece of work: add one prompt to the next day that
                                needs one, or sample one prompt's priors. Call it repeatedly.
POST /api/internal/cron/check   503 unless the next days are ready, so cron-job.org emails us.

Both want `Authorization: Bearer <API_CRON_SECRET>`. Progress lives in the database, so a
retry or a double call is harmless.
"""

import asyncio
import random
import secrets
from datetime import date, timedelta
from typing import Annotated

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.bank.build import build_answers
from app.bank.schedule import DAY_MIX, candidates
from app.bank.templates import Variant, load_bank
from app.bank.wikidata import fetch_items
from app.db import get_session
from app.game import PLAYABLE, PROMPTS_PER_DAY, today
from app.models import Day, Prompt
from app.priors import sample_prompt
from app.seed import BuiltPrompt, load_history, save_prompt
from app.settings import Settings, get_settings

# The days kept ready after today (ADR 0001).
DAYS_AHEAD = 7
# cron-job.org gives up after 30 seconds, and a cold start takes some of that before the slow part.
STEP_TIMEOUT_S = 20.0


def authorised(
    settings: Annotated[Settings, Depends(get_settings)],
    authorization: Annotated[str, Header()] = "",
) -> Settings:
    if not settings.cron_secret:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Cron isn't set up.")
    expected = f"Bearer {settings.cron_secret}"
    if not secrets.compare_digest(authorization.encode(), expected.encode()):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Wrong cron secret.")
    return settings


router = APIRouter(prefix="/api/internal/cron", include_in_schema=False)
Db = Annotated[AsyncSession, Depends(get_session)]
Authorised = Annotated[Settings, Depends(authorised)]


async def next_unfinished(db: AsyncSession) -> tuple[date, Day | None] | None:
    """The first date from today on that has no survey, or one still being built."""
    first = today()
    wanted = [first + timedelta(days=n) for n in range(DAYS_AHEAD + 1)]
    rows = await db.scalars(select(Day).where(Day.date.in_(wanted)))
    days = {d.date: d for d in rows}
    for on in wanted:
        day = days.get(on)
        if day is None or day.status == "building":
            return on, day
    return None


def pick(
    bank: list[Variant],
    day: date,
    used: list[str],
    last_variant: dict[str, date],
    last_template: dict[str, date],
) -> Variant | None:
    """A variant for the day's next prompt, keeping the day's mix (`used` are its templates).

    Random on purpose: a template that failed or timed out isn't picked again and again.
    """
    rng = random.Random()
    groups = {v.variant_id: v.group for v in bank}
    missing = [
        group
        for group, quota in DAY_MIX.items()
        for _ in range(quota - sum(groups.get(i) == group for i in used))
    ]
    rng.shuffle(missing)
    # A group that has run dry gives its place to the other.
    for group in [*missing, *DAY_MIX]:
        found = candidates(bank, group, day, last_variant, last_template, set(), rng)
        if found:
            return found[0]
    return None


async def add_prompt(
    db: AsyncSession, settings: Settings, on: date, day: Day | None
) -> str:
    if not settings.wikimedia_contact:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "API_WIKIMEDIA_CONTACT isn't set."
        )
    last_variant, last_template, _, number = await load_history(db)
    used: list[str] = []
    if day is not None:
        used = [
            t or ""
            for t in await db.scalars(
                select(Prompt.template_id).where(Prompt.day_id == day.id)
            )
        ]
    variant = pick(load_bank(), on, used, last_variant, last_template)
    if variant is None:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "The prompt bank has run out."
        )
    day_id = day.id if day else None
    # Don't hold a database connection while Wikidata thinks.
    await db.commit()

    try:
        async with asyncio.timeout(STEP_TIMEOUT_S), httpx.AsyncClient() as client:
            items = await fetch_items(
                client, variant.body, variant.min_sitelinks, settings.wikimedia_contact
            )
    except (TimeoutError, httpx.HTTPError) as error:
        return f"{on}: {variant.variant_id} failed ({type(error).__name__}), try again"
    answers = build_answers(items)
    if len(answers) < variant.min_answers:
        return f"{on}: {variant.variant_id} has too few answers, try again"

    try:
        if day_id is None:
            new = Day(date=on, number=number + 1, status="building")
            db.add(new)
            await db.flush()
            day_id = new.id
        position = len(used) + 1
        await save_prompt(
            db, day_id, position, BuiltPrompt(variant, answers), approve=True
        )
        if position == PROMPTS_PER_DAY:
            row = await db.get(Day, day_id)
            assert row is not None
            row.status = "scheduled"
        await db.commit()
    except IntegrityError:
        # Another call got there first.
        await db.rollback()
        return f"{on}: already being built"
    return f"{on}: prompt {position} of {PROMPTS_PER_DAY}, {variant.text}"


async def sample_next(db: AsyncSession, settings: Settings) -> str | None:
    """Priors for one prompt of a coming day that has none yet. None when there is none."""
    waiting = (
        await db.execute(
            select(Prompt, Day.date)
            .join(Day, Day.id == Prompt.day_id)
            .where(
                Day.date >= today(),
                Day.status.in_(PLAYABLE),
                Prompt.status == "approved",
                Prompt.priors_sampled == 0,
            )
            .order_by(Day.date, func.random())
            .limit(1)
        )
    ).one_or_none()
    if waiting is None:
        return None
    prompt, on = waiting
    label = f"{on}: priors for {prompt.text}"
    try:
        async with asyncio.timeout(STEP_TIMEOUT_S), httpx.AsyncClient() as client:
            done = await sample_prompt(
                db, client, settings, prompt, write=True, pause_s=0
            )
    except TimeoutError:
        await db.rollback()
        return f"{label} timed out, try again"
    if done is None:
        return f"{label}: no usable answers, try again"
    await db.commit()
    return f"{label}: {done.tally.total} simulated players"


@router.post("/step")
async def step(db: Db, settings: Authorised) -> dict[str, str]:
    # Surveys first: a day without priors can be played, a missing day can't.
    unfinished = await next_unfinished(db)
    if unfinished is not None:
        return {"done": await add_prompt(db, settings, *unfinished)}
    if settings.llm_key:
        done = await sample_next(db, settings)
        if done is not None:
            return {"done": done}
    return {"done": "nothing to do"}


@router.post("/check")
async def check(db: Db, settings: Authorised) -> dict[str, str]:
    """Today's and the next two surveys must be playable, which leaves time to fix it."""
    wanted = [today() + timedelta(days=n) for n in range(3)]
    ready = set(
        await db.scalars(
            select(Day.date)
            .join(Prompt, Prompt.day_id == Day.id)
            .where(
                Day.date.in_(wanted),
                Day.status.in_(PLAYABLE),
                Prompt.status == "approved",
            )
            .group_by(Day.date)
            .having(func.count() == PROMPTS_PER_DAY)
        )
    )
    missing = [str(d) for d in wanted if d not in ready]
    if missing:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, f"Not ready: {', '.join(missing)}"
        )
    return {"ready": f"{wanted[0]} to {wanted[-1]}"}
