import { Badge } from "@/components/ui/badge"
import type { Dict } from "@/lib/i18n"
import type { AssignmentStatus, FollowupStatus } from "@/lib/types"

/** Statut de présence : des mots, et une teinte retenue (la coordination reste quasi monochrome). */
export function FollowupBadge({ status, t }: { status: FollowupStatus | null; t: Dict }) {
  if (!status) return <span className="text-sm text-muted-foreground">—</span>
  const variant =
    status === "to_call" ? "warning" : status === "paused" ? "info" : status === "confirmed_active" ? "success" : "neutral"
  return <Badge variant={variant}>{t.followupStatus[status]}</Badge>
}

export function AssignmentBadge({
  status,
  overdue,
  t,
}: {
  status: AssignmentStatus
  overdue?: boolean
  t: Dict
}) {
  if (status === "completed") return <Badge variant="success">{t.assignmentStatus.completed}</Badge>
  if (status === "expired") return <Badge variant="neutral">{t.assignmentStatus.expired}</Badge>
  if (overdue) return <Badge variant="warning">{t.assignmentStatus.overdue}</Badge>
  return <Badge variant="info">{t.assignmentStatus[status]}</Badge>
}
