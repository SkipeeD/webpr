"""Re-estimate answer priors with simulated respondents (ADR 0003).

    python -m app.priors --date 2026-12-14 [--position 3]

Reads the day's prompts and answers, asks the model, and prints the Wikidata prior next to the
blended one. It writes nothing: storing the result comes with the next migration.
"""

import argparse
import asyncio
from datetime import date

import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker

from app.bank.priors import CROWDS, blend, question, tally
from app.db import make_engine
from app.llm import LlmError, ask_answers
from app.models import Answer, AnswerAlias, Day, Prompt
from app.settings import get_settings

# Stay under the free tier's 15 requests a minute.
PAUSE_S = 5.0
SHOW = 12


async def main(on: date, position: int | None) -> None:
    settings = get_settings()
    if not settings.llm_key:
        raise SystemExit("API_LLM_KEY is not set: priors stay Wikidata-only.")
    engine = make_engine(settings.database_url)
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    try:
        async with sessions() as db:
            day = (
                await db.execute(select(Day).where(Day.date == on))
            ).scalar_one_or_none()
            if day is None:
                raise SystemExit(f"No day on {on}.")
            query = select(Prompt.id, Prompt.position, Prompt.text).where(
                Prompt.day_id == day.id
            )
            if position is not None:
                query = query.where(Prompt.position == position)
            prompts = (await db.execute(query.order_by(Prompt.position))).all()

            async with httpx.AsyncClient() as client:
                for prompt_id, pos, text in prompts:
                    answers = (
                        await db.execute(
                            select(Answer.id, Answer.canonical, Answer.prior_p).where(
                                Answer.prompt_id == prompt_id
                            )
                        )
                    ).all()
                    aliases = dict(
                        (
                            await db.execute(
                                select(AnswerAlias.alias, AnswerAlias.answer_id)
                                .join(Answer, Answer.id == AnswerAlias.answer_id)
                                .where(Answer.prompt_id == prompt_id)
                            )
                        ).all()
                    )
                    simulated: list[str] = []
                    used: set[str] = set()
                    for crowd in CROWDS:
                        try:
                            model, got = await ask_answers(
                                client,
                                key=settings.llm_key,
                                model=settings.llm_model,
                                text=question(text, crowd),
                            )
                        except LlmError as e:
                            print(f"    {crowd}: {e}")
                            continue
                        used.add(model)
                        simulated += got
                        await asyncio.sleep(PAUSE_S)
                    report(pos, text, answers, aliases, simulated, used)
    finally:
        await engine.dispose()


def report(pos, text, answers, aliases, simulated, used) -> None:  # type: ignore[no-untyped-def]
    t = tally(simulated, aliases)
    wiki = {a.id: a.prior_p for a in answers}
    names = {a.id: a.canonical for a in answers}
    new = blend(wiki, t.counts)
    matched = sum(t.counts.values())
    print(
        f"\n{pos}. {text}  ({len(answers)} answers; models: {', '.join(sorted(used)) or 'none'})"
    )
    print(f"   simulated {t.total}, matched {matched}, unmatched {t.total - matched}")
    print(f"   {'answer':<32}{'wikidata':>10}{'simulated':>11}{'new':>9}")
    rows = sorted(wiki, key=lambda i: new[i], reverse=True)[:SHOW]
    for i in rows:
        print(
            f"   {names[i][:31]:<32}{wiki[i]:>10.1%}{t.counts.get(i, 0):>11}{new[i]:>9.1%}"
        )
    old_top = sorted(wiki, key=lambda i: wiki[i], reverse=True)[:5]
    print("   wikidata top 5:", ", ".join(f"{names[i]} {wiki[i]:.0%}" for i in old_top))
    if t.unmatched:
        print(
            "   unmatched:",
            ", ".join(f"{k} ×{n}" for k, n in t.unmatched.most_common(8)),
        )


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawTextHelpFormatter
    )
    p.add_argument("--date", type=date.fromisoformat, required=True)
    p.add_argument("--position", type=int, choices=range(1, 8))
    return p.parse_args()


if __name__ == "__main__":
    args = parse_args()
    asyncio.run(main(args.date, args.position))
