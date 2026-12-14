/*
 * The one place "this week" is decided (planning/v0.1.1 §2.3).
 * Weeks run Monday–Sunday in Asia/Taipei; `weekOf` is that Monday as
 * YYYY-MM-DD. "Today" is read in the visitor's browser at render time, never
 * baked in at build time — a static site can go weeks without a rebuild.
 */
import type { ScheduleEntry } from "../content/schema";

const TIME_ZONE = "Asia/Taipei";
const isoDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export type Track = ScheduleEntry["track"];
export const TRACKS: readonly Track[] = ["A", "B"];

export type ScheduleWeek = { weekOf: string; entries: ScheduleEntry[] };

export type ScheduleStatus =
  /** No schedule entries at all. */
  | { kind: "empty"; weekOf: string }
  /** This week has at least one track scheduled; missing tracks are absent from `entries`. */
  | { kind: "scheduled"; weekOf: string; entries: ScheduleEntry[] }
  /** Nothing this week. `next` is the nearest future week, if any. Never a past week. */
  | { kind: "unscheduled"; weekOf: string; next: ScheduleWeek | null };

/** Monday (YYYY-MM-DD) of the Asia/Taipei week containing `now`. */
export function currentWeekOf(now: Date = new Date()): string {
  const today = new Date(`${isoDate.format(now)}T00:00:00Z`);
  const daysSinceMonday = (today.getUTCDay() + 6) % 7;
  today.setUTCDate(today.getUTCDate() - daysSinceMonday);
  return today.toISOString().slice(0, 10);
}

/** Entries grouped by week, ascending. Expects input sorted by `weekOf`. */
export function groupByWeek(entries: readonly ScheduleEntry[]): ScheduleWeek[] {
  const weeks: ScheduleWeek[] = [];
  for (const entry of entries) {
    const last = weeks.at(-1);
    if (last?.weekOf === entry.weekOf) last.entries.push(entry);
    else weeks.push({ weekOf: entry.weekOf, entries: [entry] });
  }
  return weeks;
}

export function scheduleStatus(
  entries: readonly ScheduleEntry[],
  now: Date = new Date(),
): ScheduleStatus {
  const weekOf = currentWeekOf(now);
  if (entries.length === 0) return { kind: "empty", weekOf };

  const weeks = groupByWeek(entries);
  const current = weeks.find((week) => week.weekOf === weekOf);
  if (current) return { kind: "scheduled", weekOf, entries: current.entries };

  const next = weeks.find((week) => week.weekOf > weekOf) ?? null;
  return { kind: "unscheduled", weekOf, next };
}

/** The Monday `weeks` weeks after (or before, if negative) `weekOf`. */
export function addWeeks(weekOf: string, weeks: number): string {
  const day = new Date(`${weekOf}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + weeks * 7);
  return day.toISOString().slice(0, 10);
}

export type WindowWeek = {
  weekOf: string;
  /** Weeks from now: -1 last week, 0 this week, 1 next week… */
  offset: number;
  entries: ScheduleEntry[];
  /** The meeting that week is called off (from schedule.yaml `cancelled`). */
  cancelled: boolean;
};

/**
 * The weeks the schedule page shows: last week, this week and the next three
 * (Asia/Taipei Mondays), worked out in the browser so the page moves on by
 * itself every Monday.
 */
export function scheduleWindow(
  entries: readonly ScheduleEntry[],
  cancelledWeeks: readonly string[],
  now: Date = new Date(),
  before = 1,
  after = 3,
): WindowWeek[] {
  const thisWeek = currentWeekOf(now);
  const cancelled = new Set(cancelledWeeks);
  const window: WindowWeek[] = [];
  for (let offset = -before; offset <= after; offset += 1) {
    const weekOf = addWeeks(thisWeek, offset);
    window.push({
      weekOf,
      offset,
      entries: entries.filter((entry) => entry.weekOf === weekOf),
      cancelled: cancelled.has(weekOf),
    });
  }
  return window;
}
