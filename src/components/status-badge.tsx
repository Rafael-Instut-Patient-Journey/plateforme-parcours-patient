import type { AppointmentStatus, Institute } from "@/generated/prisma/enums";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { APPOINTMENT_STATUS_LABELS, INSTITUTE_SHORT } from "@/lib/labels";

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

export function InstituteBadge({ institute }: { institute: Institute }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "rounded-md",
        institute === "RAFAEL"
          ? "border-primary/30 text-primary"
          : "border-brand-accent/40 text-brand-accent",
      )}
    >
      {INSTITUTE_SHORT[institute]}
    </Badge>
  );
}
