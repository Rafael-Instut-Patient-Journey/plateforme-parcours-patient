import { CalendarRange, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useCareStaff } from "../../api/care_team";
import { useWeekPlanning, type PlanningSlot } from "../../api/scheduling";
import { formatDayRange, formatDayShort, formatTime } from "../../lib/format";
import { initials } from "../../lib/initials";
import { addDays, instituteDate, instituteToday, mondayOf } from "../../lib/time";
import { QueryState } from "../feedback/QueryState";

// Readable on one screen; the API refuses more.
const MAX_PEOPLE = 12;
const WEEKDAYS = 5;

function Slot({ slot }: { slot: PlanningSlot }) {
  const { t } = useTranslation();
  return (
    <li className="rf-slot" data-status={slot.status}>
      <span className="rf-slot__time">
        {formatTime(slot.starts_at)}–{formatTime(slot.ends_at)}
      </span>
      <span className="rf-slot__who">{slot.patient_name ?? t("planning.taken")}</span>
      {slot.status === "no_show" && <span className="rf-visually-hidden"> · {t("labels.status.no_show")}</span>}
    </li>
  );
}

/** Several practitioners' weeks side by side: one row per person, one column per weekday. */
export function WeekPlanning() {
  const { t } = useTranslation();
  const staff = useCareStaff();
  const [monday, setMonday] = useState(() => mondayOf(instituteToday()));
  const [chosen, setChosen] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const planning = useWeekPlanning(monday, chosen);
  const days = Array.from({ length: WEEKDAYS }, (_, i) => addDays(monday, i));
  const people = (staff.data ?? []).filter((person) => chosen.includes(person.id));
  const full = chosen.length >= MAX_PEOPLE;

  function toggle(id: string) {
    setChosen(chosen.includes(id) ? chosen.filter((other) => other !== id) : [...chosen, id]);
  }

  return (
    <div className="rf-planning">
      <aside className="rf-picker" aria-labelledby="planning-who">
        <div className="rf-picker__head">
          <h2 id="planning-who" className="rf-picker__title">
            {t("planning.whoTitle")}
          </h2>
          <span className="rf-picker__count" aria-live="polite">
            {t("planning.chosen", { count: chosen.length, max: MAX_PEOPLE })}
          </span>
        </div>
        <label className="rf-search-field">
          <Search size={16} aria-hidden="true" />
          <span className="rf-visually-hidden">{t("planning.search")}</span>
          <input
            type="search"
            value={search}
            placeholder={t("planning.search")}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <QueryState query={staff}>
          {(list) => {
            const needle = search.trim().toLowerCase();
            const shown = list.filter((p) => `${p.full_name} ${p.discipline ?? ""}`.toLowerCase().includes(needle));
            return shown.length === 0 ? (
              <p className="rf-picker__empty">{t("planning.noMatch")}</p>
            ) : (
              <ul className="rf-picker__list">
                {shown.map((person) => {
                  const on = chosen.includes(person.id);
                  return (
                    <li key={person.id}>
                      <label className="rf-picker__row" data-selected={on} data-disabled={!on && full}>
                        <input type="checkbox" checked={on} disabled={!on && full} onChange={() => toggle(person.id)} />
                        <span className="rf-avatar" aria-hidden="true">
                          {initials(person.full_name)}
                        </span>
                        <span className="rf-picker__text">
                          <span className="rf-picker__name">{person.full_name}</span>
                          {person.discipline && <span className="rf-picker__meta">{person.discipline}</span>}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            );
          }}
        </QueryState>
        {(chosen.length > 0 || full) && (
          <div className="rf-picker__foot">
            {full && <span>{t("planning.limit", { max: MAX_PEOPLE })}</span>}
            <button type="button" className="rf-text-btn" onClick={() => setChosen([])}>
              {t("planning.clear")}
            </button>
          </div>
        )}
      </aside>

      <section className="rf-week" aria-labelledby="planning-week">
        <div className="rf-week__toolbar">
          <h2 id="planning-week" className="rf-week__title">
            {formatDayRange(days[0], days[WEEKDAYS - 1])}
          </h2>
          <div className="rf-segmented" role="group" aria-label={t("planning.chooseWeek")}>
            <button
              type="button"
              aria-label={t("planning.previousWeek")}
              onClick={() => setMonday(addDays(monday, -7))}
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => setMonday(mondayOf(instituteToday()))}>
              {t("planning.thisWeek")}
            </button>
            <button type="button" aria-label={t("planning.nextWeek")} onClick={() => setMonday(addDays(monday, 7))}>
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        {chosen.length === 0 ? (
          <div className="rf-week__empty">
            <span className="rf-week__empty-icon" aria-hidden="true">
              <CalendarRange size={22} strokeWidth={1.75} />
            </span>
            <p className="rf-week__empty-title">{t("planning.emptyTitle")}</p>
            <p>{t("planning.chooseSomeone")}</p>
          </div>
        ) : (
          <QueryState query={planning}>
            {(slots) => (
              <div className="rf-week__scroll" role="region" aria-label={t("planning.caption")} tabIndex={0}>
                <table className="rf-week__grid">
                  <caption className="rf-visually-hidden">{t("planning.caption")}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t("planning.person")}</th>
                      {days.map((day) => (
                        <th key={day} scope="col" data-today={day === instituteToday()}>
                          {formatDayShort(day)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {people.map((person) => (
                      <tr key={person.id}>
                        <th scope="row">
                          <span className="rf-week__person">
                            <span className="rf-avatar" aria-hidden="true">
                              {initials(person.full_name)}
                            </span>
                            <span className="rf-picker__text">
                              <span className="rf-picker__name">{person.full_name}</span>
                              {person.discipline && <span className="rf-picker__meta">{person.discipline}</span>}
                            </span>
                          </span>
                        </th>
                        {days.map((day) => {
                          const daySlots = slots.filter(
                            (s) => s.professional_id === person.id && instituteDate(s.starts_at) === day,
                          );
                          return (
                            <td key={day} data-today={day === instituteToday()}>
                              {daySlots.length === 0 ? (
                                <span className="rf-week__free">{t("planning.free")}</span>
                              ) : (
                                <ul className="rf-week__slots">
                                  {daySlots.map((slot) => (
                                    <Slot key={slot.id} slot={slot} />
                                  ))}
                                </ul>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </QueryState>
        )}
      </section>
    </div>
  );
}
