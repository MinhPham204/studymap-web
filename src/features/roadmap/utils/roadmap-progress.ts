import type { RoadmapProgress } from "../../../types/dto/roadmap.dto";

/** Whole-number percentage, or null when there is nothing to show (no data or no nodes). */
export function getProgressPercent(progress: RoadmapProgress | null | undefined): number | null {
  if (!progress || !Number.isFinite(progress.done) || !Number.isFinite(progress.total)) return null;
  if (progress.total <= 0) return null;
  const clamped = Math.min(Math.max(progress.done, 0), progress.total);
  return Math.round((clamped / progress.total) * 100);
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "Updated 2 days ago" style text, or null when the time is missing or not a valid date. */
export function formatUpdatedAgo(iso: string | null | undefined, now: number = Date.now()): string | null {
  if (!iso) return null;
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return null;

  const elapsed = Math.max(0, now - time);
  const plural = (value: number, unit: string) => `${value} ${unit}${value === 1 ? "" : "s"} ago`;
  if (elapsed < MINUTE) return "Updated just now";
  if (elapsed < HOUR) return `Updated ${plural(Math.floor(elapsed / MINUTE), "minute")}`;
  if (elapsed < DAY) return `Updated ${plural(Math.floor(elapsed / HOUR), "hour")}`;
  if (elapsed < 30 * DAY) return `Updated ${plural(Math.floor(elapsed / DAY), "day")}`;
  return `Updated ${new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;
}
