"""Awarding keepsakes when a player finishes tonight's survey.

The catalogue (names, art, how to keep each one) lives in apps/web/lib/keepsakes.ts; the ids
here must match it. The multiplayer keepsakes (white dwarf, supernova, black hole duel…) wait
for multiplayer results to be recorded, and the observatory key is given by hand.
"""

import uuid
from dataclasses import dataclass
from datetime import date, datetime, timedelta

from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import AnswerCount, Day, Keepsake, Prompt, Run, Streak, Submission

# "Rare" on the Rare signals shelf: the Galaxy and Redshift tiers ("rare, impressive" and
# "almost nobody said it" in the design system).
RARE_TIERS = ("galaxy", "redshift")
# nights-in-a-row grows from spyglass (step 0) to refractor (1) to observatory dome (2).
NIGHTS_IN_A_ROW = (3, 7, 30)
TOTAL_NIGHTS = (
    (10, "nights-10"),
    (50, "nights-50"),
    (100, "nights-100"),
    (365, "nights-365"),
)
HUNDRED_TARGETS = 100
QUICK_MS = 10_000
RARE_RUN_NIGHTS = 7
TARGETS_500 = 500
# "Dawn watch": finishing from 05:00 to 07:59 in the player's own time.
DAWN_HOURS = range(5, 8)
# "After midnight" in the player's own time: from 00:00 to 04:59.
AFTER_MIDNIGHT_HOURS = range(5)
# Streak freezes (cloudy nights): one per 7 nights in a row, at most 2 held (2-scoring.md).
CLOUDY_EVERY = 7
CLOUDY_MAX = 2
# Days a survey can be played on, as in app.game.
PLAYABLE = ("scheduled", "live", "settled")


class KeptOut(BaseModel):
    """A keepsake just kept (or grown a step) by finishing the survey."""

    keepsake_id: str
    step: int


# ---- Rules, without the database ---------------------------------------------------------


@dataclass(frozen=True)
class StreakState:
    current: int
    best: int
    cloudy: int


def next_streak(before: StreakState, missed: int | None) -> StreakState:
    """The streak after finishing tonight.

    `missed` is how many survey nights went by since the last one observed, or None for a
    player's first night. Cloudy nights cover missed nights while they last.
    """
    if missed is None:
        current, cloudy = 1, before.cloudy
    elif missed == 0:
        current, cloudy = before.current + 1, before.cloudy
    elif missed <= before.cloudy:
        current, cloudy = before.current + 1, before.cloudy - missed
    else:
        current, cloudy = 1, 0
    if current % CLOUDY_EVERY == 0:
        cloudy = min(CLOUDY_MAX, cloudy + 1)
    return StreakState(current=current, best=max(before.best, current), cloudy=cloudy)


@dataclass(frozen=True)
class Night:
    """What a player did tonight and over all their nights, once tonight is finished."""

    tiers: list[str | None]  # one per target; None for a miss
    ms_taken: list[int | None]
    only_one: bool  # an answer nobody else had given when they gave it
    local_hour: int | None  # when they finished, in their own time; None if unknown
    streak: int
    came_back: bool  # tonight follows at least one missed night
    total_nights: int
    total_answered: int
    rare_nights_in_a_row: int


def earned(night: Night) -> dict[str, int]:
    """Every keepsake tonight qualifies for, with its step. Already-kept ones are filtered later."""
    out: dict[str, int] = {}
    answered = [t for t in night.tiers if t is not None]
    rare = sum(t in RARE_TIERS for t in answered)
    all_answered = len(answered) == len(night.tiers) and len(night.tiers) > 0

    for tier in set(answered):
        out[f"ring-{tier}"] = 0
    if night.total_nights >= 1:
        out["first-night"] = 0
    reached = [i for i, n in enumerate(NIGHTS_IN_A_ROW) if night.streak >= n]
    if reached:
        out["nights-in-a-row"] = reached[-1]
    if night.local_hour in AFTER_MIDNIGHT_HOURS:
        out["after-midnight"] = 0
    if night.local_hour in DAWN_HOURS:
        out["dawn-watch"] = 0
    if night.came_back:
        out["came-back"] = 0
    if night.total_answered >= HUNDRED_TARGETS:
        out["hundred-targets"] = 0
    if night.total_answered >= TARGETS_500:
        out["targets-500"] = 0
    if answered.count("redshift") >= 2:
        out["double-redshift"] = 0
    if all_answered:
        out["no-miss"] = 0
        if all(ms is not None and ms < QUICK_MS for ms in night.ms_taken):
            out["quick"] = 0
        if rare == len(night.tiers):
            out["all-rare"] = 0
        if all(t == "orbit" for t in answered):
            out["common-ground"] = 0
    if night.only_one:
        out["only-one"] = 0
    if rare >= 3:
        out["three-rare"] = 0
    if night.rare_nights_in_a_row >= RARE_RUN_NIGHTS:
        out["rare-run"] = 0
    for goal, keepsake_id in TOTAL_NIGHTS:
        if night.total_nights >= goal:
            out[keepsake_id] = 0
    return out


def local_hour(at: datetime, utc_offset_min: int | None) -> int | None:
    if utc_offset_min is None:
        return None
    return (at + timedelta(minutes=utc_offset_min)).hour


# ---- Awarding ------------------------------------------------------------------------------


async def keep(
    db: AsyncSession,
    user_id: uuid.UUID,
    day_id: int | None,
    wanted: dict[str, int],
    at: datetime,
) -> list[KeptOut]:
    """Store keepsakes; returns the ones that are new, or reached a higher step."""
    if not wanted:
        return []
    stmt = insert(Keepsake).values(
        [
            {
                "user_id": user_id,
                "keepsake_id": k,
                "step": s,
                "kept_at": at,
                "day_id": day_id,
            }
            for k, s in sorted(wanted.items())
        ]
    )
    stmt = stmt.on_conflict_do_update(
        index_elements=[Keepsake.user_id, Keepsake.keepsake_id],
        set_={
            "step": stmt.excluded.step,
            "kept_at": stmt.excluded.kept_at,
            "day_id": stmt.excluded.day_id,
            "seen_at": None,
        },
        where=Keepsake.step < stmt.excluded.step,
    ).returning(Keepsake.keepsake_id, Keepsake.step)
    rows = (await db.execute(stmt)).all()
    return [KeptOut(keepsake_id=k, step=s) for k, s in sorted(rows)]


async def award_night(
    db: AsyncSession,
    user_id: uuid.UUID,
    day: Day,
    at: datetime,
    utc_offset_min: int | None = None,
) -> list[KeptOut]:
    """Update the streak and keep everything tonight earned. Call once, when the run finishes."""
    await db.flush()
    subs = (
        await db.execute(
            select(
                Submission.tier, Submission.ms_taken, Submission.answer_id, Prompt.id
            )
            .join(Prompt, Prompt.id == Submission.prompt_id)
            .where(Submission.user_id == user_id, Prompt.day_id == day.id)
            .order_by(Prompt.position)
        )
    ).all()
    mine = [(prompt_id, answer_id) for _, _, answer_id, prompt_id in subs if answer_id]
    only_one = bool(mine) and bool(
        await db.scalar(
            select(func.count())
            .select_from(AnswerCount)
            .where(
                AnswerCount.count == 1,
                func.row(AnswerCount.prompt_id, AnswerCount.answer_id).in_(
                    [func.row(p, a) for p, a in mine]
                ),
            )
        )
    )

    streak = await db.get(Streak, user_id)
    if streak is None:
        streak = Streak(user_id=user_id, current=0, best=0, cloudy_nights=0)
        db.add(streak)
    missed: int | None = None
    if streak.last_day_id is not None and streak.last_day_id != day.id:
        last: date | None = await db.scalar(
            select(Day.date).where(Day.id == streak.last_day_id)
        )
        if last is not None:
            missed = await db.scalar(
                select(func.count())
                .select_from(Day)
                .where(Day.date > last, Day.date < day.date, Day.status.in_(PLAYABLE))
            )
    after = next_streak(
        StreakState(streak.current or 0, streak.best or 0, streak.cloudy_nights or 0),
        missed,
    )
    streak.current, streak.best, streak.cloudy_nights = (
        after.current,
        after.best,
        after.cloudy,
    )
    streak.last_day_id = day.id

    total_nights, total_answered = (
        await db.execute(
            select(
                select(func.count())
                .select_from(Run)
                .where(Run.user_id == user_id, Run.finished_at.is_not(None))
                .scalar_subquery(),
                select(func.count())
                .select_from(Submission)
                .where(Submission.user_id == user_id, Submission.status == "accepted")
                .scalar_subquery(),
            )
        )
    ).one()

    rare_nights = 0
    if any(tier in RARE_TIERS for tier, *_ in subs):
        recent = (
            (
                await db.execute(
                    select(Day.id)
                    .where(Day.date <= day.date, Day.status.in_(PLAYABLE))
                    .order_by(Day.date.desc())
                    .limit(RARE_RUN_NIGHTS)
                )
            )
            .scalars()
            .all()
        )
        with_rare = set(
            (
                await db.execute(
                    select(Prompt.day_id)
                    .join(Submission, Submission.prompt_id == Prompt.id)
                    .where(
                        Submission.user_id == user_id,
                        Submission.tier.in_(RARE_TIERS),
                        Prompt.day_id.in_(recent),
                    )
                    .distinct()
                )
            ).scalars()
        )
        for day_id in recent:
            if day_id not in with_rare:
                break
            rare_nights += 1

    night = Night(
        tiers=[tier for tier, *_ in subs],
        ms_taken=[ms for _, ms, *_ in subs],
        only_one=only_one,
        local_hour=local_hour(at, utc_offset_min),
        streak=after.current,
        came_back=bool(missed),
        total_nights=total_nights,
        total_answered=total_answered,
        rare_nights_in_a_row=rare_nights,
    )
    return await keep(db, user_id, day.id, earned(night), at)
