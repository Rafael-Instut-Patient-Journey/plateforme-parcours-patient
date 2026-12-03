import { useTranslation } from "react-i18next";

import { Badge } from "@/components/ui/badge";

import type { EntryStatus } from "../../api/patients";
import { STATUS_VARIANT } from "../../lib/entryRequests";

/** An entry request's status, always in words. */
export function EntryStatusBadge({ status }: { status: EntryStatus }) {
  const { t } = useTranslation();
  return <Badge variant={STATUS_VARIANT[status]}>{t(`intake.status.${status}`)}</Badge>;
}
