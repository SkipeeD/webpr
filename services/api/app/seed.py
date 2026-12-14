"""Fill upcoming days with prompts and answers from the prompt bank and Wikidata.

    python -m app.seed --days 7 --dry-run          # show what would be created, write nothing
    python -m app.seed --days 7                    # create draft days (need approval)
    python -m app.seed --days 7 --approve          # create days ready to play
    python -m app.seed --start 2027-01-15 --days 3 # start from a given date
    python -m app.seed --days 7 --no-llm           # Wikidata priors only, no Gemini

Without --start, it continues after the last day in the database, or from tomorrow (Romanian time).
Dates that already exist are skipped, so running it twice is safe. The cron job does the same one
prompt at a time (app/cron.py).
"""

import argparse
import asyncio
import random
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta

import httpx
from sqlalchemy import func, insert, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.bank.build import BuiltAnswer, build_answers
from app.bank.schedule import DAY_MIX, NotEnoughPrompts, candidates
from app.bank.templates import Variant, load_bank
from app.bank.wikidata import fetch_items
from app.days import survey_date
from app.db import make_engine
from app.models import Answer, AnswerAlias, Day, Prompt
from app.priors import sample_day
from app.settings import get_settings

# Pause between Wikidata queries, to stay polite to a shared public service.
QUERY_PAUSE_S = 1.0


@dataclass
class BuiltPrompt:
    variant: Variant
    answers: list[BuiltAnswer]


async def load_history(
    session: AsyncSession,
) -> tuple[dict[str, date], dict[str, date], set[date], int]:
    """Last date each variant and each template was used, existing dates, highest day number."""
    rows = await session.execute(
        select(Prompt.template_id, func.max(Day.date))
        .join(Day, Prompt.day_id == Day.id)
        .where(Prompt.template_id.is_not(None))
        .group_by(Prompt.template_id)
    )
    last_variant: dict[str, date] = {}
    last_template: dict[str, date] = {}
    for variant_id, used in rows:
        last_variant[variant_id] = used
        base = variant_id.split(":", 1)[0]
        last_template[base] = max(used, last_template.get(base, used))
    dates = set((await session.scalars(select(Day.date))).all())
    max_number = (await session.scalar(select(func.max(Day.number)))) or 0
    return last_variant, last_template, dates, max_number


async def build_day(
    client: httpx.AsyncClient,
    bank: list[Variant],
    day: date,
    last_variant: dict[str, date],
    last_template: dict[str, date],
    contact: str,
    failed: set[str],
) -> list[BuiltPrompt]:
    """Pick and build one day. `failed` collects variants that can't be built, so later days
    in the same run don't query them again."""
    rng = random.Random(day.isoformat())
    built: list[BuiltPrompt] = []
    # A group that comes up short passes its missing slots to the next group, so a thin bank
    # gives a day with a different mix instead of no day at all. Science goes first.
    carried = 0
    for group, quota in DAY_MIX.items():
        needed = quota + carried
        got = 0
        for variant in candidates(
            bank, group, day, last_variant, last_template, failed, rng
        ):
            if got == needed:
                break
            try:
                items = await fetch_items(
                    client, variant.body, variant.min_sitelinks, contact
                )
            except httpx.HTTPError as error:
                print(
                    f"    skip {variant.variant_id}: Wikidata error ({type(error).__name__})"
                )
                failed.add(variant.variant_id)
                continue
            finally:
                await asyncio.sleep(QUERY_PAUSE_S)
            answers = build_answers(items)
            if len(answers) < variant.min_answers:
                print(f"    skip {variant.variant_id}: only {len(answers)} answers")
                failed.add(variant.variant_id)
                continue
            built.append(BuiltPrompt(variant, answers))
            got += 1
        carried = needed - got
        if carried:
            print(
                f"    WARNING: only {got} of {needed} {group} prompts; the bank needs more {group}"
            )
    if carried:
        raise NotEnoughPrompts(
            f"{day}: {carried} prompt(s) short even after falling back"
        )
    rng.shuffle(built)
    return built


async def save_day(
    session: AsyncSession,
    day: date,
    number: int,
    prompts: list[BuiltPrompt],
    approve: bool,
) -> None:
    row = Day(date=day, number=number, status="scheduled" if approve else "draft")
    session.add(row)
    await session.flush()
    for position, built in enumerate(prompts, start=1):
        await save_prompt(session, row.id, position, built, approve)


async def save_prompt(
    session: AsyncSession,
    day_id: int,
    position: int,
    built: BuiltPrompt,
    approve: bool,
) -> None:
    prompt = Prompt(
        day_id=day_id,
        position=position,
        text=built.variant.text,
        category=built.variant.category,
        template_id=built.variant.variant_id,
        source="template",
        status="approved" if approve else "draft",
    )
    session.add(prompt)
    await session.flush()
    answer_ids = (
        await session.scalars(
            insert(Answer).returning(Answer.id, sort_by_parameter_order=True),
            [
                {
                    "prompt_id": prompt.id,
                    "canonical": a.canonical,
                    "prior_p": a.prior_p,
                    "wiki_p": a.prior_p,
                    "wikidata_qid": a.qid,
                }
                for a in built.answers
            ],
        )
    ).all()
    aliases = [
        {"answer_id": answer_id, "alias": alias, "language": "en"}
        for answer_id, answer in zip(answer_ids, built.answers, strict=True)
        for alias in sorted(answer.aliases)
    ]
    await session.execute(insert(AnswerAlias), aliases)


def describe(day: date, number: int, prompts: list[BuiltPrompt]) -> None:
    print(f"\n#{number}  {day}")
    for position, built in enumerate(prompts, start=1):
        top = ", ".join(f"{a.canonical} {a.prior_p:.0%}" for a in built.answers[:3])
        print(
            f"  {position}. [{built.variant.group:7}] {built.variant.text}"
            f"  ({len(built.answers)} answers; top: {top})"
        )


async def main(
    start: date | None, days: int, approve: bool, dry_run: bool, llm: bool = True
) -> None:
    settings = get_settings()
    if not settings.wikimedia_contact:
        raise SystemExit(
            "Set API_WIKIMEDIA_CONTACT in services/api/.env (Wikimedia robot policy)."
        )
    bank = load_bank()
    engine = make_engine(settings.database_url)
    sessions = async_sessionmaker(engine, expire_on_commit=False)

    async with sessions() as session:
        last_variant, last_template, existing, number = await load_history(session)
    if start is None:
        tomorrow = survey_date(datetime.now(UTC)) + timedelta(days=1)
        start = max(
            max(existing, default=tomorrow - timedelta(days=1)) + timedelta(days=1),
            tomorrow,
        )

    failed: set[str] = set()
    async with httpx.AsyncClient() as client:
        for offset in range(days):
            day = start + timedelta(days=offset)
            if day in existing:
                print(f"\n{day}: already exists, skipped")
                continue
            print(f"\nBuilding {day}…")
            prompts = await build_day(
                client,
                bank,
                day,
                last_variant,
                last_template,
                settings.wikimedia_contact,
                failed,
            )
            number += 1
            describe(day, number, prompts)
            for built in prompts:
                last_variant[built.variant.variant_id] = day
                last_template[built.variant.base_id] = day
            if dry_run:
                continue
            async with sessions() as session, session.begin():
                await save_day(session, day, number, prompts, approve)
            print("  saved" + (" (scheduled)" if approve else " (draft)"))
            if llm and settings.llm_key:
                # Gemini's simulated players sharpen the Wikidata priors. A failure here leaves
                # the Wikidata priors, which still work; rerun with `python -m app.priors`.
                print("  sampling priors with simulated players…")
                async with sessions() as session:
                    row = (
                        await session.execute(select(Day).where(Day.date == day))
                    ).scalar_one()
                    await sample_day(session, client, settings, row, write=True)
    await engine.dispose()


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument(
        "--start", type=date.fromisoformat, help="first date, YYYY-MM-DD"
    )
    parser.add_argument("--days", type=int, default=7)
    parser.add_argument(
        "--no-llm",
        action="store_true",
        help="skip the Gemini priors (they can be added later with python -m app.priors)",
    )
    parser.add_argument(
        "--approve", action="store_true", help="schedule the days, ready to play"
    )
    parser.add_argument(
        "--dry-run", action="store_true", help="print the days, write nothing"
    )
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    asyncio.run(
        main(args.start, args.days, args.approve, args.dry_run, not args.no_llm)
    )
