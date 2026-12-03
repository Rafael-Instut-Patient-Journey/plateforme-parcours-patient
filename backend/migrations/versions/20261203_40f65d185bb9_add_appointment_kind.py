"""add appointment kind

Some follow-ups are done by phone, others on site. Every appointment now says which; existing
ones are on site. A phone session is started without a check-in at the desk, so the rule that
a call-in follows an arrival no longer applies to it.

Revision ID: 40f65d185bb9
Revises: b41d87e5fee4
Create Date: 2026-12-03 17:21:28.421121
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "40f65d185bb9"
down_revision: str | None = "b41d87e5fee4"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

KINDS = ("on_site", "phone")
CALLED_IN = "ck_appointments_called_in_after_arrival"


def upgrade() -> None:
    # Written by hand: autogenerate doesn't detect check constraints. Same names as in models.py.
    with op.batch_alter_table("appointments") as batch:
        batch.add_column(
            sa.Column(
                "kind",
                sa.Enum(*KINDS, name="appointmentkind", native_enum=False, length=16),
                nullable=False,
                server_default="on_site",
            )
        )
        batch.create_check_constraint("ck_appointments_kind_valid", f"kind IN {KINDS}")
        batch.drop_constraint(CALLED_IN, type_="check")
        batch.create_check_constraint(
            CALLED_IN, "called_in_at IS NULL OR arrived_at IS NOT NULL OR kind = 'phone'"
        )


def downgrade() -> None:
    # The previous rule needs an arrival before a call-in: phone sessions in progress go back
    # to scheduled, and every appointment is on site again.
    appointments = sa.table(
        "appointments",
        sa.column("kind", sa.String),
        sa.column("status", sa.String),
        sa.column("called_in_at", sa.DateTime),
        sa.column("arrived_at", sa.DateTime),
    )
    no_arrival = appointments.c.arrived_at.is_(None)
    op.execute(
        appointments.update()
        .where(appointments.c.status == "in_session", no_arrival)
        .values(status="scheduled")
    )
    op.execute(
        appointments.update()
        .where(appointments.c.called_in_at.is_not(None), no_arrival)
        .values(called_in_at=None)
    )
    with op.batch_alter_table("appointments") as batch:
        batch.drop_constraint(CALLED_IN, type_="check")
        batch.create_check_constraint(CALLED_IN, "called_in_at IS NULL OR arrived_at IS NOT NULL")
        batch.drop_constraint("ck_appointments_kind_valid", type_="check")
        batch.drop_column("kind")
