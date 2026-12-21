/*
 * Content validation as a build step: the zod schemas and cross-file rules in
 * src/content/buildContent.ts. The Vite build runs the same function (see
 * vite.config.ts); this gives a clear message before the bundle step starts.
 */
import { buildContent } from "../src/content/buildContent";
import { readContentSources } from "./contentSources";

try {
  const content = buildContent(readContentSources());
  console.log(`Content validation passed (${content.site.nav.length} nav items)`);
} catch (error) {
  console.error(
    `Content validation failed:\n${error instanceof Error ? error.message : String(error)}`,
  );
  process.exit(1);
}
