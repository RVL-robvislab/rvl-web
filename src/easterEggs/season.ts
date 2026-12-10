/*
 * Christmas decorations (the welcome snow, the professor's Santa hat) only show
 * in December, in Taiwan time. Add `?xmas` to any page URL to see them in
 * another month.
 */
export function isChristmasSeason(now = new Date()) {
  try {
    if (new URLSearchParams(window.location.search).has("xmas")) return true;
  } catch {
    // No window (tests): go by the date alone.
  }
  const month = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Taipei",
    month: "numeric",
  }).format(now);
  return month === "12";
}
