"""Tables for the single-player daily survey (data model in 1-engineering.md, changes in ADR 0002).

Rooms, moderation, friendships, survey responses and the LLM cache come in later migrations.
Status-like columns are text with CHECK constraints, not Postgres enums, so adding a value is a
one-line migration.
"""

import uuid
from datetime import date, datetime

from pgvector.sqlalchemy import Vector
from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    Date,
    DateTime,
    Double,
    ForeignKey,
    Identity,
    Index,
    Integer,
    LargeBinary,
    MetaData,
    SmallInteger,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

# Multilingual MiniLM (paraphrase-multilingual-MiniLM-L12-v2) gives 384-dimensional vectors.
EMBEDDING_DIM = 384

TIERS = ("orbit", "solar", "interstellar", "nebula", "galaxy", "redshift")


def _in(column: str, values: tuple[str, ...]) -> str:
    return f"{column} IN ({', '.join(repr(v) for v in values)})"


class Base(DeclarativeBase):
    # Predictable constraint names, so later migrations can refer to them.
    metadata = MetaData(
        naming_convention={
            "ix": "ix_%(column_0_label)s",
            "uq": "uq_%(table_name)s_%(column_0_name)s",
            "ck": "ck_%(table_name)s_%(constraint_name)s",
            "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
            "pk": "pk_%(table_name)s",
        }
    )


class User(Base):
    __tablename__ = "users"
    __table_args__ = (CheckConstraint(_in("kind", ("guest", "account")), name="kind"),)

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()")
    )
    kind: Mapped[str] = mapped_column(Text, server_default="guest")
    # The star's name. NULL until the player names it (right after a first Google sign-in).
    display_name: Mapped[str | None] = mapped_column(Text)
    # From Google, for accounts only. Not unique: two Google accounts may share an address over
    # time. `google_sub` is Google's permanent ID for the account, and the one we look up by.
    email: Mapped[str | None] = mapped_column(Text)
    google_sub: Mapped[str | None] = mapped_column(Text, unique=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class Day(Base):
    __tablename__ = "days"
    __table_args__ = (
        CheckConstraint(
            _in("status", ("draft", "building", "scheduled", "live", "settled")),
            name="status",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, Identity(), primary_key=True)
    date: Mapped[date] = mapped_column(Date, unique=True)
    number: Mapped[int] = mapped_column(Integer, unique=True)
    status: Mapped[str] = mapped_column(Text, server_default="draft")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class Prompt(Base):
    __tablename__ = "prompts"
    __table_args__ = (
        UniqueConstraint("day_id", "position", name="uq_prompts_day_id_position"),
        CheckConstraint("position BETWEEN 1 AND 7", name="position"),
        CheckConstraint(_in("source", ("template", "llm", "editor")), name="source"),
        CheckConstraint(
            _in("status", ("draft", "approved", "rejected")), name="status"
        ),
    )

    id: Mapped[int] = mapped_column(Integer, Identity(), primary_key=True)
    day_id: Mapped[int] = mapped_column(ForeignKey("days.id", ondelete="CASCADE"))
    position: Mapped[int] = mapped_column(SmallInteger)
    text: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(Text)
    # Which template in the prompt bank produced it, for the repeat cooldown.
    template_id: Mapped[str | None] = mapped_column(Text, index=True)
    # Simulated answers blended into its answers' priors; 0 until the priors step has run.
    priors_sampled: Mapped[int] = mapped_column(Integer, server_default="0")
    source: Mapped[str] = mapped_column(Text, server_default="template")
    status: Mapped[str] = mapped_column(Text, server_default="draft")


class Answer(Base):
    """One valid answer to one prompt, with its rarity prior."""

    __tablename__ = "answers"
    __table_args__ = (
        UniqueConstraint(
            "prompt_id", "canonical", name="uq_answers_prompt_id_canonical"
        ),
        CheckConstraint("prior_p >= 0 AND prior_p <= 1", name="prior_p"),
        CheckConstraint(
            "wiki_p IS NULL OR (wiki_p >= 0 AND wiki_p <= 1)", name="wiki_p"
        ),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    prompt_id: Mapped[int] = mapped_column(ForeignKey("prompts.id", ondelete="CASCADE"))
    canonical: Mapped[str] = mapped_column(Text)
    # What scoring uses: the Wikidata prior blended with simulated players (app/priors.py).
    prior_p: Mapped[float] = mapped_column(Double, server_default="0")
    # The Wikidata prior alone, kept so the blend can be redone. NULL on answers built before
    # migration 0004, where prior_p is still that prior.
    wiki_p: Mapped[float | None] = mapped_column(Double)
    wikidata_qid: Mapped[str | None] = mapped_column(Text)
    embedding: Mapped[list[float] | None] = mapped_column(Vector(EMBEDDING_DIM))


class AnswerAlias(Base):
    __tablename__ = "answer_aliases"

    answer_id: Mapped[int] = mapped_column(
        ForeignKey("answers.id", ondelete="CASCADE"), primary_key=True
    )
    # Normalised form (casefold, no accents or punctuation), the lookup key for matching.
    alias: Mapped[str] = mapped_column(Text, primary_key=True, index=True)
    language: Mapped[str] = mapped_column(Text, server_default="en")


class Run(Base):
    """A player's progress through one day. Replaces the planned Redis `run:{user}:{date}` hash."""

    __tablename__ = "runs"
    __table_args__ = (
        CheckConstraint("current_position BETWEEN 0 AND 7", name="current_position"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    day_id: Mapped[int] = mapped_column(
        ForeignKey("days.id", ondelete="CASCADE"), primary_key=True
    )
    # 0 before the first target is revealed; 1–7 is the target currently open or last answered.
    current_position: Mapped[int] = mapped_column(SmallInteger, server_default="0")
    # Server-clock deadline of the open target. NULL when no target is open.
    deadline_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Submission(Base):
    __tablename__ = "submissions"
    __table_args__ = (
        # One scored answer per target: the anti-cheat rule in 2-scoring.md.
        UniqueConstraint(
            "user_id", "prompt_id", name="uq_submissions_user_id_prompt_id"
        ),
        CheckConstraint(_in("status", ("accepted", "miss", "pending")), name="status"),
        CheckConstraint(f"tier IS NULL OR {_in('tier', TIERS)}", name="tier"),
        CheckConstraint("points >= 0 AND points <= 100", name="points"),
        Index("ix_submissions_prompt_id", "prompt_id"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE")
    )
    prompt_id: Mapped[int] = mapped_column(ForeignKey("prompts.id", ondelete="CASCADE"))
    raw_text: Mapped[str] = mapped_column(Text)
    answer_id: Mapped[int | None] = mapped_column(
        ForeignKey("answers.id", ondelete="SET NULL")
    )
    status: Mapped[str] = mapped_column(Text)
    tier: Mapped[str | None] = mapped_column(Text)
    points: Mapped[int] = mapped_column(SmallInteger, server_default="0")
    p_at_submit: Mapped[float | None] = mapped_column(Double)
    ms_taken: Mapped[int | None] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class AnswerCount(Base):
    """Live count of accepted submissions per answer. Replaces the planned Redis counters.

    The total N for a prompt is SUM(count) over its rows. Because these rows are written all day,
    they also serve as the final distribution at settlement (no separate answer_counts_daily).
    """

    __tablename__ = "answer_counts"
    __table_args__ = (CheckConstraint("count >= 0", name="count"),)

    prompt_id: Mapped[int] = mapped_column(
        ForeignKey("prompts.id", ondelete="CASCADE"), primary_key=True
    )
    answer_id: Mapped[int] = mapped_column(
        ForeignKey("answers.id", ondelete="CASCADE"), primary_key=True
    )
    count: Mapped[int] = mapped_column(Integer, server_default="0")


class Streak(Base):
    __tablename__ = "streaks"
    __table_args__ = (
        CheckConstraint("cloudy_nights BETWEEN 0 AND 2", name="cloudy_nights"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    current: Mapped[int] = mapped_column(Integer, server_default="0")
    best: Mapped[int] = mapped_column(Integer, server_default="0")
    cloudy_nights: Mapped[int] = mapped_column(SmallInteger, server_default="0")
    last_day_id: Mapped[int | None] = mapped_column(
        ForeignKey("days.id", ondelete="SET NULL")
    )


class Keepsake(Base):
    """A keepsake (achievement) a player has kept. One row per player and keepsake.

    Keepsakes not kept yet have no row. Their progress ("your best: 6 of 7") is computed from
    submissions, runs and streaks when read, never stored. The catalogue itself (names, how to
    keep each one) is code, so `keepsake_id` is a stable slug like "nights-in-a-row", not a key
    into another table, and adding a keepsake needs no migration.
    """

    __tablename__ = "keepsakes"
    __table_args__ = (CheckConstraint("step >= 0", name="step"),)

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    keepsake_id: Mapped[str] = mapped_column(Text, primary_key=True)
    # For a keepsake that grows (spyglass → refractor → dome): the last step reached, from 0.
    step: Mapped[int] = mapped_column(SmallInteger, server_default="0")
    # When the current step was reached.
    kept_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    # The daily survey it was kept on, for "Kept · Survey No. 118". NULL when kept in multiplayer.
    day_id: Mapped[int | None] = mapped_column(
        ForeignKey("days.id", ondelete="SET NULL")
    )
    # When the player first saw it on the shelf. NULL means it still wears the "new" tag.
    seen_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Session(Base):
    """A signed-in browser. The cookie holds a random token; only its SHA-256 is stored here, so
    a leaked table can't be used to sign in. Replaces the sessions planned for Redis (ADR 0002).
    """

    __tablename__ = "sessions"

    token_hash: Mapped[bytes] = mapped_column(LargeBinary, primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
