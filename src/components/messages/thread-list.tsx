"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { MessagesSquare } from "lucide-react";
import { ConnectionNotice } from "@/components/connection-notice";
import { EmptyState } from "@/components/empty-state";
import { InstituteBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ThreadSummary } from "@/modules/messages/service";

async function fetchThreads(): Promise<ThreadSummary[]> {
  const response = await fetch("/api/messages/threads", { cache: "no-store" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()).threads;
}

/** The staff inbox, refreshed every few seconds. */
export function ThreadList({ initial, basePath }: { initial: ThreadSummary[]; basePath: string }) {
  const { data = initial, isError } = useQuery({
    queryKey: ["messages", "threads"],
    queryFn: fetchThreads,
    initialData: initial,
    refetchInterval: 8_000,
  });

  if (data.length === 0) {
    return <EmptyState icon={MessagesSquare} title="Aucune conversation pour le moment" />;
  }
  return (
    <div className="space-y-3">
      {isError ? <ConnectionNotice what="les conversations" /> : null}
      <ul className="divide-y rounded-xl border">
        {data.map((thread) => {
          const name = `${thread.patient.firstName} ${thread.patient.lastName}`;
          return (
            <li key={thread.patient.id}>
              <Link
                href={`${basePath}/messages/${thread.patient.id}`}
                className="hover:bg-muted/50 flex items-start gap-3 p-3 sm:p-4"
                aria-label={`Conversation avec ${name}${thread.unread ? `, ${thread.unread} non lu${thread.unread > 1 ? "s" : ""}` : ""}`}
              >
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className={cn(thread.unread ? "font-semibold" : "font-medium")}>
                      {name}
                    </span>
                    <InstituteBadge institute={thread.patient.institute} />
                    {thread.unread ? (
                      <Badge className="rounded-full">
                        {thread.unread} non lu{thread.unread > 1 ? "s" : ""}
                      </Badge>
                    ) : null}
                  </p>
                  <p
                    className={cn(
                      "truncate text-sm",
                      thread.unread ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {thread.last.fromPatient ? "" : `${thread.last.authorName} : `}
                    {thread.last.body}
                  </p>
                </div>
                <span className="text-muted-foreground shrink-0 text-xs">
                  {formatDateTime(thread.last.createdAt)}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
