export function communityDate(value: string): Date | null {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?$/i.test(value)) return null;
    const year = Number(value.slice(0, 4)), month = Number(value.slice(5, 7)), day = Number(value.slice(8, 10));
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    if (month < 1 || month > 12 || day < 1 || day > days[month - 1] || Number(value.slice(11, 13)) > 23) return null;
    const date = new Date(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(value) ? value : `${value}Z`);
    return Number.isNaN(date.getTime()) ? null : date;
}
export function formatCommunityDate(value: string): string { return communityDate(value)?.toLocaleString() ?? "Unknown date"; }
export function replyLabel(count: number): string { return `${count} ${count === 1 ? "Reply" : "Replies"}`; }
export const DISCUSSIONS_URL = "/community?tab=discussions";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "2 hours ago" / "Yesterday" style text for list cards; the exact time stays available through formatCommunityDate. */
export function relativeCommunityTime(value: string, now: number = Date.now()): string {
    const date = communityDate(value);
    if (!date) return "Unknown date";
    const elapsed = Math.max(0, now - date.getTime());
    const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? "" : "s"} ago`;
    if (elapsed < MINUTE) return "Just now";
    if (elapsed < HOUR) return plural(Math.floor(elapsed / MINUTE), "minute");
    if (elapsed < DAY) return plural(Math.floor(elapsed / HOUR), "hour");
    if (elapsed < 2 * DAY) return "Yesterday";
    if (elapsed < 30 * DAY) return plural(Math.floor(elapsed / DAY), "day");
    return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function repliesText(count: number): string { return `${count} ${count === 1 ? "reply" : "replies"}`; }

/**
 * Plain-text preview of a post body. HTML bodies are parsed in an inert document (nothing is executed or loaded),
 * scripts and styles are dropped, and only text is returned, so the result is safe to render as a text node.
 */
export function communityExcerpt(body: string | null | undefined, format?: "PLAIN" | "HTML", max = 220): string {
    let text = body ?? "";
    if (format === "HTML") {
        const doc = new DOMParser().parseFromString(text, "text/html");
        doc.querySelectorAll("script,style,template,noscript").forEach(node => node.remove());
        doc.querySelectorAll("br").forEach(node => node.replaceWith(" "));
        doc.querySelectorAll("p,li,div,h1,h2,h3,h4,h5,h6,blockquote,pre,tr").forEach(node => node.append(" "));
        text = doc.body.textContent ?? "";
    }
    text = text.replace(/\s+/g, " ").trim();
    return text.length > max ? text.slice(0, max - 1).trimEnd() + "…" : text;
}
