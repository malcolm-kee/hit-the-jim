// The single source of "now" for the domain. Isolated so timestamps/date stamping
// have one place that could later be made injectable for deterministic tests.

/** Epoch milliseconds. */
export function now(): number {
  return Date.now();
}

/** Formats a Date as its local calendar day (`YYYY-MM-DD`). */
export function formatLocalDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Today's local calendar day as `YYYY-MM-DD` (the Workout `date` stamp). */
export function today(date: Date = new Date()): string {
  return formatLocalDate(date);
}

/** Milliseconds remaining until the next local 12:00 AM midnight rollover. */
export function msUntilNextLocalMidnight(date: Date = new Date()): number {
  const nextMidnight = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + 1,
    0,
    0,
    0,
    0,
  );
  return Math.max(0, nextMidnight.getTime() - date.getTime());
}
