// Join rules enforced by the API (backend PRs 9266/9267).
// See docs/backend/admin-billing/07-latest-changes.md

/**
 * Completed missions (across all paths) needed to join a challenge or a
 * collaboration role. The API always uses 5; the collaboration
 * `requiredMissions` field is not checked, so don't use it.
 */
export const REQUIRED_MISSIONS = 5;

/** Missions still needed; 0 when the count isn't known yet. */
export const missionsLeft = (completed: number | undefined | null): number =>
  completed === undefined || completed === null
    ? 0
    : Math.max(0, REQUIRED_MISSIONS - completed);

export const missionsLeftLabel = (left: number): string =>
  `Complete ${left} more mission${left === 1 ? "" : "s"} to unlock`;

const HAS_ZONE = /(?:[zZ]|[+-]\d{2}:?\d{2})$/;

/**
 * The API sends date-times as Riyadh wall-clock time (UTC+3 all year) with no
 * zone. `new Date(value)` would read them as the browser's local time, so add
 * the offset to get the right instant in any time zone.
 */
export const fromRiyadhTime = (apiDate: string): Date =>
  new Date(HAS_ZONE.test(apiDate) ? apiDate : `${apiDate}+03:00`);
