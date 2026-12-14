"""Re-estimate answer priors with simulated players from Gemini (ADR 0003).

    python -m app.priors --date 2026-12-15                 # dry run: print, write nothing
    python -m app.priors --date 2026-12-15 --days 5 --write
    python -m app.priors --date 2026-12-15 --position 3 --write

For each prompt: ask the model for answers from four kinds of crowd (50 each), match them with
the game's matcher, and blend the counts into the Wikidata prior:
p = (c + α·wiki) / (C + α). The Wikidata prior is kept in answers.wiki_p, so a rerun starts
from it again and never blends twice. Answers built before migration 0004 have no wiki_p: their
prior is re-sharpened with today's formula first (app/bank/build.py: priors).
"""

import argparse
import asyncio
import math
from dataclasses import dataclass
from datetime import date, timedelta

import httpx
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.bank.build import priors as sharpen
from app.bank.priors import CROWDS, Tally, blend, question, tally
from app.db import make_engine
from app.llm import LlmError, ask_answers
from app.models import Answer, AnswerAlias, Day, Prompt
from app.settings import Settings, get_settings

# Stay under the free tier's 15 requests a minute.
PAUSE_S = 5.0
SHOW = 8


@dataclass
class Sampled:
    position: int
    text: str
    tally: Tally
    models: set[str]
    names: dict[int, str]
    wiki: dict[int, float]
    new: dict[int, float]


def wiki_prior(rows: list[tuple[int, float, float | None]]) -> dict[int, float]:
    """The Wikidata prior of each answer: wiki_p when stored, else rebuilt from prior_p.

    Before migration 0004, prior_p was sitelinks² normalised, so √prior_p is proportional to
    sitelinks, and today's sharpening can be applied to it.
    """
    if all(w is not None for _, _, w in rows):
        return {i: w for i, _, w in rows if w is not None}
    ids = [i for i, _, _ in rows]
    # priors() takes sitelink counts; anything proportional to them works. Scaled to keep
    # precision for tiny priors.
    links = [math.sqrt(p) * 1e6 for _, p, _ in rows]
    return dict(zip(ids, sharpen(links), strict=True))  # type: ignore[arg-type]


async def simulate(
    client: httpx.AsyncClient, settings: Settings, text: str, pause_s: float = PAUSE_S
) -> tuple[list[str], set[str]]:
    """Ask every crowd. With `pause_s` they go one at a time, with that gap; with 0, all at
    once, for a caller that is short of time."""

    async def ask(crowd: str) -> tuple[str, list[str]] | None:
        try:
            return await ask_answers(
                client,
                key=settings.llm_key or "",
                model=settings.llm_model,
                text=question(text, crowd),
            )
        except LlmError as e:
            print(f"    {crowd}: {e}")
            return None

    replies: list[tuple[str, list[str]] | None] = []
    if pause_s:
        for crowd in CROWDS:
            replies.append(await ask(crowd))
            await asyncio.sleep(pause_s)
    else:
        replies = list(await asyncio.gather(*(ask(c) for c in CROWDS)))
    answers = [a for reply in replies if reply for a in reply[1]]
    return answers, {reply[0] for reply in replies if reply}


async def sample_prompt(
    db: AsyncSession,
    client: httpx.AsyncClient,
    settings: Settings,
    prompt: Prompt,
    write: bool,
    pause_s: float = PAUSE_S,
) -> Sampled | None:
    """Simulate players for one prompt and, with `write`, store the blended priors.

    None when the model gave nothing usable: the prompt keeps its priors.
    """
    rows = (
        await db.execute(
            select(Answer.id, Answer.prior_p, Answer.wiki_p, Answer.canonical).where(
                Answer.prompt_id == prompt.id
            )
        )
    ).all()
    if not rows:
        return None
    aliases = dict(
        (
            await db.execute(
                select(AnswerAlias.alias, AnswerAlias.answer_id)
                .join(Answer, Answer.id == AnswerAlias.answer_id)
                .where(Answer.prompt_id == prompt.id)
            )
        ).all()
    )
    simulated, models = await simulate(client, settings, prompt.text, pause_s)
    t = tally(simulated, aliases)
    if not sum(t.counts.values()):
        return None
    wiki = wiki_prior([(i, p, w) for i, p, w, _ in rows])
    new = blend(wiki, t.counts)
    if write:
        await db.execute(
            update(Answer),
            [{"id": i, "wiki_p": wiki[i], "prior_p": new[i]} for i in wiki],
        )
        prompt.priors_sampled = t.total
    return Sampled(
        position=prompt.position,
        text=prompt.text,
        tally=t,
        models=models,
        names={i: name for i, _, _, name in rows},
        wiki=wiki,
        new=new,
    )


async def sample_day(
    db: AsyncSession,
    client: httpx.AsyncClient,
    settings: Settings,
    day: Day,
    *,
    write: bool,
    position: int | None = None,
) -> list[Sampled]:
    """Sample every prompt of a day (or one). With `write`, commits after each prompt, so a
    failure halfway keeps what's done; a prompt with priors_sampled > 0 is skipped."""
    query = select(Prompt).where(Prompt.day_id == day.id).order_by(Prompt.position)
    if position is not None:
        query = query.where(Prompt.position == position)
    out: list[Sampled] = []
    for prompt in (await db.execute(query)).scalars().all():
        if write and prompt.priors_sampled and position is None:
            print(f"  {prompt.position}. {prompt.text}: already sampled, skipped")
            continue
        done = await sample_prompt(db, client, settings, prompt, write)
        if done is None:
            print(f"  {prompt.position}. {prompt.text}: no usable answers, priors kept")
            continue
        if write:
            await db.commit()
        report(done)
        out.append(done)
    return out


def report(s: Sampled) -> None:
    matched = sum(s.tally.counts.values())
    print(
        f"\n  {s.position}. {s.text}  ({len(s.wiki)} answers; "
        f"{', '.join(sorted(s.models)) or 'no model'})"
    )
    print(f"     simulated {s.tally.total}, matched {matched}")
    print(f"     {'answer':<30}{'wikidata':>10}{'simulated':>11}{'new':>8}")
    for i in sorted(s.new, key=lambda i: s.new[i], reverse=True)[:SHOW]:
        print(
            f"     {s.names[i][:29]:<30}{s.wiki[i]:>10.1%}"
            f"{s.tally.counts.get(i, 0):>11}{s.new[i]:>8.1%}"
        )
    if s.tally.unmatched:
        print(
            "     unmatched:",
            ", ".join(f"{k} ×{n}" for k, n in s.tally.unmatched.most_common(6)),
        )


async def main(start: date, days: int, position: int | None, write: bool) -> None:
    settings = get_settings()
    if not settings.llm_key:
        raise SystemExit("API_LLM_KEY is not set: priors stay Wikidata-only.")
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
                await sample_day(
                    db, client, settings, day, write=write, position=position
                )
    finally:
        await engine.dispose()


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawTextHelpFormatter
    )
    p.add_argument("--date", type=date.fromisoformat, required=True)
    p.add_argument("--days", type=int, default=1)
    p.add_argument("--position", type=int, choices=range(1, 8))
    p.add_argument("--write", action="store_true", help="store the new priors")
    return p.parse_args()


if __name__ == "__main__":
    args = parse_args()
    asyncio.run(main(args.date, args.days, args.position, args.write))
