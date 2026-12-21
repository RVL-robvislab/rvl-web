import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { buildContent } from "./src/content/buildContent";
import { contentDir, readContentSources } from "./scripts/contentSources";

/*
 * content/*.yaml → validated JSON at build time, as the module
 * "virtual:rvl-content". The browser gets plain data: no yaml parser, no zod,
 * no validation work on every visit. Invalid content fails the build (and shows
 * Vite's error overlay in dev). Editing a yaml file in dev reloads the page.
 */
function content(): Plugin {
  const id = "virtual:rvl-content";
  const resolved = `\0${id}`;
  const dir = fileURLToPath(contentDir);
  return {
    name: "rvl-content",
    resolveId: (source) => (source === id ? resolved : undefined),
    load(loadId) {
      if (loadId !== resolved) return;
      return `export default ${JSON.stringify(buildContent(readContentSources()))};`;
    },
    async handleHotUpdate({ file, server }) {
      if (!file.startsWith(dir) || !file.endsWith(".yaml")) return;
      const module = server.moduleGraph.getModuleById(resolved);
      // reloadModule re-stamps the importers too, so the browser can't reuse a
      // cached copy of the old content.
      if (module) await server.reloadModule(module);
      return [];
    },
  };
}

export default defineConfig({
  plugins: [react(), content()],
  build: {
    target: "es2022",
  },
});
