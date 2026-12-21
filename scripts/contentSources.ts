/* The content/*.yaml files as text, for buildContent (build and checks only). */
import { readFileSync } from "node:fs";
import type { ContentSources } from "../src/content/buildContent";

export const contentDir = new URL("../content/", import.meta.url);

export function readContentSources(): ContentSources {
  const read = (file: string) => readFileSync(new URL(file, contentDir), "utf8");
  return {
    site: read("site.config.yaml"),
    people: read("people.yaml"),
    datasets: read("datasets.yaml"),
    publications: read("publications.yaml"),
    schedule: read("schedule.yaml"),
    projects: read("projects.yaml"),
    professor: read("professor.yaml"),
  };
}
