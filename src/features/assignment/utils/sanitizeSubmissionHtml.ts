import DOMPurify from "dompurify";

/**
 * Submission text is rich text typed by a student and later shown to the teacher (and back to the student).
 * The backend stores it as sent, so it must be treated as untrusted at render time.
 *
 * Allow-list of what the submission editor (TipTap: StarterKit, Underline, Highlight, Link, TextAlign) can
 * produce, plus tables for pasted content. Everything else (script, iframe, form controls, style tags,
 * images, event handlers, javascript: URLs) is removed.
 */
const ALLOWED_TAGS = [
  "p", "br", "hr", "div", "span", "blockquote", "pre", "code",
  "strong", "b", "em", "i", "u", "s", "mark",
  "h1", "h2", "h3", "h4", "h5", "h6",
  "ul", "ol", "li", "a",
  "table", "thead", "tbody", "tr", "th", "td",
];
const ALLOWED_ATTR = ["href", "title", "style", "colspan", "rowspan"];
/** TextAlign is the only inline style the editor emits; anything else (position, z-index, background…) is dropped. */
const TEXT_ALIGN_ONLY = /^\s*text-align\s*:\s*(left|right|center|justify)\s*;?\s*$/i;

function restrictAttributes(node: Element) {
  const style = node.getAttribute?.("style");
  if (style !== null && style !== undefined && !TEXT_ALIGN_ONLY.test(style)) node.removeAttribute("style");
  if (node.tagName === "A" && node.hasAttribute("href")) {
    node.setAttribute("target", "_blank");
    node.setAttribute("rel", "noopener noreferrer nofollow");
  }
}

export function sanitizeSubmissionHtml(html: string | null | undefined): string {
  if (!html) return "";
  // A private instance keeps these hooks from affecting other DOMPurify users in the app.
  const purify = DOMPurify(window);
  purify.addHook("afterSanitizeAttributes", restrictAttributes);
  return purify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
}
