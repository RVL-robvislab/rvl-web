/*
 * Copy budget (README §3.1). Managed fields are found by rule, not by hand:
 * enumerating them meant every new key defaulted to unchecked, which is how a
 * `notFound.title` sentence and three `sampleNote` paragraphs slipped past.
 */
import { readFileSync } from "node:fs";
import yaml from "js-yaml";

/** A leaf is managed when its key ends in one of these, or it is nav copy. */
const MANAGED_KEY = /(title|label|eyebrow|note|intro|tagline|heading|summary)$/i;
const MANAGED_PATH = /^nav\[/;

/** Leaves that are content rather than chrome, and may be full sentences. */
const EXEMPT = [/^content\/site\.config\.yaml:researchAreas\[\d+\]\.summary$/];

type Leaf = { field: string; language: "zh" | "en"; value: string };

function isManaged(path: string, field: string): boolean {
  const key = path.replace(/\[\d+\]$/, "");
  if (EXEMPT.some((pattern) => pattern.test(field))) return false;
  const navLabel = MANAGED_PATH.test(path) && path.endsWith(".label");
  return MANAGED_KEY.test(key) || navLabel;
}

function walk(node: unknown, path: string, source: string, found: Leaf[]): void {
  if (node === null || typeof node !== "object") return;

  if (Array.isArray(node)) {
    node.forEach((item, index) => walk(item, `${path}[${index}]`, source, found));
    return;
  }

  const record = node as Record<string, unknown>;
  const keys = Object.keys(record);
  if (
    keys.length === 2 &&
    typeof record.zh === "string" &&
    typeof record.en === "string"
  ) {
    const field = `${source}:${path}`;
    if (isManaged(path, field)) {
      found.push({ field, language: "zh", value: record.zh });
      found.push({ field, language: "en", value: record.en });
    }
    return;
  }

  for (const [key, value] of Object.entries(record)) {
    const next = path ? `${path}.${key}` : key;
    if (typeof value === "string") {
      const field = `${source}:${next}`;
      if (isManaged(next, field)) {
        found.push({
          field,
          language: source.endsWith("zh.json") ? "zh" : "en",
          value,
        });
      }
      continue;
    }
    walk(value, next, source, found);
  }
}

const root = new URL("../", import.meta.url);
const sources: Array<{ name: string; data: unknown }> = [
  ...["site.config.yaml"].map((file) => ({
    name: `content/${file}`,
    data: yaml.load(readFileSync(new URL(`content/${file}`, root), "utf8")),
  })),
  ...(["zh", "en"] as const).map((language) => ({
    name: `src/i18n/locales/${language}.json`,
    data: JSON.parse(
      readFileSync(new URL(`src/i18n/locales/${language}.json`, root), "utf8"),
    ) as unknown,
  })),
];

const managed: Leaf[] = [];
for (const { name, data } of sources) walk(data, "", name, managed);

const errors: string[] = [];
for (const { field, language, value } of managed) {
  const where = `${field} (${language})`;
  if (language === "zh") {
    if (/[。！？!?]/u.test(value))
      errors.push(`${where} contains sentence punctuation`);
    if (/(^|[\s，、])(是|為)([\s，、]|$)/u.test(value))
      errors.push(`${where} contains a copular sentence`);
    if (Array.from(value).length > 12) errors.push(`${where} exceeds 12 characters`);
  } else {
    if (value.includes(".")) errors.push(`${where} contains a period`);
    if (/\b(is|are|was|were|be|been|has|have|does|do)\b/iu.test(value))
      errors.push(`${where} contains a finite verb`);
    if (value.trim().split(/\s+/u).length > 12)
      errors.push(`${where} exceeds 12 words`);
  }
}

if (errors.length > 0) {
  console.error(
    `Copy budget failed:\n${errors.map((error) => `- ${error}`).join("\n")}`,
  );
  process.exit(1);
}

console.log(`Copy budget passed (${managed.length} managed fields)`);
