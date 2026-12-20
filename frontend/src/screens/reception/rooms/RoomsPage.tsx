"use client";

import { Presentation } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useMe } from "../../../api/identity_access";
import { buttonVariants } from "@/components/ui/button";
import { usePageTitle } from "../../../lib/hooks/usePageTitle";
import { paths } from "../../../lib/paths";
import { instituteToday } from "../../../lib/time";
import { RoomDayPlan } from "./RoomDayPlan";

/**
 * The day's rooms for reception and coordinators: proposed automatically, then confirmed or
 * changed. The rooms themselves are kept by admins (`screens/admin/rooms`).
 */
export function RoomsPage() {
  const { t } = useTranslation();
  const [day, setDay] = useState(instituteToday);
  const { data: me } = useMe();
  usePageTitle(t("rooms.title"));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="mb-3 text-3xl leading-tight font-semibold tracking-tight md:text-4xl">{t("rooms.title")}</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">{t("rooms.intro")}</p>
        </div>
        <Link
          href={me?.role === "secretary" ? paths.reception.meetings : paths.pro.meetings}
          className={buttonVariants({ variant: "outline", className: "min-h-11 gap-2 px-4" })}
        >
          <Presentation aria-hidden="true" />
          {t("rooms.bookForMeeting")}
        </Link>
      </div>
      <RoomDayPlan day={day} onDayChange={setDay} />
    </div>
  );
}
