import { describe, expect, it } from "vitest";
import { formatUpdatedAgo, getProgressPercent } from "./roadmap-progress";

describe("getProgressPercent", () => {
  it("rounds done/total to a whole percentage", () => {
    expect(getProgressPercent({ done: 3, total: 8 })).toBe(38);
    expect(getProgressPercent({ done: 0, total: 8 })).toBe(0);
    expect(getProgressPercent({ done: 8, total: 8 })).toBe(100);
  });

  it("returns null when there is nothing to show", () => {
    expect(getProgressPercent(undefined)).toBeNull();
    expect(getProgressPercent(null)).toBeNull();
    expect(getProgressPercent({ done: 0, total: 0 })).toBeNull();
    expect(getProgressPercent({ done: Number.NaN, total: 4 })).toBeNull();
  });

  it("never exceeds 100 or goes below 0", () => {
    expect(getProgressPercent({ done: 12, total: 8 })).toBe(100);
    expect(getProgressPercent({ done: -2, total: 8 })).toBe(0);
  });
});

describe("formatUpdatedAgo", () => {
  const now = Date.parse("2026-11-12T12:00:00Z");
  const ago = (ms: number) => new Date(now - ms).toISOString();

  it("describes recent changes in minutes, hours and days", () => {
    expect(formatUpdatedAgo(ago(10_000), now)).toBe("Updated just now");
    expect(formatUpdatedAgo(ago(5 * 60_000), now)).toBe("Updated 5 minutes ago");
    expect(formatUpdatedAgo(ago(60 * 60_000), now)).toBe("Updated 1 hour ago");
    expect(formatUpdatedAgo(ago(3 * 3600_000), now)).toBe("Updated 3 hours ago");
    expect(formatUpdatedAgo(ago(2 * 86_400_000), now)).toBe("Updated 2 days ago");
    expect(formatUpdatedAgo(ago(86_400_000), now)).toBe("Updated 1 day ago");
  });

  it("switches to a date after a month", () => {
    expect(formatUpdatedAgo(ago(45 * 86_400_000), now)).toMatch(/^Updated \d{1,2} \w+ 2026$/);
  });

  it("returns null for missing or invalid values and treats future times as just now", () => {
    expect(formatUpdatedAgo(null, now)).toBeNull();
    expect(formatUpdatedAgo(undefined, now)).toBeNull();
    expect(formatUpdatedAgo("not a date", now)).toBeNull();
    expect(formatUpdatedAgo(new Date(now + 60_000).toISOString(), now)).toBe("Updated just now");
  });
});
