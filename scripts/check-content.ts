/*
 * Content validation as a build step. `src/content/buildContent.ts` runs the
 * same zod schemas and cross-file rules the app runs, but the app only runs
 * them in a browser. Invalid content must fail before the bundle is written.
 */
import { readFileSync } from "node:fs";
import { buildContent } from "../src/content/buildContent";

const root = new URL("../content/", import.meta.url);
const read = (file: string) => readFileSync(new URL(file, root), "utf8");

try {
  const content = buildContent({
    site: read("site.config.yaml"),
    people: read("people.yaml"),
    datasets: read("datasets.yaml"),
    publications: read("publications.yaml"),
    schedule: read("schedule.yaml"),
    projects: read("projects.yaml"),
    professor: read("professor.yaml"),
  });
  console.log(`Content validation passed (${content.site.nav.length} nav items)`);
} catch (error) {
  console.error(
    `Content validation failed:\n${error instanceof Error ? error.message : String(error)}`,
  );
  process.exit(1);
}
