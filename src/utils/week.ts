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
