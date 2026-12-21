import built from "virtual:rvl-content";
import type { buildContent } from "./buildContent";
import type { Person, ScheduleEntry } from "./schema";

/** content/*.yaml, validated and converted to JSON at build time (vite.config.ts). */
export const content = built as ReturnType<typeof buildContent>;

const peopleById = new Map<string, Person>(
  content.people.map((person) => [person.id, person]),
);

export function getPresenter(entry: ScheduleEntry): Person {
  return peopleById.get(entry.presenterId)!;
}
