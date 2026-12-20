"use client";

import { useTranslation } from "react-i18next";

import { usePageTitle } from "../../../lib/hooks/usePageTitle";
import { RoomCatalogue } from "./RoomCatalogue";

/** The Institute's rooms and what each discipline needs: the set-up the day's allocation uses. */
export function AdminRoomsPage() {
  const { t } = useTranslation();
  usePageTitle(t("rooms.title"));

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <div>
        <h1 className="mb-3 text-3xl leading-tight font-semibold tracking-tight md:text-4xl">{t("rooms.title")}</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">{t("rooms.adminIntro")}</p>
      </div>
      <RoomCatalogue />
    </div>
  );
}
