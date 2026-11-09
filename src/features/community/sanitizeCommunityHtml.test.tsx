import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { sanitizeCommunityHtml, communityDisplayHtml, communityTextLength } from "./sanitizeCommunityHtml";
import CommunityBody from "./components/CommunityBody";
vi.mock("../../constants/api-config", () => ({ API_BACKEND_CONFIG: { BASE_URL: "https://gateway.test" } }));
const image = "/storage/file/6aef5fbe02b495ed44bf8249/access";
const parse = (html: string) => new DOMParser().parseFromString(html, "text/html").body;
describe("Community HTML policy", () => {
    it.each([
        "<script>alert(1)</script>", "<img src=x onerror=alert(1)>",
        "<a href='javascript:alert(1)'>x</a>", "<a href='jav&#x61;script:alert(1)'>x</a>",
        "<p style='color:red' class=x onclick='bad()'>x</p>", "<iframe src=x></iframe>",
        "<svg><a onload='bad()'>x</a></svg>",
        "<math><mtext><table><mglyph><style><!--</style><img title='--><img src=x onerror=alert(1)>'>",
    ])("cleans payload and reparsed output: %s", raw => {
        const clean = sanitizeCommunityHtml(`<p>Safe</p>${raw}`);
        const body = parse(clean);
        expect(body.querySelector("script,style,iframe,svg,math,[onerror],[onload],[onclick],[style],[class]")).toBeNull();
        expect(body.querySelector("a[href^='javascript:']")).toBeNull();
        expect(sanitizeCommunityHtml(clean)).toBe(clean);
    });
    it.each([
        "/storage/file/550e8400-e29b-41d4-a716-446655440000/access", `${image}?x=1`, `${image}#x`,
        "/storage/file/../6aef5fbe02b495ed44bf8249/access", `https://evil.test${image}`,
        `https://gateway.test${image}`, "data:image/png;base64,AA", `//evil.test${image}`, `${image}\n`,
    ])("rejects src %s", src => expect(parse(sanitizeCommunityHtml(`<p>x</p><img src="${src}">`)).querySelector("img")).toBeNull());
    it("retains relative ObjectId image and uses gateway only after sanitize", () => {
        const raw = `<p>x</p><img src="${image}" alt="x" onerror="bad()">`;
        expect(parse(sanitizeCommunityHtml(raw)).querySelector("img")?.getAttribute("src")).toBe(image);
        expect(parse(communityDisplayHtml(raw)).querySelector("img")?.getAttribute("src")).toBe(`https://gateway.test${image}`);
    });
    it("enforces link attributes and tag-specific attribute rules", () => {
        const body = parse(sanitizeCommunityHtml(`<p src="${image}">x</p><a src="${image}" href="https://example.test">Link</a>`));
        expect(body.querySelector("a")?.getAttribute("target")).toBe("_blank");
        expect(body.querySelector("a")?.getAttribute("rel")).toBe("noopener noreferrer");
        expect(body.querySelector("[src]")).toBeNull();
    });
    it("counts decoded UTF-16 text without block-layout separators", () => expect(communityTextLength("<p>A&amp;😀</p><ul><li>B</li></ul><br>")).toBe(5));
    it("renders PLAIN literally without executing or interpreting markup", () => {
        const raw = "<strong>Text</strong><img src=x onerror=alert(1)>";
        const { container } = render(<CommunityBody body={raw} bodyFormat="PLAIN" />);
        expect(screen.getByText(raw)).toBeTruthy();expect(container.querySelector("img,strong")).toBeNull();
    });
    it("renders HTML only through sanitizer", () => {
        const { container } = render(<CommunityBody body="<strong>Text</strong><script>bad()</script>" bodyFormat="HTML" />);
        expect(container.querySelector("strong")?.textContent).toBe("Text");expect(container.querySelector("script")).toBeNull();
    });
});
