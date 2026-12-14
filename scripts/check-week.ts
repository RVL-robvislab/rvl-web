/* Self-check for src/utils/week.ts date semantics (planning/v0.1.1 §2.3). */
import assert from "node:assert/strict";
import type { ScheduleEntry } from "../src/content/schema";
import {
  addWeeks,
  currentWeekOf,
  scheduleStatus,
  scheduleWindow,
} from "../src/utils/week";

const at = (iso: string) => new Date(iso);
const entry = (weekOf: string, track: "A" | "B"): ScheduleEntry => ({
  id: `${weekOf}-${track}`,
  weekOf,
  track,
  presenterId: "x",
  paper: { title: "t" },
});

// Week boundary is Asia/Taipei (UTC+8), Monday 00:00.
assert.equal(currentWeekOf(at("2026-11-01T15:59:59Z")), "2026-10-26"); // Sun 23:59 Taipei
assert.equal(currentWeekOf(at("2026-11-01T16:00:00Z")), "2026-11-02"); // Mon 00:00 Taipei
// Year boundary: Thu 2026-12-31 belongs to week of Mon 2026-12-28.
assert.equal(currentWeekOf(at("2026-12-31T04:00:00Z")), "2026-12-28");
assert.equal(currentWeekOf(at("2027-01-03T12:00:00Z")), "2026-12-28"); // Sun 20:00 Taipei

const now = at("2026-10-31T04:00:00Z"); // Sat, week of 2026-10-26
const past = [entry("2026-08-03", "A"), entry("2026-08-03", "B")];

assert.deepEqual(scheduleStatus([], now), { kind: "empty", weekOf: "2026-10-26" });

// Only stale data: never promote the last past week to "this week" or "next".
assert.deepEqual(scheduleStatus(past, now), {
  kind: "unscheduled",
  weekOf: "2026-10-26",
  next: null,
});

const withFuture = [...past, entry("2026-11-09", "B")];
const unscheduled = scheduleStatus(withFuture, now);
assert.equal(unscheduled.kind, "unscheduled");
assert.equal(
  unscheduled.kind === "unscheduled" && unscheduled.next?.weekOf,
  "2026-11-09",
);

const scheduled = scheduleStatus([...withFuture, entry("2026-10-26", "A")], now);
assert.equal(scheduled.kind, "scheduled");
assert.deepEqual(
  scheduled.kind === "scheduled" && scheduled.entries.map((e) => e.track),
  ["A"],
);

// The schedule page's window: last week, this week, next three — Mondays in Taipei.
{
  const window = scheduleWindow(
    [entry("2026-12-14", "A"), entry("2026-12-28", "A"), entry("2026-12-28", "B")],
    ["2026-12-21"],
    at("2026-12-16T04:00:00Z"), // Wed, week of 2026-12-14
  );
  assert.deepEqual(
    window.map((week) => [
      week.weekOf,
      week.offset,
      week.entries.length,
      week.cancelled,
    ]),
    [
      ["2026-12-07", -1, 0, false],
      ["2026-12-14", 0, 1, false],
      ["2026-12-21", 1, 0, true],
      ["2026-12-28", 2, 2, false],
      ["2027-01-04", 3, 0, false],
    ],
  );
  // Sunday night is still the old week; Monday 00:00 Taipei moves the window on.
  assert.equal(
    scheduleWindow([], [], at("2026-12-20T15:59:00Z"))[1].weekOf,
    "2026-12-14",
  );
  assert.equal(
    scheduleWindow([], [], at("2026-12-20T16:00:00Z"))[1].weekOf,
    "2026-12-21",
  );
  assert.equal(addWeeks("2026-12-28", 1), "2027-01-04");
}

console.log("Week semantics passed");
