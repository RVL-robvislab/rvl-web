/* "2024-08" → "2024/08". */
function formatMonth(value: string): string {
  return value.replace("-", "/");
}

/*
 * A project's period for display: "2024/08 – 2025/07", or
 * "2024/08 – 至今" when there is no end. Undefined without a start.
 */
export function formatPeriod(
  start: string | undefined,
  end: string | undefined,
  ongoing: string,
): string | undefined {
  if (!start) return undefined;
  return `${formatMonth(start)} – ${end ? formatMonth(end) : ongoing}`;
}

/*
 * A project is ongoing until its end month has passed; no `end` means it is
 * still running. `today` is injectable for tests.
 */
export function isOngoing(end: string | undefined, today = new Date()): boolean {
  if (!end) return true;
  const thisMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  return end >= thisMonth;
}
