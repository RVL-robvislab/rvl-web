/**
 * Content files name public assets from the site root ("/media/x.jpg").
 * Resolve them against the deploy base so they still load under a sub-path ("/b/").
 * Absolute URLs (https://…, //cdn…) pass through untouched.
 */
export function asset(path: string): string {
  return path.startsWith("/") && !path.startsWith("//")
    ? `${import.meta.env.BASE_URL}${path.slice(1)}`
    : path;
}
