"use client";

import { CalendarDays, DoorOpen } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { usePageTitle } from "../../../lib/hooks/usePageTitle";
import { instituteToday } from "../../../lib/time";
import { RoomCatalogue } from "./RoomCatalogue";
import { RoomDayPlan } from "./RoomDayPlan";

/**
 * Rooms for reception and coordinators: the day's allocation (proposed automatically, then
 * confirmed or changed) and the catalogue of rooms with what each discipline needs.
 */
export function RoomsPage() {
  const { t } = useTranslation();
  const [view, setView] = useState<"day" | "catalogue">("day");
  const [day, setDay] = useState(instituteToday);
  usePageTitle(t("rooms.title"));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="mb-3 text-3xl leading-tight font-semibold tracking-tight md:text-4xl">{t("rooms.title")}</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">{t("rooms.intro")}</p>
      </div>
      <Segmented
        value={view}
        onValueChange={(next) => setView(next as "day" | "catalogue")}
        aria-label={t("rooms.viewLabel")}
        className="self-start"
      >
        <SegmentedItem value="day">
          <CalendarDays aria-hidden="true" />
          {t("rooms.view.day")}
        </SegmentedItem>
        <SegmentedItem value="catalogue">
          <DoorOpen aria-hidden="true" />
          {t("rooms.view.catalogue")}
        </SegmentedItem>
      </Segmented>
      {view === "day" ? <RoomDayPlan day={day} onDayChange={setDay} /> : <RoomCatalogue />}
    </div>
  );
}
