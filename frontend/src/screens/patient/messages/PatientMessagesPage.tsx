"use client";

import { Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "cn";

import type { Schemas } from "../../../api/core/client";
import { useMessages, useSendMessage } from "../../../api/pathways";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { TextArea } from "../../../components/forms/TextArea";
import { PageHeader } from "../../../components/layout/PageHeader";
import { formatTime, formatWeekday } from "../../../lib/format";
import { initials } from "../../../lib/initials";
import { instituteDate } from "../../../lib/time";

type Message = Schemas["MessageOut"];
const MAX_LENGTH = 2000;

/** Messages grouped by their day at the Institute, so the thread reads like a conversation over time. */
function byDay(messages: Message[]): [string, Message[]][] {
  const days = new Map<string, Message[]>();
  for (const message of messages) {
    const day = instituteDate(message.sent_at);
    days.set(day, [...(days.get(day) ?? []), message]);
  }
  return [...days];
}

function Thread({ messages }: { messages: Message[] }) {
  const { t } = useTranslation();
  return (
    <ol className="flex flex-col gap-6" aria-label={t("messages.thread")}>
      {byDay(messages).map(([day, items]) => (
        <li key={day} className="flex flex-col gap-4">
          <p className="flex items-center gap-3 text-sm text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
            <span className="first-letter:uppercase">{formatWeekday(items[0].sent_at)}</span>
          </p>
          <ol className="flex flex-col gap-4">
            {items.map((message) => {
              const mine = message.from_patient;
              return (
                <li key={message.id} className={cn("flex items-end gap-3", mine && "flex-row-reverse")}>
                  {!mine && (
                    <Avatar className="size-9" aria-hidden="true">
                      <AvatarFallback className="bg-primary-soft text-sm font-semibold text-primary">
                        {initials(message.sender_name)}
                      </AvatarFallback>
                    </Avatar>
                  )}
                  <div className={cn("flex max-w-5/6 min-w-0 flex-col gap-1 sm:max-w-3/4", mine && "items-end")}>
                    <p className="px-1 text-sm text-muted-foreground">
                      {t("messages.metaShort", {
                        name: mine ? t("messages.you") : message.sender_name,
                        time: formatTime(message.sent_at),
                      })}
                    </p>
                    <p
                      className={cn(
                        "rounded-2xl px-4 py-3 text-base leading-relaxed break-words whitespace-pre-wrap",
                        mine ? "rounded-br-md bg-primary-soft" : "rounded-bl-md border border-border bg-background",
                      )}
                    >
                      {message.body}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </li>
      ))}
    </ol>
  );
}

/** The box to write in, at the foot of the conversation like in a messaging app. */
function Composer() {
  const { t } = useTranslation();
  const send = useSendMessage(null);
  const [draft, setDraft] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft.trim()) return;
    send.mutate(draft, { onSuccess: () => setDraft("") });
  }

  return (
    <form className="flex flex-col gap-4 border-t border-border bg-card p-5 md:p-6" onSubmit={submit}>
      <TextArea
        label={t("messages.writeToTeam")}
        hint={t("messages.hintPatient")}
        value={draft}
        maxLength={MAX_LENGTH}
        rows={3}
        onChange={(event) => setDraft(event.target.value)}
        error={send.isError ? t("messages.sendError") : undefined}
      />
      <div className="flex justify-end">
        <Button type="submit" size="lg" className="max-sm:w-full" pending={send.isPending} disabled={!draft.trim()}>
          <Send aria-hidden="true" />
          {t("messages.send")}
        </Button>
      </div>
    </form>
  );
}

export function PatientMessagesPage() {
  const { t } = useTranslation();
  const messages = useMessages(null);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t("messages.title")} />
      <p className="mb-6 max-w-prose text-lg leading-relaxed text-muted-foreground">{t("messages.intro")}</p>
      <section
        className="overflow-hidden rounded-card border border-border bg-card shadow-card"
        aria-labelledby="conversation-title"
      >
        <div className="flex flex-col gap-1 border-b border-border px-5 py-4 md:px-6">
          <h2 id="conversation-title" className="text-lg font-semibold tracking-tight">
            {t("messages.patientTeam")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("messages.emptyHintPatient")}</p>
        </div>
        <div className="p-5 md:p-6">
          <QueryState query={messages} empty={{ isEmpty: (list) => list.length === 0, title: t("messages.empty") }}>
            {(list) => <Thread messages={list} />}
          </QueryState>
        </div>
        <Composer />
      </section>
    </div>
  );
}
