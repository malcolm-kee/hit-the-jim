// The single source of "now" for the domain. Isolated so timestamps/date stamping
// have one seam (and could later be made injectable for deterministic tests).

/** Epoch milliseconds. */
export function now(): number {
  return Date.now();
}

/** Today's local calendar day as `YYYY-MM-DD` (the Workout `date` stamp). */
export function today(): string {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}
