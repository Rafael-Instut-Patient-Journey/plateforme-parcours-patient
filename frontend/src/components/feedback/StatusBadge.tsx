import { useTranslation } from "react-i18next";

import { Badge } from "@/components/ui/badge";

import type { Schemas } from "../../api/core/client";

type Status = Schemas["AppointmentStatus"];

// A soft tint per status, never a solid fill: the words carry the meaning, colour only reinforces it.
const VARIANT: Record<Status, "neutral" | "info" | "warning" | "success" | "destructive"> = {
  scheduled: "neutral",
  arrived: "warning",
  in_session: "info",
  done: "success",
  no_show: "destructive",
  cancelled: "neutral",
};

/** An appointment's status, always in words. */
export function StatusBadge({ status }: { status: Status }) {
  const { t } = useTranslation();
  return (
    <Badge variant={VARIANT[status]} className={status === "cancelled" ? "line-through" : undefined}>
      {t(`labels.status.${status}`)}
    </Badge>
  );
}
