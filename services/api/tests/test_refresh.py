"""Repairing the answers of an existing day (app/refresh.py).

The database test is skipped unless API_TEST_DATABASE_URL points at a throwaway database.
"""

import os

import pytest
from sqlalchemy import select, text

from app.bank.build import BuiltAnswer
from app.db import make_engine
from app.models import Answer, AnswerAlias, Base, Day, Prompt
from app.refresh import apply, merge

URL = os.environ.get("API_TEST_DATABASE_URL")


def built(name: str, qid: str, prior: float, *aliases: str) -> BuiltAnswer:
    return BuiltAnswer(
        canonical=name,
        qid=qid,
        sitelinks=1,
        prior_p=prior,
        aliases={name.lower(), *aliases},
    )


def test_merge_pairs_by_qid_then_name():
    pierre = built("Pierre Curie", "Q1", 0.4)
    irene = built("Irène", "Q2", 0.1)
    marie = built("Marie Curie", "Q3", 0.5)
    found, new = merge(
        [marie, pierre, irene], [(10, "Pierre", "Q1"), (11, "Irène", None)]
    )
    assert found == {10: pierre, 11: irene}
    assert new == [marie]


@pytest.mark.skipif(not URL, reason="API_TEST_DATABASE_URL is not set")
@pytest.mark.asyncio
async def test_apply_adds_answers_and_keeps_ids():
    from sqlalchemy.ext.asyncio import async_sessionmaker

    assert URL
    engine = make_engine(URL)
    async with engine.begin() as conn:
        await conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    async with async_sessionmaker(engine, expire_on_commit=False)() as db:
        day = Day(date=__import__("datetime").date(2026, 12, 14), number=1)
        db.add(day)
        await db.flush()
        prompt = Prompt(day_id=day.id, position=1, text="t", category="c")
        db.add(prompt)
        await db.flush()
        kept = Answer(prompt_id=prompt.id, canonical="Pierre", wikidata_qid="Q1")
        gone = Answer(prompt_id=prompt.id, canonical="Old", wikidata_qid="Q9")
        db.add_all([kept, gone])
        await db.flush()
        db.add_all(
            [
                AnswerAlias(answer_id=kept.id, alias="pierre"),
                AnswerAlias(answer_id=gone.id, alias="old"),
                AnswerAlias(answer_id=gone.id, alias="curie"),
            ]
        )
        await db.flush()

        found = {kept.id: built("Pierre", "Q1", 0.25)}
        new = [built("Marie", "Q3", 0.75, "curie")]
        await apply(db, prompt.id, found, new, [gone.id])
        await db.commit()

        priors = dict(
            (await db.execute(select(Answer.canonical, Answer.prior_p))).all()
        )
        assert sum(priors.values()) == pytest.approx(1)
        assert priors["Marie"] > priors["Pierre"] == priors["Old"]
        aliases = set(
            (
                await db.execute(
                    select(AnswerAlias.alias, Answer.canonical).join(
                        Answer, Answer.id == AnswerAlias.answer_id
                    )
                )
            ).all()
        )
        assert aliases == {
            ("pierre", "Pierre"),
            ("old", "Old"),
            ("marie", "Marie"),
            ("curie", "Marie"),
        }
        assert await db.scalar(
            select(Answer.id).where(Answer.canonical == "Pierre")
        ) == (kept.id)
    await engine.dispose()
