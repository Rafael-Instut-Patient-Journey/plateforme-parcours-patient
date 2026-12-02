import { useTranslation } from "react-i18next";

import { MessageThread } from "../../../components/messaging/MessageThread";

export function MessagesSection({ patientId }: { patientId: string }) {
  const { t } = useTranslation();

  return (
    <section
      className="mb-8 flex min-w-0 flex-col gap-4 rounded-card border border-border bg-card p-5 md:p-6"
      aria-labelledby="messages-title"
    >
      <h2 id="messages-title" className="text-lg font-semibold tracking-tight">
        {t("messages.title")}
      </h2>
      <MessageThread patientId={patientId} asPatient={false} />
    </section>
  );
}
