import yaml from "js-yaml";
import type { NavItem } from "./schema";
import {
  datasetsSchema,
  peopleSchema,
  professorSchema,
  projectsSchema,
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
  projects: string;
  professor: string;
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

  const professor = professorSchema.parse(
    parseYaml(sources.professor, "content/professor.yaml"),
  );

  const projects = projectsSchema.parse(
    parseYaml(sources.projects, "content/projects.yaml"),
  );
  const areaIds = new Set(site.researchAreas.map((area) => area.id));
  const strayProject = projects.find(
    (project) => project.area !== undefined && !areaIds.has(project.area),
  );
  if (strayProject) {
    throw new Error(
      `Project "${strayProject.id}" references unknown research area "${strayProject.area}"`,
    );
  }

  const personIds = new Set(people.map((person) => person.id));
  const missingPresenter = schedule.find((entry) => !personIds.has(entry.presenterId));

  if (missingPresenter) {
    throw new Error(
      `Schedule entry "${missingPresenter.id}" references unknown person "${missingPresenter.presenterId}"`,
    );
  }

  const publicationIds = new Set(publications.map((paper) => paper.id));
  for (const item of [...site.researchAreas, ...projects]) {
    const where = `"${item.id}"`;
    for (const id of item.members) {
      if (!personIds.has(id))
        throw new Error(`${where} lists unknown member "${id}" (see people.yaml)`);
    }
    for (const id of item.publications) {
      if (!publicationIds.has(id))
        throw new Error(
          `${where} lists unknown publication "${id}" (see publications.yaml)`,
        );
    }
  }

  validateNav(site.nav);

  return {
    site,
    datasets,
    people,
    professor,
    projects,
    publications: [...publications].sort((a, b) => (b.year ?? 0) - (a.year ?? 0)),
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
