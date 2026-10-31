import type { Person } from "../content/schema";

/** Alumni grouped by graduation year, newest first; people without a year come last (year undefined). */
export function alumniByYear(people: Person[]): [number | undefined, Person[]][] {
  const groups = new Map<number | undefined, Person[]>();
  for (const person of people) {
    const bucket = groups.get(person.graduated) ?? [];
    bucket.push(person);
    groups.set(person.graduated, bucket);
  }
  return [...groups].sort(([a], [b]) => (b ?? -1) - (a ?? -1));
}
