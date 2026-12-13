"""Initial schema for the single-player daily survey.

Revision ID: 0001
Revises:
Create Date: 2026-12-10

Tables: users, days, prompts, answers, answer_aliases, runs, submissions, answer_counts, streaks.
See app/models.py and ADR 0002.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from pgvector.sqlalchemy import Vector

revision: str = "0001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TIMESTAMPTZ = sa.DateTime(timezone=True)


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")

    op.create_table(
        "users",
        sa.Column(
            "id", sa.UUID(), server_default=sa.text("gen_random_uuid()"), nullable=False
        ),
        sa.Column("kind", sa.Text(), server_default="guest", nullable=False),
        sa.Column("display_name", sa.Text(), nullable=True),
        sa.Column(
            "created_at", TIMESTAMPTZ, server_default=sa.func.now(), nullable=False
        ),
        sa.CheckConstraint("kind IN ('guest', 'account')", name=op.f("ck_users_kind")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_users")),
    )

    op.create_table(
        "days",
        sa.Column("id", sa.Integer(), sa.Identity(), nullable=False),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("number", sa.Integer(), nullable=False),
        sa.Column("status", sa.Text(), server_default="draft", nullable=False),
        sa.Column(
            "created_at", TIMESTAMPTZ, server_default=sa.func.now(), nullable=False
        ),
        sa.CheckConstraint(
            "status IN ('draft', 'building', 'scheduled', 'live', 'settled')",
            name=op.f("ck_days_status"),
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_days")),
        sa.UniqueConstraint("date", name=op.f("uq_days_date")),
        sa.UniqueConstraint("number", name=op.f("uq_days_number")),
    )

    op.create_table(
        "prompts",
        sa.Column("id", sa.Integer(), sa.Identity(), nullable=False),
        sa.Column("day_id", sa.Integer(), nullable=False),
        sa.Column("position", sa.SmallInteger(), nullable=False),
        sa.Column("text", sa.Text(), nullable=False),
        sa.Column("category", sa.Text(), nullable=False),
        sa.Column("template_id", sa.Text(), nullable=True),
        sa.Column("source", sa.Text(), server_default="template", nullable=False),
        sa.Column("status", sa.Text(), server_default="draft", nullable=False),
        sa.CheckConstraint(
            "position BETWEEN 1 AND 7", name=op.f("ck_prompts_position")
        ),
        sa.CheckConstraint(
            "source IN ('template', 'llm', 'editor')", name=op.f("ck_prompts_source")
        ),
        sa.CheckConstraint(
            "status IN ('draft', 'approved', 'rejected')",
            name=op.f("ck_prompts_status"),
        ),
        sa.ForeignKeyConstraint(
            ["day_id"],
            ["days.id"],
            name=op.f("fk_prompts_day_id_days"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_prompts")),
        sa.UniqueConstraint(
            "day_id", "position", name=op.f("uq_prompts_day_id_position")
        ),
    )
    op.create_index(op.f("ix_prompts_template_id"), "prompts", ["template_id"])

    op.create_table(
        "answers",
        sa.Column("id", sa.BigInteger(), sa.Identity(), nullable=False),
        sa.Column("prompt_id", sa.Integer(), nullable=False),
        sa.Column("canonical", sa.Text(), nullable=False),
        sa.Column("prior_p", sa.Double(), server_default="0", nullable=False),
        sa.Column("wikidata_qid", sa.Text(), nullable=True),
        sa.Column("embedding", Vector(384), nullable=True),
        sa.CheckConstraint(
            "prior_p >= 0 AND prior_p <= 1", name=op.f("ck_answers_prior_p")
        ),
        sa.ForeignKeyConstraint(
            ["prompt_id"],
            ["prompts.id"],
            name=op.f("fk_answers_prompt_id_prompts"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_answers")),
        sa.UniqueConstraint(
            "prompt_id", "canonical", name=op.f("uq_answers_prompt_id_canonical")
        ),
    )

    op.create_table(
        "answer_aliases",
        sa.Column("answer_id", sa.BigInteger(), nullable=False),
        sa.Column("alias", sa.Text(), nullable=False),
        sa.Column("language", sa.Text(), server_default="en", nullable=False),
        sa.ForeignKeyConstraint(
            ["answer_id"],
            ["answers.id"],
            name=op.f("fk_answer_aliases_answer_id_answers"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("answer_id", "alias", name=op.f("pk_answer_aliases")),
    )
    op.create_index(op.f("ix_answer_aliases_alias"), "answer_aliases", ["alias"])

    op.create_table(
        "runs",
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("day_id", sa.Integer(), nullable=False),
        sa.Column(
            "current_position", sa.SmallInteger(), server_default="0", nullable=False
        ),
        sa.Column("deadline_at", TIMESTAMPTZ, nullable=True),
        sa.Column(
            "started_at", TIMESTAMPTZ, server_default=sa.func.now(), nullable=False
        ),
        sa.Column("finished_at", TIMESTAMPTZ, nullable=True),
        sa.CheckConstraint(
            "current_position BETWEEN 0 AND 7", name=op.f("ck_runs_current_position")
        ),
        sa.ForeignKeyConstraint(
            ["day_id"],
            ["days.id"],
            name=op.f("fk_runs_day_id_days"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_runs_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("user_id", "day_id", name=op.f("pk_runs")),
    )

    op.create_table(
        "submissions",
        sa.Column("id", sa.BigInteger(), sa.Identity(), nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("prompt_id", sa.Integer(), nullable=False),
        sa.Column("raw_text", sa.Text(), nullable=False),
        sa.Column("answer_id", sa.BigInteger(), nullable=True),
        sa.Column("status", sa.Text(), nullable=False),
        sa.Column("tier", sa.Text(), nullable=True),
        sa.Column("points", sa.SmallInteger(), server_default="0", nullable=False),
        sa.Column("p_at_submit", sa.Double(), nullable=True),
        sa.Column("ms_taken", sa.Integer(), nullable=True),
        sa.Column(
            "created_at", TIMESTAMPTZ, server_default=sa.func.now(), nullable=False
        ),
        sa.CheckConstraint(
            "status IN ('accepted', 'miss', 'pending')",
            name=op.f("ck_submissions_status"),
        ),
        sa.CheckConstraint(
            "tier IS NULL OR tier IN "
            "('orbit', 'solar', 'interstellar', 'nebula', 'galaxy', 'redshift')",
            name=op.f("ck_submissions_tier"),
        ),
        sa.CheckConstraint(
            "points >= 0 AND points <= 100", name=op.f("ck_submissions_points")
        ),
        sa.ForeignKeyConstraint(
            ["answer_id"],
            ["answers.id"],
            name=op.f("fk_submissions_answer_id_answers"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["prompt_id"],
            ["prompts.id"],
            name=op.f("fk_submissions_prompt_id_prompts"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_submissions_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_submissions")),
        sa.UniqueConstraint(
            "user_id", "prompt_id", name=op.f("uq_submissions_user_id_prompt_id")
        ),
    )
    op.create_index(op.f("ix_submissions_prompt_id"), "submissions", ["prompt_id"])

    op.create_table(
        "answer_counts",
        sa.Column("prompt_id", sa.Integer(), nullable=False),
        sa.Column("answer_id", sa.BigInteger(), nullable=False),
        sa.Column("count", sa.Integer(), server_default="0", nullable=False),
        sa.CheckConstraint("count >= 0", name=op.f("ck_answer_counts_count")),
        sa.ForeignKeyConstraint(
            ["answer_id"],
            ["answers.id"],
            name=op.f("fk_answer_counts_answer_id_answers"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["prompt_id"],
            ["prompts.id"],
            name=op.f("fk_answer_counts_prompt_id_prompts"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint(
            "prompt_id", "answer_id", name=op.f("pk_answer_counts")
        ),
    )

    op.create_table(
        "streaks",
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("current", sa.Integer(), server_default="0", nullable=False),
        sa.Column("best", sa.Integer(), server_default="0", nullable=False),
        sa.Column(
            "cloudy_nights", sa.SmallInteger(), server_default="0", nullable=False
        ),
        sa.Column("last_day_id", sa.Integer(), nullable=True),
        sa.CheckConstraint(
            "cloudy_nights BETWEEN 0 AND 2", name=op.f("ck_streaks_cloudy_nights")
        ),
        sa.ForeignKeyConstraint(
            ["last_day_id"],
            ["days.id"],
            name=op.f("fk_streaks_last_day_id_days"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_streaks_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("user_id", name=op.f("pk_streaks")),
    )


def downgrade() -> None:
    for table in (
        "streaks",
        "answer_counts",
        "submissions",
        "runs",
        "answer_aliases",
        "answers",
        "prompts",
        "days",
        "users",
    ):
        op.drop_table(table)
    # The vector extension is left installed: other database objects may use it.
