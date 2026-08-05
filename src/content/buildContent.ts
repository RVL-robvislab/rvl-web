import yaml from "js-yaml";
import type { NavItem } from "./schema";
import {
  datasetsSchema,
  peopleSchema,
  publicationsSchema,
  scheduleSchema,
  siteConfigSchema,
} from "./schema";
import { contentRoutes } from "../routes";

/**
 * The yaml sources, as text. The app hands over strings Vite inlined at build
 * time; `scripts/check-content.ts` hands over the same files read from disk, so
 * a malformed entry fails `bun run build` before the bundle is written rather
 * than blanking the page in someone's browser.
 */
export type ContentSources = {
  site: string;
  people: string;
  datasets: string;
  publications: string;
  schedule: string;
};

function parseYaml(source: string, filename: string): unknown {
  try {
    return yaml.load(source);
  } catch (error) {
    throw new Error(`Unable to parse ${filename}: ${String(error)}`);
  }
}

export function buildContent(sources: ContentSources) {
  const site = siteConfigSchema.parse(
    parseYaml(sources.site, "content/site.config.yaml"),
  );
  const people = peopleSchema.parse(parseYaml(sources.people, "content/people.yaml"));
  const datasets = datasetsSchema.parse(
    parseYaml(sources.datasets, "content/datasets.yaml"),
  );
  const publications = publicationsSchema.parse(
    parseYaml(sources.publications, "content/publications.yaml"),
  );
  const schedule = scheduleSchema.parse(
    parseYaml(sources.schedule, "content/schedule.yaml"),
  );

  const personIds = new Set(people.map((person) => person.id));
  const missingPresenter = schedule.find((entry) => !personIds.has(entry.presenterId));

  if (missingPresenter) {
    throw new Error(
      `Schedule entry "${missingPresenter.id}" references unknown person "${missingPresenter.presenterId}"`,
    );
  }

  validateNav(site.nav);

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

function validateNav(nav: NavItem[]) {
  if (nav.length === 0 || nav[0].route !== "/") {
    throw new Error('Navigation must be non-empty and start with route "/"');
  }

  const ids = new Set<string>();
  for (const item of nav) {
    if (ids.has(item.id)) {
      throw new Error(`Navigation contains duplicate id "${item.id}"`);
    }
    ids.add(item.id);

    if (item.route.includes("#")) {
      throw new Error(`Navigation route "${item.route}" must not contain a hash`);
    }
    if (!contentRoutes.includes(item.route as (typeof contentRoutes)[number])) {
      throw new Error(
        `Navigation item "${item.id}" references missing route "${item.route}"`,
      );
    }
  }
}
