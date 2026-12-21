# CLAUDE.md

Guidance for Claude Code working in this repository.

## Project Overview

RVL (Robot Vision Lab) lab website. The v0.1.1 redesign (design B, showcase) was merged and has since evolved through PRs on `main` (detail pages, professor page, publications/patents/theses, a rolling meeting schedule, a rounded visual style, seasonal decorations and easter-egg mini-games). `main` is the only long-lived branch: work happens on short-lived feature branches merged via PR. Plans live in `planning/` (gitignored, local only).

## Commands

```
bun install
bun run dev            # vite dev server
bun run build          # prebuild runs lint:copy, lint:content, lint:motion, check:week, check:board, check:tetris, check:snake; then tsc -b && vite build
bun run lint           # eslint
bun run format         # prettier --write
bun run lint:copy      # copy budget for content/*.yaml + locales
bun run lint:content   # zod + cross-file validation of content/*.yaml
bun run lint:motion    # no rAF loops, canvas, or infinite animations in src/ (src/easterEggs/ exempt)
bun run check:week     # self-check for src/utils/week.ts date semantics
bun run check:board    # self-check for the leaderboard Functions against an in-memory KV
bun run check:tetris   # self-check for the Tetris rules (src/easterEggs/tetrisRules.ts)
bun run check:snake    # self-check for the first-person snake rules (src/easterEggs/snakeRules.ts)
```

## Tech Stack

Settled decisions — confirm with a human before deviating from any of these:

- Bun (runtime/package manager) + Vite (build)
- React 18 + TypeScript, React Router
- CSS Modules (`*.module.css`) per component — no Tailwind, no utility-class styling
- react-i18next for zh/en, copy in `src/i18n/locales/{zh,en}.json`
- zod schemas in `src/content/schema.ts` validate `content/*.yaml` at build time
- ESLint + Prettier
- Cloudflare Pages (static output), plus Pages Functions in `functions/api/` for the easter-egg leaderboards (Workers KV; without the binding they return 503 and scores stay in the browser)

## Content Lives in `content/`, Not `src/`

Data that changes often but carries no layout logic — members, publications, datasets, the weekly presentation schedule, contact info, nav — belongs in `content/*.yaml`, not hardcoded in `.tsx` components or prop defaults. `src/content/schema.ts` (zod) defines the shape; `src/content/buildContent.ts` validates it plus cross-file rules (schedule presenters exist, nav routes exist). A malformed entry must fail the build, not be silently coerced. Components consume only the validated output of `src/content/loadContent.ts`.

Non-engineers (lab assistants/students) update content by editing yaml and opening a PR. "Add a member" or "add a publication" is a yaml edit, not a component change. When changing `schema.ts`, check that all `content/*.yaml` files still conform.

Every list must render correctly with 0, 1, or many entries; optional fields that are missing are omitted from the UI, never shown as empty placeholders.

## Conventions

- **Language routing (settled)**: explicit path prefix `/zh/...` and `/en/...`; the URL is the only source of the render language. `nav[].route` in yaml stays language-agnostic; `useLocalizedPath` adds the prefix. Switching language keeps path + hash.
- **Bilingual fields** in `content/*.yaml` use a nested `{ zh: ..., en: ... }` shape.
- **Navigation**: conventional top header and normal vertical scrolling. No page-order/swipe/overscroll navigation (removed in v0.1.1).
- **Motion**: animations must be triggered by user action (navigation, hover, focus, expand). `lint:motion` enforces this; `prefers-reduced-motion` disables motion. `src/easterEggs/` is exempt: its games need frame loops but only start when a visitor opens them.
- **Dates**: "this week" is computed only via `src/utils/week.ts` (Asia/Taipei, Monday-start, evaluated in the browser). Schedule `weekOf` must be a Monday.
- **Styling**: each component/page pairs with a same-named `*.module.css`. Shared tokens (color, type scale, spacing, motion) live in `src/styles/`; reference them instead of hardcoding values.

## Verification

After UI-affecting changes, verify the result in an actual browser using the `agent-browser` CLI instead of relying on type-checks alone. Start the dev server, drive `agent-browser` against it to navigate/screenshot the affected page(s) in zh and en at desktop and 390px width, and check both the golden path and edge cases touched by the change. Report explicitly if this verification wasn't possible.

## Commits

Do not commit proactively — only commit when the user explicitly asks. When you do, format the subject line as `[type] description`, e.g. `[feat] add People page`, `[fix] correct schedule schema validation`, `[chore] update deps`.
