"use client";

import { useTranslation } from "react-i18next";

import { cn } from "cn";
import Link from "next/link";

import { useMe } from "../../../api/identity_access";
import { useMarkAllRead, useMarkRead, useNotifications, type Notification } from "../../../api/notifications";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { PageHeader } from "../../../components/layout/PageHeader";
import { formatDate, formatTime } from "../../../lib/format";
import { notificationLink } from "./notificationLink";

function useNotificationText() {
  const { t } = useTranslation();
  return (notification: Notification) => {
    const startsAt = notification.params.starts_at;
    return t(`notifications.templates.${notification.template}`, {
      date: startsAt ? formatDate(startsAt) : "",
      time: startsAt ? formatTime(startsAt) : "",
      name: notification.params.professional_name ?? "",
      room: notification.params.room_name ?? "",
      reason: notification.params.reason ? t(`careTeam.reasons.${notification.params.reason as "care_team"}`) : "",
    });
  };
}

export function NotificationsPage() {
  const { t } = useTranslation();
  const { data: me } = useMe();
  const inbox = useNotifications();
  const markRead = useMarkRead();
  const markAllRead = useMarkAllRead();
  const textOf = useNotificationText();

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title={t("notifications.title")}>
        {inbox.data && inbox.data.unread > 0 && (
          <Button variant="secondary" onClick={() => markAllRead.mutate()} pending={markAllRead.isPending}>
            {t("notifications.markAllRead")}
          </Button>
        )}
      </PageHeader>
      <div className="max-w-3xl">
        <QueryState
          query={inbox}
          empty={{ isEmpty: (data) => data.items.length === 0, title: t("notifications.empty") }}
        >
          {(data) => (
            <>
              <p className="mb-3 text-sm text-muted-foreground" role="status">
                {data.unread > 0 ? t("notifications.unreadCount", { count: data.unread }) : t("notifications.allRead")}
              </p>
              <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
                {data.items.map((notification) => {
                  const unread = notification.status === "unread";
                  const link = me ? notificationLink(notification, me.role) : null;
                  const text = textOf(notification);
                  return (
                    <li
                      key={notification.id}
                      className={cn(
                        "flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:gap-4 md:px-5",
                        unread && "bg-primary-soft/40",
                      )}
                    >
                      <span
                        className={cn(
                          "hidden size-2 shrink-0 rounded-full sm:block",
                          unread ? "bg-primary" : "bg-transparent",
                        )}
                        aria-hidden="true"
                      />
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <p
                          id={`notification-${notification.id}`}
                          className={cn("break-words", unread ? "font-medium" : "text-muted-foreground")}
                        >
                          {unread && <span className="sr-only">{t("notifications.unread")} </span>}
                          {link ? (
                            <Link
                              className={cn(
                                "underline decoration-border-strong underline-offset-4 hover:decoration-foreground",
                                unread ? "text-foreground" : "text-muted-foreground",
                              )}
                              href={link}
                              onClick={() => unread && markRead.mutate(notification.id)}
                            >
                              {text}
                            </Link>
                          ) : (
                            text
                          )}
                        </p>
                        <p className="text-sm text-muted-foreground tabular-nums">
                          {t("notifications.sentAt", {
                            date: formatDate(notification.sent_at),
                            time: formatTime(notification.sent_at),
                          })}
                        </p>
                      </div>
                      {unread && (
                        <Button
                          variant="quiet"
                          className="shrink-0 self-start sm:self-center"
                          aria-describedby={`notification-${notification.id}`}
                          onClick={() => markRead.mutate(notification.id)}
                          pending={markRead.isPending && markRead.variables === notification.id}
                        >
                          {t("notifications.markRead")}
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </QueryState>
      </div>
    </div>
  );
}

// React Router loads a lazy route's component from this export.
