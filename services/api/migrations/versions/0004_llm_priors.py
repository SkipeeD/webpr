"""Keep the Wikidata prior apart from the blended one, for Gemini priors (ADR 0003).

Revision ID: 0004
Revises: 0003
Create Date: 2026-12-14

answers.wiki_p is the prior from Wikidata alone; answers.prior_p becomes the blend of it with
simulated players. Rerunning the priors starts again from wiki_p, so it never blends twice.
NULL wiki_p marks answers built before this migration, whose prior_p is still sitelinks² alone.
prompts.priors_sampled is how many simulated answers went into the blend (0: none yet).
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0004"
down_revision: str | None = "0003"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("answers", sa.Column("wiki_p", sa.Double(), nullable=True))
    op.create_check_constraint(
        op.f("ck_answers_wiki_p"),
        "answers",
        "wiki_p IS NULL OR (wiki_p >= 0 AND wiki_p <= 1)",
    )
    op.add_column(
        "prompts",
        sa.Column("priors_sampled", sa.Integer(), server_default="0", nullable=False),
    )


def downgrade() -> None:
    op.drop_column("prompts", "priors_sampled")
    op.drop_constraint(op.f("ck_answers_wiki_p"), "answers", type_="check")
    op.drop_column("answers", "wiki_p")
