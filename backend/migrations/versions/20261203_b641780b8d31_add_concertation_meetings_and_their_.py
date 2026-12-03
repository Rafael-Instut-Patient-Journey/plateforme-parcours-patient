"""add concertation meetings and their agenda items

Revision ID: b641780b8d31
Revises: 639ab588a3f0
Create Date: 2026-12-03 17:24:39.340813
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op


revision: str = 'b641780b8d31'
down_revision: str | None = "639ab588a3f0"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table('concertation_meetings',
    sa.Column('id', sa.Uuid(), nullable=False),
    sa.Column('kind', sa.Enum('coordination', 'rct', name='meetingkind', native_enum=False, length=16), nullable=False),
    sa.Column('meeting_on', sa.Date(), nullable=False),
    sa.Column('status', sa.Enum('planned', 'held', name='meetingstatus', native_enum=False, length=8), nullable=False),
    sa.Column('created_by', sa.Uuid(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('held_at', sa.DateTime(timezone=True), nullable=True),
    sa.Column('held_by', sa.Uuid(), nullable=True),
    sa.CheckConstraint("(status = 'held') = (held_at IS NOT NULL)", name='ck_concertation_meetings_held_at'),
    sa.CheckConstraint("kind IN ('coordination', 'rct')", name='ck_concertation_meetings_kind'),
    sa.CheckConstraint("status IN ('planned', 'held')", name='ck_concertation_meetings_status'),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('kind', 'meeting_on', name='uq_concertation_meetings_kind_day')
    )
    op.create_table('concertation_items',
    sa.Column('id', sa.Uuid(), nullable=False),
    sa.Column('meeting_id', sa.Uuid(), nullable=False),
    sa.Column('patient_id', sa.Uuid(), nullable=False),
    sa.Column('reason', sa.String(length=500), nullable=False),
    sa.Column('proposed_by', sa.Uuid(), nullable=False),
    sa.Column('proposed_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('outcome', sa.Text(), nullable=True),
    sa.Column('outcome_by', sa.Uuid(), nullable=True),
    sa.Column('outcome_at', sa.DateTime(timezone=True), nullable=True),
    sa.Column('task_id', sa.Uuid(), nullable=True),
    sa.CheckConstraint('(outcome IS NULL) = (outcome_at IS NULL)', name='ck_concertation_items_outcome_at'),
    sa.ForeignKeyConstraint(['meeting_id'], ['concertation_meetings.id'], ),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('meeting_id', 'patient_id', name='uq_concertation_items_patient')
    )
    op.create_index(op.f('ix_concertation_items_patient_id'), 'concertation_items', ['patient_id'], unique=False)
    if op.get_bind().dialect.name == "postgresql":
        op.execute("ALTER TABLE concertation_meetings ENABLE ROW LEVEL SECURITY")
        op.execute("ALTER TABLE concertation_items ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_index(op.f('ix_concertation_items_patient_id'), table_name='concertation_items')
    op.drop_table('concertation_items')
    op.drop_table('concertation_meetings')
