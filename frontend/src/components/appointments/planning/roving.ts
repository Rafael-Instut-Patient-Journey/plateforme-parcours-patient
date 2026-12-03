// One tab stop for a grid of days, moved with the keys of a date picker (the ARIA grid pattern), so
// a month of 42 days costs one Tab instead of 42 on the way to the controls after it.
import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import { addDays, mondayOf } from "../../../lib/time";
import { addMonths } from "./range";

/** The day a key moves to from `day`, or null when the key isn't a date-picker key. */
export function nextDay(day: string, key: string, shift = false): string | null {
  switch (key) {
    case "ArrowLeft":
      return addDays(day, -1);
    case "ArrowRight":
      return addDays(day, 1);
    case "ArrowUp":
      return addDays(day, -7);
    case "ArrowDown":
      return addDays(day, 7);
    case "Home":
      return mondayOf(day);
    case "End":
      return addDays(mondayOf(day), 6);
    case "PageUp":
      return addMonths(day, shift ? -12 : -1);
    case "PageDown":
      return addMonths(day, shift ? 12 : 1);
    default:
      return null;
  }
}

/**
 * Roving focus over the day buttons (marked `data-day`) inside `ref`. `days` are the days drawn;
 * the tab stop sits on `selected` when it is drawn, otherwise on the first day. `onLeave` is called
 * when a key moves past the days drawn (e.g. to show the next month); without it the move is ignored.
 */
export function useRovingDay(selected: string, days: string[], onLeave?: (day: string) => void) {
  const ref = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState(selected);
  const [followed, setFollowed] = useState(selected);
  const moved = useRef(false);
  // The selection moved from outside (another control): the tab stop follows it.
  if (followed !== selected) {
    setFollowed(selected);
    setFocus(selected);
  }
  const stop = days.includes(focus) ? focus : days.includes(selected) ? selected : days[0];

  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    ref.current?.querySelector<HTMLElement>(`[data-day="${focus}"]`)?.focus();
  }, [focus, days]);

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    const from = (event.target as HTMLElement).dataset.day;
    if (!from) return;
    const to = nextDay(from, event.key, event.shiftKey);
    if (!to) return;
    event.preventDefault();
    if (!days.includes(to)) {
      if (!onLeave) return;
      onLeave(to);
    }
    moved.current = true;
    setFocus(to);
  }

  return {
    ref,
    onKeyDown,
    /** Spread on each day's button. */
    dayProps: (day: string) => ({
      "data-day": day,
      tabIndex: day === stop ? 0 : -1,
      onFocus: () => setFocus(day),
    }),
  };
}
