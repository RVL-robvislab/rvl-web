import { readdirSync, readFileSync } from "node:fs";
import { extname, join, relative } from "node:path";

const root = new URL("../", import.meta.url);
const sourceRoot = new URL("../src/", import.meta.url);
const extensions = new Set([".css", ".ts", ".tsx"]);
const forbidden = [
  { label: "frame-loop API", pattern: /requestAnimationFrame\b/u },
  { label: "canvas element", pattern: /<canvas\b/iu },
  {
    label: "infinite CSS animation",
    pattern: /animation(?:-iteration-count)?\s*:[^;{}]*\binfinite\b/iu,
  },
];

/*
 * Easter eggs are exempt: the professor photo's right-click toys (spin, bounce,
 * billiards) need a frame loop, and each one only runs after a visitor picks it
 * from that menu — user-triggered, and stoppable from the same menu.
 */
const exempt = ["src/easterEggs/"];

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return extensions.has(extname(entry.name)) ? [path] : [];
  });
}

const errors: string[] = [];
for (const file of sourceFiles(sourceRoot.pathname)) {
  if (exempt.some((prefix) => relative(root.pathname, file).startsWith(prefix)))
    continue;
  const source = readFileSync(file, "utf8");
  for (const rule of forbidden) {
    if (rule.pattern.test(source)) {
      errors.push(`${relative(root.pathname, file)} contains ${rule.label}`);
    }
  }
}

if (errors.length > 0) {
  console.error(
    `Motion policy failed:\n${errors.map((error) => `- ${error}`).join("\n")}`,
  );
  process.exit(1);
}

console.log("Motion policy passed");
