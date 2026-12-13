"""Keepsakes (achievements) a player has kept.

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-10

See the Keepsake model in app/models.py.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TIMESTAMPTZ = sa.DateTime(timezone=True)


def upgrade() -> None:
    op.create_table(
        "keepsakes",
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("keepsake_id", sa.Text(), nullable=False),
        sa.Column("step", sa.SmallInteger(), server_default="0", nullable=False),
        sa.Column("kept_at", TIMESTAMPTZ, server_default=sa.func.now(), nullable=False),
        sa.Column("day_id", sa.Integer(), nullable=True),
        sa.Column("seen_at", TIMESTAMPTZ, nullable=True),
        sa.CheckConstraint("step >= 0", name=op.f("ck_keepsakes_step")),
        sa.ForeignKeyConstraint(
            ["day_id"],
            ["days.id"],
            name=op.f("fk_keepsakes_day_id_days"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_keepsakes_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("user_id", "keepsake_id", name=op.f("pk_keepsakes")),
    )


def downgrade() -> None:
    op.drop_table("keepsakes")
