"""add call attempts and follow-up reviews: reception's call log and lost-to-follow-up decisions

Revision ID: 639ab588a3f0
Revises: 4067e217befa
Create Date: 2026-12-03 10:00:00.000000
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op


revision: str = "639ab588a3f0"
down_revision: str | None = "4067e217befa"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "call_attempts",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("patient_id", sa.Uuid(), nullable=False),
        sa.Column("called_by", sa.Uuid(), nullable=False),
        sa.Column("called_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "outcome",
            sa.Enum(
                "rebooked",
                "message_left",
                "no_answer",
                "wrong_number",
                "email_sent",
                "declined",
                name="calloutcome",
                native_enum=False,
                length=16,
            ),
            nullable=False,
        ),
        sa.Column("note", sa.String(length=200), nullable=True),
        sa.CheckConstraint(
            "outcome IN ('rebooked', 'message_left', 'no_answer', 'wrong_number', 'email_sent', 'declined')",
            name="ck_call_attempts_outcome_valid",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_call_attempts_patient_called_at",
        "call_attempts",
        ["patient_id", "called_at"],
        unique=False,
    )
    op.create_table(
        "follow_up_reviews",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("patient_id", sa.Uuid(), nullable=False),
        sa.Column(
            "decision",
            sa.Enum(
                "confirmed_lost", "resumed", name="followupdecision", native_enum=False, length=16
            ),
            nullable=False,
        ),
        sa.Column("decided_by", sa.Uuid(), nullable=False),
        sa.Column("decided_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "decision IN ('confirmed_lost', 'resumed')", name="ck_follow_up_reviews_decision_valid"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_follow_up_reviews_patient_decided_at",
        "follow_up_reviews",
        ["patient_id", "decided_at"],
        unique=False,
    )
    if op.get_bind().dialect.name == "postgresql":
        op.execute("ALTER TABLE call_attempts ENABLE ROW LEVEL SECURITY")
        op.execute("ALTER TABLE follow_up_reviews ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_index("ix_follow_up_reviews_patient_decided_at", table_name="follow_up_reviews")
    op.drop_table("follow_up_reviews")
    op.drop_index("ix_call_attempts_patient_called_at", table_name="call_attempts")
    op.drop_table("call_attempts")
