# RVL — Robot Vision Lab Website

The official website for the Robot Vision Lab (RVL), a research lab working at the
intersection of computer vision, robot perception, and embodied intelligence. The site
introduces the lab's research, members, publications, datasets, and weekly schedule, in both
Chinese and English.

## How to build

```bash
bun install      # install dependencies
bun run dev      # start the dev server
bun run build    # type-check and build for production
bun run preview  # preview the production build locally
```

## About This Repository

This repo holds the source for the lab website, built as a bilingual, content-driven
static site so that lab members can update people, publications, and schedule info by
editing config files rather than code. Deployment target is Cloudflare Pages.

For contributor-facing details — tech stack, directory layout, content conventions — see
[CLAUDE.md](./CLAUDE.md).
