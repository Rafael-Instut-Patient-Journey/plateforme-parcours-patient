"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";

import { usePageTitle } from "../../../lib/hooks/usePageTitle";
import { instituteToday } from "../../../lib/time";
import { RoomDayPlan } from "./RoomDayPlan";

/**
 * The day's rooms for reception and coordinators: proposed automatically, then confirmed or
 * changed. The rooms themselves are kept by admins (`screens/admin/rooms`).
 */
export function RoomsPage() {
  const { t } = useTranslation();
  const [day, setDay] = useState(instituteToday);
  usePageTitle(t("rooms.title"));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="mb-3 text-3xl leading-tight font-semibold tracking-tight md:text-4xl">{t("rooms.title")}</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">{t("rooms.intro")}</p>
      </div>
      <RoomDayPlan day={day} onDayChange={setDay} />
    </div>
  );
}
