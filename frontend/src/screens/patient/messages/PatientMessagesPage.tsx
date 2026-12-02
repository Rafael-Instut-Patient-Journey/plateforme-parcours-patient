"use client";

import { useTranslation } from "react-i18next";

import { PageHeader } from "../../../components/layout/PageHeader";
import { MessageThread } from "../../../components/messaging/MessageThread";

export function PatientMessagesPage() {
  const { t } = useTranslation();

  return (
    <div className="max-w-2xl">
      <PageHeader title={t("messages.title")} />
      <p className="mb-8 leading-relaxed">{t("messages.intro")}</p>
      <MessageThread patientId={null} asPatient />
    </div>
  );
}

// React Router loads a lazy route's component from this export.
