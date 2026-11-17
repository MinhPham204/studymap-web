import DOMPurify from "dompurify";
import { API_BACKEND_CONFIG } from "../../constants/api-config";

export const COMMUNITY_IMAGE = /^\/storage\/file\/[0-9a-fA-F]{24}\/access$/;
export function sanitizeCommunityHtml(raw: string): string { return sanitizeWith(raw, true); }
/** Reply policy: same as posts (uploaded Community images only); the image count limit is enforced by the editor and the server. */
export function sanitizeCommunityReplyHtml(raw: string): string { return sanitizeWith(raw, true); }
export function communityReplyTextLength(raw: string): number {
    const doc = document.createElement("template");
    doc.innerHTML = sanitizeCommunityReplyHtml(raw);
    return (doc.content.textContent ?? "").length;
}
function sanitizeWith(raw: string, images: boolean): string {
    const input = document.createElement("template");
    input.innerHTML = raw;
    input.content.querySelectorAll("img").forEach(img => { if (!images || !validImage(img.getAttribute("src") ?? "")) img.remove(); });
    const purify = DOMPurify(window);
    purify.addHook("afterSanitizeAttributes", node => {
        const allowed = node.tagName === "IMG" ? ["src", "alt"] : node.tagName === "A" ? ["href"] : [];
        Array.from(node.attributes ?? []).forEach(attr => { if (!allowed.includes(attr.name)) node.removeAttribute(attr.name); });
        if (node.tagName === "IMG" && !validImage(node.getAttribute("src") ?? "")) node.remove();
        if (node.tagName === "A") {
            const href = node.getAttribute("href") ?? "";
            if (!/^https?:\/\/\S+$/i.test(href) || Array.from(href).some(char => char.charCodeAt(0) < 32)) {
                node.removeAttribute("href");
            } else {
                node.setAttribute("target", "_blank");
                node.setAttribute("rel", "noopener noreferrer");
            }
        }
    });
    return purify.sanitize(input.innerHTML, {
        ALLOWED_TAGS: ["p", "br", "strong", "em", "u", "ul", "ol", "li", "blockquote", "pre", "code", "a", ...(images ? ["img"] : [])],
        ALLOWED_ATTR: images ? ["href", "src", "alt"] : ["href"], ALLOW_DATA_ATTR: false, ALLOW_ARIA_ATTR: false,
    });
}
function validImage(src: string) { return COMMUNITY_IMAGE.exec(src)?.[0] === src; }
export function communityImageUrl(path: string): string {
    if (!validImage(path)) throw new Error("Invalid image path");
    return `${String(API_BACKEND_CONFIG.BASE_URL ?? "").replace(/\/$/, "")}${path}`;
}
export function communityRelativeImageSrc(src: string): string | null {
    if (validImage(src)) return src;
    const base = String(API_BACKEND_CONFIG.BASE_URL ?? "").replace(/\/$/, "");
    return base && src.startsWith(base) && validImage(src.slice(base.length)) ? src.slice(base.length) : null;
}
export function communitySubmitHtml(raw: string): string {
    const doc = document.createElement("template"); doc.innerHTML = raw;
    const base = String(API_BACKEND_CONFIG.BASE_URL ?? "").replace(/\/$/, "");
    doc.content.querySelectorAll("img").forEach(img => {
        const src = img.getAttribute("src") ?? "";
        if (base && src.startsWith(base) && validImage(src.slice(base.length))) img.setAttribute("src", src.slice(base.length));
    });
    return sanitizeCommunityHtml(doc.innerHTML);
}
export function communityDisplayHtml(raw: string): string {
    const doc = document.createElement("template");
    doc.innerHTML = sanitizeCommunityHtml(raw);
    doc.content.querySelectorAll("img").forEach(img => img.setAttribute("src", communityImageUrl(img.getAttribute("src") ?? "")));
    return doc.innerHTML;
}
export function communityTextLength(raw: string): number {
    const doc = document.createElement("template");
    doc.innerHTML = sanitizeCommunityHtml(raw);
    return (doc.content.textContent ?? "").length;
}
