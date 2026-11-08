import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { sanitizeSubmissionHtml } from "./sanitizeSubmissionHtml";

const render = (html: string) => {
  const host = document.createElement("div");
  host.innerHTML = sanitizeSubmissionHtml(html);
  return host;
};

describe("sanitizeSubmissionHtml", () => {
  it.each([
    ["script tag", "<p>a</p><script>window.__x=1</script>"],
    ["img onerror", '<img src=x onerror="window.__x=1">'],
    ["svg onload", '<svg onload="window.__x=1"><circle r="5"/></svg>'],
    ["iframe", '<iframe src="https://evil.example"></iframe>'],
    ["details ontoggle", '<details open ontoggle="window.__x=1"><summary>s</summary></details>'],
    ["inline event on allowed tag", '<p onclick="window.__x=1" onmouseover="window.__x=1">hi</p>'],
    ["style tag", "<style>body{display:none}</style><p>x</p>"],
  ])("removes %s so nothing executable or active remains", (_name, payload) => {
    const out = sanitizeSubmissionHtml(payload);
    expect(out).not.toMatch(/<script|<iframe|<svg|<style|<img|<details|\son\w+\s*=/i);
  });

  it("removes javascript: and data: links but keeps the link text", () => {
    const host = render('<a href="javascript:alert(1)">one</a><a href="data:text/html,<script>1</script>">two</a>');
    expect(host.textContent).toBe("onetwo");
    host.querySelectorAll("a").forEach((a) => expect(a.getAttribute("href") ?? "").not.toMatch(/^(javascript|data):/i));
  });

  it("removes form controls so a fake login form cannot be shown", () => {
    const host = render('<form action="https://evil.example"><input name="pw"><button>Login</button><textarea></textarea></form><p>ok</p>');
    expect(host.querySelector("form,input,button,textarea,select")).toBeNull();
    expect(host.textContent).toContain("ok");
  });

  it("drops style attributes other than text-align (no full-page overlays) but keeps alignment", () => {
    const host = render(
      '<p style="position:fixed;inset:0;background:red;z-index:99999">cover</p>' +
        '<p style="text-align: center">centered</p><p style="text-align:center;position:fixed">mixed</p>',
    );
    const [cover, centered, mixed] = Array.from(host.querySelectorAll("p"));
    expect(cover.getAttribute("style")).toBeNull();
    expect(centered.getAttribute("style")).toBe("text-align: center");
    expect(mixed.getAttribute("style")).toBeNull();
  });

  it("opens external links safely", () => {
    const a = render('<a href="https://example.org/x">go</a>').querySelector("a")!;
    expect(a.getAttribute("target")).toBe("_blank");
    expect(a.getAttribute("rel")).toContain("noopener");
    expect(a.getAttribute("rel")).toContain("noreferrer");
  });

  it("does not leak hooks to other DOMPurify users", async () => {
    sanitizeSubmissionHtml("<p>x</p>");
    const { default: DOMPurify } = await import("dompurify");
    const plain = DOMPurify.sanitize('<a href="https://example.org" target="_blank">x</a>', { ADD_ATTR: ["target"] });
    expect(plain).not.toContain("noopener"); // the shared instance was not modified
  });

  it("keeps everything the submission editor can produce", () => {
    const html =
      '<h2>Title</h2><p><strong>bold</strong> <em>it</em> <u>u</u> <s>s</s> <mark>m</mark> <code>c</code></p>' +
      "<ul><li>one</li><li>two</li></ul><ol><li>1</li></ol><blockquote>q</blockquote><pre>code</pre><hr>" +
      "<table><tbody><tr><th>h</th><td>d</td></tr></tbody></table>";
    const host = render(html);
    for (const sel of ["h2", "strong", "em", "u", "s", "mark", "code", "ul li", "ol li", "blockquote", "pre", "hr", "table th", "table td"]) {
      expect(host.querySelector(sel), sel).not.toBeNull();
    }
    expect(host.textContent).toContain("bold");
  });

  it.each([[null], [undefined], [""]])("returns an empty string for %s", (value) => {
    expect(sanitizeSubmissionHtml(value)).toBe("");
  });
});

describe("submission HTML render sites", () => {
  // Guard: the two places that show a student's text submission must never render it raw again.
  const files = [
    "src/features/assignment/components/SubmissionsList.tsx",
    "src/features/assignment/components/TextSubmission.tsx",
  ];
  it.each(files)("%s only uses dangerouslySetInnerHTML through sanitizeSubmissionHtml", (file) => {
    const source = readFileSync(resolve(process.cwd(), file), "utf8");
    const uses = source.match(/dangerouslySetInnerHTML=\{\{[^}]*\}\}/g) ?? [];
    expect(uses.length).toBeGreaterThan(0);
    uses.forEach((use) => expect(use).toContain("sanitizeSubmissionHtml("));
  });
});
