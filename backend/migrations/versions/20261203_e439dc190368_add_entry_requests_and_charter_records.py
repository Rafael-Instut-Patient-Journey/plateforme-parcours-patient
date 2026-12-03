"""add entry requests and patient charter records

Revision ID: e439dc190368
Revises: b641780b8d31
Create Date: 2026-12-03 10:00:00.000000
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op


revision: str = "e439dc190368"
down_revision: str | None = "b641780b8d31"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

OPEN_ENTRY = "status IN ('received', 'awaiting_commission', 'hdj_planned')"


def upgrade() -> None:
    op.create_table(
        "entry_requests",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("patient_id", sa.Uuid(), nullable=False),
        sa.Column(
            "route",
            sa.Enum(
                "institute_oncologist",
                "partner_physician",
                "partner_institute",
                "website",
                name="entryroute",
                native_enum=False,
                length=32,
            ),
            nullable=False,
        ),
        sa.Column("referring_doctor", sa.String(length=200), nullable=True),
        sa.Column("received_on", sa.Date(), nullable=False),
        sa.Column("note", sa.String(length=500), nullable=True),
        sa.Column(
            "status",
            sa.Enum(
                "received",
                "awaiting_commission",
                "hdj_planned",
                "pathway_started",
                "declined",
                "withdrawn",
                name="entrystatus",
                native_enum=False,
                length=32,
            ),
            nullable=False,
        ),
        sa.Column("hdj_date", sa.Date(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_by", sa.Uuid(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_by", sa.Uuid(), nullable=False),
        sa.CheckConstraint(
            "status IN ('received', 'awaiting_commission', 'hdj_planned', "
            "'pathway_started', 'declined', 'withdrawn')",
            name="ck_entry_requests_status_valid",
        ),
        sa.CheckConstraint(
            "route IN ('institute_oncologist', 'partner_physician', 'partner_institute', "
            "'website')",
            name="ck_entry_requests_route_valid",
        ),
        sa.CheckConstraint(
            "status <> 'awaiting_commission' OR route = 'website'",
            name="ck_entry_requests_commission_only_for_website",
        ),
        sa.CheckConstraint(
            "status NOT IN ('hdj_planned', 'pathway_started') OR hdj_date IS NOT NULL",
            name="ck_entry_requests_hdj_has_date",
        ),
        sa.ForeignKeyConstraint(["patient_id"], ["patients.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_entry_requests_patient_id"), "entry_requests", ["patient_id"], unique=False
    )
    op.create_index(
        "uq_entry_requests_one_open_per_patient",
        "entry_requests",
        ["patient_id"],
        unique=True,
        postgresql_where=sa.text(OPEN_ENTRY),
        sqlite_where=sa.text(OPEN_ENTRY),
    )
    op.create_table(
        "charter_records",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("patient_id", sa.Uuid(), nullable=False),
        sa.Column("signed_on", sa.Date(), nullable=False),
        sa.Column("consents_to_research", sa.Boolean(), nullable=False),
        sa.Column("consents_to_report_sharing", sa.Boolean(), nullable=False),
        sa.Column("consents_to_software", sa.Boolean(), nullable=False),
        sa.Column("recorded_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("recorded_by", sa.Uuid(), nullable=False),
        sa.ForeignKeyConstraint(["patient_id"], ["patients.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_charter_records_patient_id"), "charter_records", ["patient_id"], unique=False
    )
    if op.get_bind().dialect.name == "postgresql":
        op.execute("ALTER TABLE entry_requests ENABLE ROW LEVEL SECURITY")
        op.execute("ALTER TABLE charter_records ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_index(op.f("ix_charter_records_patient_id"), table_name="charter_records")
    op.drop_table("charter_records")
    op.drop_index("uq_entry_requests_one_open_per_patient", table_name="entry_requests")
    op.drop_index(op.f("ix_entry_requests_patient_id"), table_name="entry_requests")
    op.drop_table("entry_requests")
