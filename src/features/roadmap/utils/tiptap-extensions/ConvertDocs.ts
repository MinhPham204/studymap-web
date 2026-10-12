import mammoth from "mammoth";
import { decode } from "html-entities";

export async function docxToHtml(file: File): Promise<string> {
  try {
    const arrayBuffer = await file.arrayBuffer();

    const options = {
      convertImage: mammoth.images.imgElement((element) =>
        element.read("base64").then((imageBuffer: string) => ({
          src: `data:${element.contentType};base64,${imageBuffer}`,
        }))
      ),
      styleMap: [
        "p[style-name='Title'] => h1:fresh",
        "p[style-name='Subtitle'] => h2:fresh",
      ],
    };

    const result = await mammoth.convertToHtml({ arrayBuffer }, options);

    return result.value;
  } catch (err) {
    console.error("docxToHtml error:", err);
    throw new Error("Failed to convert docx to HTML");
  }
}

export function normalizeHtml(rawHtml: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, "text/html");
  const body = doc.body;

  // h1 -> h6
  for (let i = 1; i <= 6; i++) {
    body.querySelectorAll(`h${i}`).forEach((node) => {
      const heading = doc.createElement(`h${i}`);
      heading.innerHTML = node.innerHTML;
      node.replaceWith(heading);
    });
  }

  // b -> strong
  body.querySelectorAll("b").forEach((node) => {
    const strong = doc.createElement("strong");
    strong.innerHTML = node.innerHTML;
    node.replaceWith(strong);
  });

  // i -> em
  body.querySelectorAll("i").forEach((node) => {
    const em = doc.createElement("em");
    em.innerHTML = node.innerHTML;
    node.replaceWith(em);
  });

  // u -> span[data-underline="true"]
  body.querySelectorAll("u").forEach((node) => {
    const span = doc.createElement("span");
    span.setAttribute("data-underline", "true");
    span.innerHTML = node.innerHTML;
    node.replaceWith(span);
  });

  // Tables -> wrapper to mark them for custom parsing if needed
  body.querySelectorAll("table").forEach((table) => {
    const wrapper = doc.createElement("div");
    wrapper.setAttribute("data-type", "docx-table");
    wrapper.innerHTML = table.outerHTML;
    table.replaceWith(wrapper);
  });

  // Ensure images have alt
  body.querySelectorAll("img").forEach((img, idx) => {
    if (!img.getAttribute("alt")) img.setAttribute("alt", `image-${idx + 1}`);
  });

  // Remove MS Office inline styles (mso-*), drop empty spans
  body.querySelectorAll("span").forEach((span) => {
    const style = span.getAttribute("style");
    if (style && style.includes("mso-")) span.removeAttribute("style");
    if (span.textContent?.trim() === "" && span.children.length === 0)
      span.remove();
  });

  // Decode HTML entities and wrap in container
  let normalized = decode(body.innerHTML);
  normalized = `<div class="tiptap-import">${normalized}</div>`;

  return normalized;
}

export async function docxToTiptapHtml(file: File): Promise<string> {
  const raw = await docxToHtml(file);
  return normalizeHtml(raw);
}
