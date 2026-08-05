# CLAUDE.md

Guidance for Claude Code working in this repository.

## Project Overview

RVL (Robot Vision Lab) lab website rebuild. Currently at the **v0.1.0 planning/scaffolding stage** — `src/`, `content/`, `package.json` and other implementation files do not exist yet. There are no build/lint/test commands to run until scaffolding lands; check a file exists before assuming a command works.

## Tech Stack

Settled decisions — confirm with a human before deviating from any of these:

- Bun (runtime/package manager) + Vite (build)
- React 18 + TypeScript, React Router
- CSS Modules (`*.module.css`) per component — no Tailwind, no utility-class styling
- react-i18next for zh/en, copy in `src/i18n/locales/{zh,en}`
- zod schemas in `src/content/schema.ts` validate `content/*.yaml` at build time
- ESLint + Prettier
- Cloudflare Pages (static output)

## Directory Structure

```
rvl-web/
├── assets/           # brand assets (logo, etc.)
├── public/           # static files
├── content/          # config-driven content, editable without touching src/
│   ├── site.config.yaml
│   ├── people.yaml
│   ├── publications.yaml
│   ├── datasets.yaml
│   └── schedule.yaml
└── src/
    ├── pages/{Home,Research,People,Publications,Schedule,Join}/
    ├── components/
    ├── content/{schema.ts, loadContent.ts}
    ├── i18n/
    └── styles/
```

## Content Lives in `content/`, Not `src/`

Data that changes often but carries no layout logic — members, publications, datasets, the weekly presentation schedule, contact info, nav copy — belongs in `content/*.yaml`, not hardcoded in `.tsx` components or component prop defaults. `src/content/schema.ts` (zod) defines the shape and validates at build time; a malformed yaml entry should fail the build, not be silently coerced. Components consume only the validated, typed output of `loadContent.ts`.

This lets non-engineers (lab assistants/students) update content by editing yaml and opening a PR, without touching `src/`. If a request is really "add a member" or "add a publication," the fix is a yaml edit, not a component change. When changing `schema.ts`, check that all `content/*.yaml` files still conform.

## Conventions

- **i18n**: bilingual fields in `content/*.yaml` use a nested `{ zh: ..., en: ... }` shape, not separate all-zh/all-en files. Language-routing mechanism (`/:lang(zh|en)?/...` vs. localStorage) isn't decided yet — ask before picking one.
- **Styling**: each component/page pairs with a same-named `*.module.css`. Shared tokens (color, type scale, spacing) live in `src/styles/`; reference them instead of hardcoding values.

## Verification

After UI-affecting changes, verify the result in an actual browser using the `agent-browser` CLI (installed via `cargo` first or run ad hoc with `bunx`) instead of relying on type-checks alone. Start the dev server, drive `agent-browser` against it to navigate/screenshot the affected page(s), and check both the golden path and any edge cases touched by the change. Report explicitly if this verification wasn't possible.

## Commits

Do not commit proactively — only commit when the user explicitly asks. When you do, format the subject line as `[type] description`, e.g. `[feat] add People page`, `[fix] correct schedule schema validation`, `[chore] update deps`.
