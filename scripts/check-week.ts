/* Self-check for src/utils/week.ts date semantics (planning/v0.1.1 §2.3). */
import assert from "node:assert/strict";
import type { ScheduleEntry } from "../src/content/schema";
import { currentWeekOf, scheduleStatus } from "../src/utils/week";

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

console.log("Week semantics passed");
