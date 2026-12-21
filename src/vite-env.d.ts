/// <reference types="vite/client" />

/** The validated site content, built from content/*.yaml by vite.config.ts. */
declare module "virtual:rvl-content" {
  const content: unknown;
  export default content;
}
