export const contentRoutes = [
  "/",
  "/research",
  "/projects",
  "/people",
  "/publications",
  "/datasets",
  "/schedule",
  "/join",
] as const;

const detailParents = ["/datasets", "/research", "/projects", "/people"];

export function isDetailPathOf(route: string, normalizedPath: string): boolean {
  return detailParents.includes(route) && normalizedPath.startsWith(`${route}/`);
}

export function isContentRoute(pathname: string): boolean {
  const normalized = pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
  return contentRoutes.some(
    (route) => normalized === route || isDetailPathOf(route, normalized),
  );
}
