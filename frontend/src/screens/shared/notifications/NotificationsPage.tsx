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
    <div className="max-w-2xl">
      <PageHeader title={t("notifications.title")}>
        {inbox.data && inbox.data.unread > 0 && (
          <Button variant="secondary" onClick={() => markAllRead.mutate()} pending={markAllRead.isPending}>
            {t("notifications.markAllRead")}
          </Button>
        )}
      </PageHeader>
      <QueryState query={inbox} empty={{ isEmpty: (data) => data.items.length === 0, title: t("notifications.empty") }}>
        {(data) => (
          <ul className="divide-y divide-border">
            {data.items.map((notification) => {
              const unread = notification.status === "unread";
              const link = me ? notificationLink(notification, me.role) : null;
              const text = textOf(notification);
              return (
                <li key={notification.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                  <div className="flex min-w-0 flex-1 basis-72 flex-col gap-1">
                    <p className={cn("break-words", unread && "font-bold")}>
                      {unread && <span className="sr-only">{t("notifications.unread")} </span>}
                      {link ? (
                        <Link
                          className="inline-flex min-h-11 items-center font-semibold underline decoration-primary underline-offset-4"
                          href={link}
                          onClick={() => unread && markRead.mutate(notification.id)}
                        >
                          {text}
                        </Link>
                      ) : (
                        text
                      )}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {t("notifications.sentAt", {
                        date: formatDate(notification.sent_at),
                        time: formatTime(notification.sent_at),
                      })}
                    </p>
                  </div>
                  {unread && (
                    <Button
                      variant="secondary"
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
        )}
      </QueryState>
    </div>
  );
}

// React Router loads a lazy route's component from this export.
