"""attach quality of life answers to a pathway milestone (intake, review, final)

Earlier answers were monthly and keep no milestone, so the column is nullable.

Revision ID: 4067e217befa
Revises: 40f65d185bb9
Create Date: 2026-12-03 17:21:42.291946
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op


revision: str = '4067e217befa'
down_revision: str | None = "40f65d185bb9"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table('questionnaire_responses') as batch_op:
        batch_op.add_column(sa.Column('milestone', sa.String(length=8), nullable=True))
        batch_op.create_check_constraint(
            'ck_questionnaire_responses_milestone',
            "milestone IS NULL OR milestone IN ('intake', 'review', 'final')",
        )


def downgrade() -> None:
    with op.batch_alter_table('questionnaire_responses') as batch_op:
        batch_op.drop_constraint('ck_questionnaire_responses_milestone', type_='check')
        batch_op.drop_column('milestone')
