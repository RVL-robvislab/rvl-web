import yaml from "js-yaml";
import datasetsRaw from "../../content/datasets.yaml?raw";
import peopleRaw from "../../content/people.yaml?raw";
import publicationsRaw from "../../content/publications.yaml?raw";
import scheduleRaw from "../../content/schedule.yaml?raw";
import siteConfigRaw from "../../content/site.config.yaml?raw";
import {
  datasetsSchema,
  peopleSchema,
  publicationsSchema,
  scheduleSchema,
  siteConfigSchema,
} from "./schema";
import type { Dataset, Person, ScheduleEntry } from "./schema";

function parseYaml(source: string, filename: string): unknown {
  try {
    return yaml.load(source);
  } catch (error) {
    throw new Error(`Unable to parse ${filename}: ${String(error)}`);
  }
}

export function loadContent() {
  const site = siteConfigSchema.parse(
    parseYaml(siteConfigRaw, "content/site.config.yaml"),
  );
  const people = peopleSchema.parse(parseYaml(peopleRaw, "content/people.yaml"));
  const datasets = datasetsSchema.parse(
    parseYaml(datasetsRaw, "content/datasets.yaml"),
  );
  const publications = publicationsSchema.parse(
    parseYaml(publicationsRaw, "content/publications.yaml"),
  );
  const schedule = scheduleSchema.parse(
    parseYaml(scheduleRaw, "content/schedule.yaml"),
  );

  const personIds = new Set(people.map((person) => person.id));
  const missingPresenter = schedule.find((entry) => !personIds.has(entry.presenterId));

  if (missingPresenter) {
    throw new Error(
      `Schedule entry "${missingPresenter.id}" references unknown person "${missingPresenter.presenterId}"`,
    );
  }

  return {
    site,
    datasets,
    people,
    publications: [...publications].sort((a, b) => b.year - a.year),
    schedule: [...schedule].sort(
      (a, b) => a.weekOf.localeCompare(b.weekOf) || a.track.localeCompare(b.track),
    ),
  };
}

export const content = loadContent();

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
