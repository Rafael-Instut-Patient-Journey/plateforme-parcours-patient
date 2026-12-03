"use client";

import { Phone } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Badge } from "@/components/ui/badge";

import type { AppointmentKind } from "../../api/scheduling";

/**
 * Marks a phone appointment with an icon and words, so it never reads as a visit to the
 * Institute. On site is the ordinary case and shows nothing, unless `showOnSite` asks for it.
 */
export function AppointmentKindTag({
  kind,
  showOnSite = false,
  className,
}: {
  kind: AppointmentKind;
  showOnSite?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  if (kind !== "phone" && !showOnSite) return null;
  return (
    <Badge variant="tag" data-kind={kind} className={className}>
      {kind === "phone" && <Phone aria-hidden="true" />}
      {t(`labels.appointmentKind.${kind}`)}
    </Badge>
  );
}
