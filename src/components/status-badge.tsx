import type {
  AppointmentStatus,
  AssignmentStatus,
  Institute,
  QuestionnaireStatus,
} from "@/generated/prisma/enums";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { APPOINTMENT_STATUS_LABELS, INSTITUTE_SHORT } from "@/lib/labels";
import {
  ASSIGNMENT_STATUS_LABELS,
  QUESTIONNAIRE_STATUS_LABELS,
} from "@/modules/questionnaires/labels";

const STATUS_STYLES: Record<AppointmentStatus, string> = {
  SCHEDULED: "bg-muted text-muted-foreground",
  ARRIVED: "bg-warning-soft text-warning",
  IN_CONSULTATION: "bg-info-soft text-info",
  DONE: "bg-success-soft text-success",
  NO_SHOW: "bg-destructive/10 text-destructive",
  CANCELLED: "bg-muted text-muted-foreground line-through",
};

export function AppointmentStatusBadge({ status }: { status: AppointmentStatus }) {
  return (
    <Badge variant="secondary" className={cn("rounded-md", STATUS_STYLES[status])}>
      {APPOINTMENT_STATUS_LABELS[status]}
    </Badge>
  );
}

const INSTITUTE_BADGE: Record<Institute, string> = {
  RAFAEL: "border-primary/30 text-primary",
  HARTMANN: "border-brand-accent/40 text-brand-accent",
  SHAPTAL: "border-info/40 text-info",
};

export function InstituteBadge({ institute }: { institute: Institute }) {
  return (
    <Badge variant="outline" className={cn("rounded-md", INSTITUTE_BADGE[institute])}>
      {INSTITUTE_SHORT[institute]}
    </Badge>
  );
}

const QUESTIONNAIRE_STYLES: Record<QuestionnaireStatus, string> = {
  DRAFT: "bg-muted text-muted-foreground",
  PUBLISHED: "bg-success-soft text-success",
};

export function QuestionnaireStatusBadge({ status }: { status: QuestionnaireStatus }) {
  return (
    <Badge variant="secondary" className={cn("rounded-md", QUESTIONNAIRE_STYLES[status])}>
      {QUESTIONNAIRE_STATUS_LABELS[status]}
    </Badge>
  );
}

export function AssignmentStatusBadge({ status }: { status: AssignmentStatus }) {
  return (
    <Badge
      variant="secondary"
      className={cn(
        "rounded-md",
        status === "COMPLETED" ? "bg-success-soft text-success" : "bg-warning-soft text-warning",
      )}
    >
      {ASSIGNMENT_STATUS_LABELS[status]}
    </Badge>
  );
}
