import datasetsRaw from "../../content/datasets.yaml?raw";
import peopleRaw from "../../content/people.yaml?raw";
import professorRaw from "../../content/professor.yaml?raw";
import projectsRaw from "../../content/projects.yaml?raw";
import publicationsRaw from "../../content/publications.yaml?raw";
import scheduleRaw from "../../content/schedule.yaml?raw";
import siteConfigRaw from "../../content/site.config.yaml?raw";
import { buildContent } from "./buildContent";
import type { Person, ScheduleEntry } from "./schema";

export const content = buildContent({
  site: siteConfigRaw,
  people: peopleRaw,
  datasets: datasetsRaw,
  publications: publicationsRaw,
  schedule: scheduleRaw,
  projects: projectsRaw,
  professor: professorRaw,
});

const peopleById = new Map<string, Person>(
  content.people.map((person) => [person.id, person]),
);

export function getPresenter(entry: ScheduleEntry): Person {
  return peopleById.get(entry.presenterId)!;
}
