/*
 * Copy budget (planning/v0.1.1 §2). Managed fields are found by key suffix,
 * so new keys are checked by default:
 * - LABEL keys (titles, nav) stay short noun phrases.
 * - SENTENCE keys may hold exactly one sentence — the page's one-line intro.
 */
import { readFileSync } from "node:fs";
import yaml from "js-yaml";

const LABEL_KEY = /(title|label|eyebrow|heading)$/i;
const SENTENCE_KEY = /(note|intro|tagline|summary)$/i;

type Kind = "label" | "sentence";
type Leaf = { field: string; kind: Kind; language: "zh" | "en"; value: string };

function kindOf(path: string): Kind | null {
  const key = path.replace(/\[\d+\]$/, "");
  if (LABEL_KEY.test(key)) return "label";
  if (SENTENCE_KEY.test(key)) return "sentence";
  return null;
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
    const kind = kindOf(path);
    if (kind) {
      found.push({ field, kind, language: "zh", value: record.zh });
      found.push({ field, kind, language: "en", value: record.en });
    }
    return;
  }

  for (const [key, value] of Object.entries(record)) {
    const next = path ? `${path}.${key}` : key;
    if (typeof value === "string") {
      const field = `${source}:${next}`;
      const kind = kindOf(next);
      if (kind) {
        found.push({
          field,
          kind,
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
  ...["site.config.yaml", "projects.yaml"].map((file) => ({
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
for (const { field, kind, language, value } of managed) {
  const where = `${field} (${language})`;
  if (kind === "sentence") {
    // One sentence: no terminal punctuation except possibly at the very end.
    const body = value.trim().replace(/[。.！!？?]$/u, "");
    if (/[。！？!?]|\.\s/u.test(body))
      errors.push(`${where} has more than one sentence`);
    const limit = language === "zh" ? 60 : 30;
    const size =
      language === "zh" ? Array.from(value).length : value.trim().split(/\s+/u).length;
    if (size > limit)
      errors.push(
        `${where} exceeds ${limit} ${language === "zh" ? "characters" : "words"}`,
      );
    continue;
  }
  if (language === "zh") {
    if (/[。！？!?]/u.test(value))
      errors.push(`${where} contains sentence punctuation`);
    if (Array.from(value).length > 12) errors.push(`${where} exceeds 12 characters`);
  } else {
    if (/[.!?]$/u.test(value.trim())) errors.push(`${where} ends like a sentence`);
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
