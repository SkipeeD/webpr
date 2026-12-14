"""Rebuild the answers of days that already exist, keeping what players have done.

    python -m app.refresh --date 2026-12-14                  # dry run: print, write nothing
    python -m app.refresh --date 2026-12-14 --days 6 --write

For each prompt: fetch its template from Wikidata again, add the answers and aliases that are
missing, reset the priors and, with an LLM key, sample them with simulated players. Answer ids
never change and no answer is removed, so submissions and live counts stay. Scores already
given stay too: they lock at submission time (2-scoring.md).
"""

import argparse
import asyncio
from datetime import date, timedelta

import httpx
from sqlalchemy import delete, insert, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.bank.build import BuiltAnswer, build_answers
from app.bank.templates import Variant, load_bank
from app.bank.wikidata import fetch_items
from app.db import make_engine
from app.models import Answer, AnswerAlias, Day, Prompt
from app.priors import report, sample_prompt
from app.settings import Settings, get_settings


def merge(
    built: list[BuiltAnswer], existing: list[tuple[int, str, str | None]]
) -> tuple[dict[int, BuiltAnswer], list[BuiltAnswer]]:
    """Pair the fresh answers with the stored ones, `existing` being (id, canonical, qid).

    Returns the stored answers found again (by id) and the ones to add. A fresh answer whose
    name a stored answer already has is that answer.
    """
    by_qid = {qid: i for i, _, qid in existing if qid}
    by_name = {name: i for i, name, _ in existing}
    found: dict[int, BuiltAnswer] = {}
    new: list[BuiltAnswer] = []
    for answer in built:
        i = by_qid.get(answer.qid, by_name.get(answer.canonical))
        if i is None:
            new.append(answer)
        else:
            found.setdefault(i, answer)
    return found, new


async def apply(
    db: AsyncSession,
    prompt_id: int,
    found: dict[int, BuiltAnswer],
    new: list[BuiltAnswer],
    gone: list[int],
) -> None:
    """Write one prompt's merge. `gone` are stored answers Wikidata no longer returns: they
    stay, with the smallest prior."""
    paired = dict(found)
    if new:
        ids = (
            await db.scalars(
                insert(Answer).returning(Answer.id, sort_by_parameter_order=True),
                [
                    {
                        "prompt_id": prompt_id,
                        "canonical": a.canonical,
                        "wikidata_qid": a.qid,
                    }
                    for a in new
                ],
            )
        ).all()
        paired.update(zip(ids, new, strict=True))

    floor = min(a.prior_p for a in paired.values())
    total = sum(a.prior_p for a in paired.values()) + floor * len(gone)
    priors = {i: a.prior_p / total for i, a in paired.items()}
    priors.update({i: floor / total for i in gone})
    await db.execute(
        update(Answer),
        [{"id": i, "prior_p": p, "wiki_p": p} for i, p in priors.items()],
    )

    # A name that now belongs to a fresh answer must not stay on an old one too.
    taken = {alias for a in paired.values() for alias in a.aliases}
    await db.execute(
        delete(AnswerAlias).where(
            or_(
                AnswerAlias.answer_id.in_(paired),
                AnswerAlias.answer_id.in_(gone) & AnswerAlias.alias.in_(taken),
            )
        )
    )
    await db.execute(
        insert(AnswerAlias),
        [
            {"answer_id": i, "alias": alias, "language": "en"}
            for i, a in paired.items()
            for alias in sorted(a.aliases)
        ],
    )


async def refresh_prompt(
    db: AsyncSession,
    client: httpx.AsyncClient,
    settings: Settings,
    prompt: Prompt,
    variant: Variant,
    write: bool,
) -> None:
    items = await fetch_items(
        client, variant.body, variant.min_sitelinks, settings.wikimedia_contact or ""
    )
    built = build_answers(items)
    rows = (
        await db.execute(
            select(Answer.id, Answer.canonical, Answer.wikidata_qid).where(
                Answer.prompt_id == prompt.id
            )
        )
    ).all()
    found, new = merge(built, [tuple(r) for r in rows])
    top = ", ".join(a.canonical for a in sorted(new, key=lambda a: -a.prior_p)[:6])
    print(
        f"  {prompt.position}. {prompt.text}: {len(rows)} answers, {len(new)} missing"
        + (f" ({top})" if top else "")
    )
    if not write or not built:
        return
    await apply(db, prompt.id, found, new, [i for i, _, _ in rows if i not in found])
    prompt.priors_sampled = 0
    if settings.llm_key:
        done = await sample_prompt(db, client, settings, prompt, write=True)
        if done is None:
            print("     no usable AI answers: Wikidata priors kept")
        else:
            report(done)
    await db.commit()


async def main(start: date, days: int, write: bool) -> None:
    settings = get_settings()
    if not settings.wikimedia_contact:
        raise SystemExit(
            "Set API_WIKIMEDIA_CONTACT in services/api/.env (Wikimedia robot policy)."
        )
    bank = {v.variant_id: v for v in load_bank()}
    engine = make_engine(settings.database_url)
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    try:
        async with sessions() as db, httpx.AsyncClient() as client:
            for offset in range(days):
                on = start + timedelta(days=offset)
                day = (
                    await db.execute(select(Day).where(Day.date == on))
                ).scalar_one_or_none()
                if day is None:
                    print(f"\n{on}: no day, skipped")
                    continue
                print(f"\n{on} (No. {day.number}){'' if write else '  — dry run'}")
                prompts = (
                    await db.scalars(
                        select(Prompt)
                        .where(Prompt.day_id == day.id)
                        .order_by(Prompt.position)
                    )
                ).all()
                for prompt in prompts:
                    variant = bank.get(prompt.template_id or "")
                    if variant is None:
                        print(
                            f"  {prompt.position}. {prompt.text}: no template, skipped"
                        )
                        continue
                    try:
                        await refresh_prompt(
                            db, client, settings, prompt, variant, write
                        )
                    except httpx.HTTPError as error:
                        await db.rollback()
                        print(f"     Wikidata error ({type(error).__name__}), skipped")
                    await asyncio.sleep(1.0)
    finally:
        await engine.dispose()


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawTextHelpFormatter
    )
    p.add_argument("--date", type=date.fromisoformat, required=True)
    p.add_argument("--days", type=int, default=1)
    p.add_argument("--write", action="store_true", help="store the changes")
    return p.parse_args()


if __name__ == "__main__":
    args = parse_args()
    asyncio.run(main(args.date, args.days, args.write))
