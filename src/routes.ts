export const contentRoutes = [
  "/",
  "/research",
  "/people",
  "/publications",
  "/datasets",
  "/schedule",
  "/join",
  "/index",
] as const;

export function isDetailPathOf(route: string, normalizedPath: string): boolean {
  return route === "/datasets" && normalizedPath.startsWith("/datasets/");
}

export function isContentRoute(pathname: string): boolean {
  const normalized = pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
  return contentRoutes.some(
    (route) => normalized === route || isDetailPathOf(route, normalized),
  );
}
