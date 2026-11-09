import { expect, it } from "vitest";
import { communityDate, formatCommunityDate, replyLabel } from "./community-display";
it("interprets offsetless timestamp as UTC", () => expect(communityDate("2026-11-07T08:10:51.538")?.toISOString()).toBe("2026-11-07T08:10:51.538Z"));
it("preserves Z and offset", () => { expect(communityDate("2026-11-07T08:10:51Z")?.toISOString()).toBe("2026-11-07T08:10:51.000Z"); expect(communityDate("2026-11-07T15:10:51+07:00")?.toISOString()).toBe("2026-11-07T08:10:51.000Z"); });
it("invalid values show Unknown date", () => { expect(formatCommunityDate("bad")).toBe("Unknown date"); expect(formatCommunityDate("2026-99-99T88:88:88")).toBe("Unknown date");expect(formatCommunityDate("2026-02-31T10:00:00")).toBe("Unknown date"); });
it("uses browser locale and pluralizes replies", () => { const raw="2026-11-07T08:10:51.538";expect(formatCommunityDate(raw)).toBe(new Date(raw+"Z").toLocaleString());expect(replyLabel(1)).toBe("1 Reply");expect(replyLabel(0)).toBe("0 Replies");expect(replyLabel(2)).toBe("2 Replies"); });
