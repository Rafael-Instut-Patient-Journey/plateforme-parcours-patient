"""Response shapes for the dashboard.

Every count and average about patients is None when it covers too few of them to stay anonymous.
"""

from datetime import date, datetime

from pydantic import BaseModel


class Attendance(BaseModel):
    since: date
    done: int | None
    no_show: int | None
    no_show_rate: float | None


class MonthlyScore(BaseModel):
    period: str
    respondents: int | None
    average: float | None


class QuestionAverage(BaseModel):
    question: str
    average: float | None


class Satisfaction(BaseModel):
    respondents: int | None
    average: float | None
    by_question: list[QuestionAverage]


class DimensionChange(BaseModel):
    dimension: str
    average_change: float | None


class SelfAssessment(BaseModel):
    """Final review minus intake, on the 0–4 self-assessment, over finished pathways."""

    pathways: int | None
    by_dimension: list[DimensionChange]


class SessionSatisfaction(BaseModel):
    """Patients' ratings right after their sessions, 0–100. Drop-out follows low satisfaction."""

    patients: int | None
    ratings: int | None
    average: float | None


class PathwayCounts(BaseModel):
    """Every pathway recorded since `since` (the first one opened)."""

    open: int
    closed: int
    # Patients behind the closed pathways, and the share of those closed with a final review.
    closed_patients: int | None
    closed_with_final_rate: float | None


class MilestoneDelay(BaseModel):
    """Median days between two milestones, over pathways that recorded both."""

    patients: int | None
    median_days: float | None


class PathwayQualityOfLife(BaseModel):
    """The self-assessment averaged over its five dimensions (0–4), at intake and at the latest
    milestone after it (final review, else review), over pathways that have both."""

    patients: int | None
    intake_average: float | None
    latest_average: float | None
    improved_rate: float | None


class MonthlyAttendance(BaseModel):
    period: str
    patients: int | None
    appointments: int | None
    no_show_rate: float | None


class DisciplineAttendance(BaseModel):
    """Only disciplines whose appointments involve enough patients are listed."""

    discipline: str | None
    patients: int
    appointments: int
    no_show_rate: float


class PathwayIndicators(BaseModel):
    since: date | None
    pathways: PathwayCounts
    intake_to_review: MilestoneDelay
    review_to_final: MilestoneDelay
    quality_of_life: PathwayQualityOfLife
    # Done and missed appointments from the first day of the oldest month shown.
    attendance_since: date
    attendance_by_month: list[MonthlyAttendance]
    attendance_by_discipline: list[DisciplineAttendance]
    hidden_disciplines: int


class Dashboard(BaseModel):
    generated_at: datetime
    min_group_size: int
    active_pathways: int
    attendance: Attendance
    quality_of_life: list[MonthlyScore]
    satisfaction: Satisfaction
    self_assessment: SelfAssessment
    session_satisfaction: SessionSatisfaction
    pathway_indicators: PathwayIndicators
