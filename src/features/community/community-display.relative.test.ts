import { describe, expect, it } from "vitest";
import { communityExcerpt, relativeCommunityTime, repliesText } from "./community-display";

describe("relativeCommunityTime", () => {
    const now = Date.parse("2026-11-13T12:00:00Z");
    const ago = (ms: number) => new Date(now - ms).toISOString();

    it("uses minutes, hours, yesterday and days", () => {
        expect(relativeCommunityTime(ago(20_000), now)).toBe("Just now");
        expect(relativeCommunityTime(ago(60_000), now)).toBe("1 minute ago");
        expect(relativeCommunityTime(ago(5 * 60_000), now)).toBe("5 minutes ago");
        expect(relativeCommunityTime(ago(3 * 3_600_000), now)).toBe("3 hours ago");
        expect(relativeCommunityTime(ago(30 * 3_600_000), now)).toBe("Yesterday");
        expect(relativeCommunityTime(ago(5 * 86_400_000), now)).toBe("5 days ago");
    });

    it("switches to a date after a month and handles bad or future values", () => {
        expect(relativeCommunityTime(ago(45 * 86_400_000), now)).toMatch(/^\d{1,2} \w+ 2026$/);
        expect(relativeCommunityTime("not a date", now)).toBe("Unknown date");
        expect(relativeCommunityTime("", now)).toBe("Unknown date");
        expect(relativeCommunityTime(new Date(now + 60_000).toISOString(), now)).toBe("Just now");
    });
});

describe("repliesText", () => {
    it("pluralises", () => {
        expect(repliesText(0)).toBe("0 replies");
        expect(repliesText(1)).toBe("1 reply");
        expect(repliesText(8)).toBe("8 replies");
    });
});

describe("communityExcerpt", () => {
    it("collapses whitespace in plain text and truncates with an ellipsis", () => {
        expect(communityExcerpt("  Hello\n\n world  ", "PLAIN")).toBe("Hello world");
        const long = "a".repeat(300);
        const excerpt = communityExcerpt(long, "PLAIN", 50);
        expect(excerpt).toHaveLength(50);
        expect(excerpt.endsWith("…")).toBe(true);
    });

    it("keeps only the text of HTML bodies with spaces between blocks", () => {
        const html = "<p>First paragraph</p><ul><li>One</li><li>Two</li></ul><p>Line<br>break</p>";
        expect(communityExcerpt(html, "HTML")).toBe("First paragraph One Two Line break");
    });

    it("drops scripts, styles and markup instead of rendering them", () => {
        const html = '<p>Safe</p><script>alert(1)</script><style>p{}</style><img src="x" onerror="bad()"><b>bold</b>';
        const text = communityExcerpt(html, "HTML");
        expect(text).toBe("Safe bold");
        expect(text).not.toMatch(/alert|onerror|<|>/);
    });

    it("does not parse markup in plain bodies and tolerates missing bodies", () => {
        expect(communityExcerpt("<b>not bold</b>", "PLAIN")).toBe("<b>not bold</b>");
        expect(communityExcerpt(undefined)).toBe("");
        expect(communityExcerpt(null, "HTML")).toBe("");
    });
});
