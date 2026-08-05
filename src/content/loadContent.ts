import datasetsRaw from "../../content/datasets.yaml?raw";
import peopleRaw from "../../content/people.yaml?raw";
import publicationsRaw from "../../content/publications.yaml?raw";
import scheduleRaw from "../../content/schedule.yaml?raw";
import siteConfigRaw from "../../content/site.config.yaml?raw";
import { buildContent } from "./buildContent";
import type { Dataset, Person, ScheduleEntry } from "./schema";

export const content = buildContent({
  site: siteConfigRaw,
  people: peopleRaw,
  datasets: datasetsRaw,
  publications: publicationsRaw,
  schedule: scheduleRaw,
});

const peopleById = new Map<string, Person>(
  content.people.map((person) => [person.id, person]),
);

export function getPresenter(entry: ScheduleEntry): Person {
  return peopleById.get(entry.presenterId)!;
}

export function getDataset(datasetId: string): Dataset {
  const dataset = content.datasets.find(({ id }) => id === datasetId);

  if (!dataset) {
    throw new Error(`Unknown dataset "${datasetId}"`);
  }

  return dataset;
}
