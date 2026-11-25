"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MessagesSquare, Send } from "lucide-react";
import { ConnectionNotice } from "@/components/connection-notice";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useServerAction } from "@/hooks/use-action";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { sendMessageAction } from "@/modules/messages/actions";
import type { ThreadMessage } from "@/modules/messages/rules";

async function fetchThread(url: string): Promise<ThreadMessage[]> {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()).messages;
}

/**
 * A patient ↔ care team thread, refreshed every few seconds: a new message
 * appears without reloading the page (PLAN.md §14.3, phase 12).
 */
export function MessageThread({
  initial,
  patientId,
  viewer,
  emptyText,
}: {
  initial: ThreadMessage[];
  /** Absent for the patient, who writes in their own thread. */
  patientId?: string;
  viewer: "patient" | "staff";
  emptyText: string;
}) {
  const url = patientId ? `/api/messages/${patientId}` : "/api/messages";
  const { data = initial, isError } = useQuery({
    queryKey: ["messages", patientId ?? "own"],
    queryFn: () => fetchThread(url),
    initialData: initial,
    refetchInterval: 5_000,
  });
  const [body, setBody] = useState("");
  const { pending, run } = useServerAction();
  const endRef = useRef<HTMLDivElement>(null);
  const count = data.length;

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [count]);

  return (
    <div className="flex flex-col gap-4">
      {isError ? <ConnectionNotice what="la conversation" /> : null}
      <div
        className="bg-muted/30 max-h-[60vh] min-h-48 space-y-3 overflow-y-auto rounded-xl border p-3 sm:p-4"
        aria-live="polite"
        aria-label="Conversation"
        role="log"
      >
        {data.length === 0 ? (
          <EmptyState compact icon={MessagesSquare} title={emptyText} />
        ) : (
          data.map((message) => {
            const right = viewer === "patient" ? message.fromPatient : !message.fromPatient;
            return (
              <div key={message.id} className={cn("flex", right ? "justify-end" : "justify-start")}>
                <div
                  className={cn(
                    "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm shadow-xs",
                    right
                      ? "bg-primary text-primary-foreground rounded-br-sm"
                      : "bg-card rounded-bl-sm border",
                  )}
                >
                  <p
                    className={cn(
                      "mb-0.5 text-xs",
                      right ? "text-primary-foreground/80" : "text-muted-foreground",
                    )}
                  >
                    {message.mine ? "Vous" : message.authorName} ·{" "}
                    {formatDateTime(message.createdAt)}
                  </p>
                  <p className="whitespace-pre-line">{message.body}</p>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!body.trim()) return;
          run(
            () => sendMessageAction({ body }, patientId),
            () => setBody(""),
          );
        }}
      >
        <Label htmlFor="message-body">
          {viewer === "patient" ? "Votre message à l'équipe de soin" : "Votre réponse"}
        </Label>
        <Textarea
          id="message-body"
          rows={3}
          maxLength={2000}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
              event.currentTarget.form?.requestSubmit();
            }
          }}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-muted-foreground text-xs">Ctrl + Entrée pour envoyer.</p>
          <Button type="submit" disabled={pending || !body.trim()}>
            <Send aria-hidden />
            Envoyer
          </Button>
        </div>
      </form>
    </div>
  );
}
