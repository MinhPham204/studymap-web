export type ReadingManifestBlock = {
  blockIndex: number;
  type: string;
  textFingerprint: string;
  requiredMillis: number;
};

export type ReadingUnit = {
  block: ReadingManifestBlock;
  observe: Element;
  getRects: () => DOMRect[];
  ready: () => boolean;
  image?: HTMLImageElement;
  heading?: string;
  headingKey?: string;
  label?: string;
};

export type ReadingManifestDiagnostic = {
  result: 'MATCH' | 'MISMATCH';
  reason: 'NONE' | 'BLOCK_COUNT' | 'BLOCK_INDEX' | 'BLOCK_TYPE' | 'FINGERPRINT';
  expectedCount: number;
  actualCount: number;
  firstMismatch: null | {
    index: number;
    expectedBlockIndex: number | null;
    expectedType: string | null;
    actualType: string | null;
    expectedFingerprint: string | null;
    actualFingerprint: string | null;
    requiredMillis: number | null;
  };
};

type TextSpan = { node: Text; start: number; end: number; globalStart: number; globalEnd: number };
type TextGeometry = { text: string; rects: (start: number, end: number) => DOMRect[] };
type Candidate = { type: string; fingerprint: string; observe: Element; getRects: () => DOMRect[]; ready: () => boolean; image?: HTMLImageElement; label?: string };

const WORD = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
const TAG_TYPE: Record<string, string> = {
  h1: "heading", h2: "heading", h3: "heading", h4: "heading", h5: "heading", h6: "heading",
  p: "paragraph", ul: "list", ol: "list", table: "table", pre: "code", blockquote: "blockquote",
};

export function normalizeVisibleText(value: string) {
  return value.replace(/\u00a0/g, " ").normalize("NFC").replace(/[\s\p{Z}]+/gu, " ").trim();
}

export async function textFingerprint(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function visibleText(element: Element) {
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("br").forEach((br) => br.before(document.createTextNode(" ")));
  return clone.textContent ?? "";
}

function textGeometry(element: Element): TextGeometry {
  const spans: TextSpan[] = [];
  let text = "";
  const visit = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const value = node.textContent ?? "";
      spans.push({ node: node as Text, start: 0, end: value.length, globalStart: text.length, globalEnd: text.length + value.length });
      text += value;
      return;
    }
    if (node instanceof Element && node.tagName === "BR") {
      text += " ";
      return;
    }
    node.childNodes.forEach(visit);
  };
  visit(element);

  return {
    text,
    rects(start, end) {
      const parts = spans.filter((span) => span.globalEnd > start && span.globalStart < end);
      if (!parts.length) return [];
      const range = document.createRange();
      const first = parts[0];
      const last = parts[parts.length - 1];
      range.setStart(first.node, Math.max(first.start, start - first.globalStart));
      range.setEnd(last.node, Math.min(last.end, end - last.globalStart));
      return Array.from(range.getClientRects());
    },
  };
}

function splitTextRanges(element: Element, maxWords = 120) {
  const geometry = textGeometry(element);
  const text = normalizeVisibleText(geometry.text);
  const wordMatches = [...text.matchAll(WORD)];
  if (!wordMatches.length) return [];
  // Match offsets in the raw DOM text, including source whitespace between words.
  const rawMatches = [...geometry.text.normalize("NFC").matchAll(WORD)];
  if (rawMatches.length !== wordMatches.length) return [];
  const result: Array<{ text: string; rects: () => DOMRect[] }> = [];
  for (let start = 0; start < rawMatches.length; start += maxWords) {
    const endIndex = Math.min(start + maxWords, rawMatches.length) - 1;
    const first = rawMatches[start];
    const last = rawMatches[endIndex];
    if (first.index == null) continue;
    const end = (last.index ?? 0) + last[0].length;
    const words = rawMatches.slice(start, endIndex + 1).map((match) => match[0]).join(" ");
    result.push({ text: words, rects: () => geometry.rects(first.index!, end) });
  }
  return result;
}

function elementRects(element: Element): DOMRect[] {
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 ? [rect] : [];
}

function rowsOrItemsRects(elements: Element[]): DOMRect[] {
  return elements.flatMap(elementRects);
}

function group<T>(values: T[], size: number) {
  const groups: T[][] = [];
  for (let index = 0; index < values.length; index += size) groups.push(values.slice(index, index + size));
  return groups;
}

async function unitsForElement(element: Element): Promise<Candidate[]> {
  const tag = element.tagName.toLowerCase();
  if (element.matches("[data-image-wrap], figure") && element.querySelector("img")) {
    const image = element.querySelector("img")!;
    const fingerprint = await textFingerprint(`image\n${image.getAttribute("src") ?? ""}\n${normalizeVisibleText(image.getAttribute("alt") ?? "")}`);
    return [{ type: "image", fingerprint, observe: element, image, label: normalizeVisibleText(image.getAttribute("alt") ?? "") || "Image", getRects: () => elementRects(image),
      ready: () => image.complete && image.naturalWidth > 0 && elementRects(image).length > 0 }];
  }
  if (element.matches("[data-video-wrap='true']") && element.querySelector("video")) {
    const video = element.querySelector("video")!;
    const source = video.getAttribute("src") ?? "";
    const fingerprint = await textFingerprint(`video\ntrue\n${source}`);
    return [{ type: "embed", fingerprint, observe: element, label: "Embedded video", getRects: () => elementRects(video), ready: () => video.readyState >= 1 && elementRects(video).length > 0 }];
  }
  if (tag === "iframe") {
    const iframe = element as HTMLIFrameElement;
    const source = iframe.getAttribute("src") ?? "";
    const host = (() => { try { return new URL(source, window.location.origin).hostname.toLowerCase(); } catch { return ""; } })();
    if (!((host === "youtube.com" || host === "www.youtube.com" || host === "youtube-nocookie.com"
      || host === "www.youtube-nocookie.com") && new URL(source, window.location.origin).pathname.startsWith("/embed/"))) return [];
    const fingerprint = await textFingerprint(`iframe\n${source}`);
    let loaded = iframe.dataset.readingReady === "true";
    iframe.addEventListener("load", () => { loaded = true; iframe.dataset.readingReady = "true"; }, { once: true });
    return [{ type: "embed", fingerprint, observe: element, label: "Embedded content", getRects: () => elementRects(iframe), ready: () => loaded && elementRects(iframe).length > 0 }];
  }
  if (tag === "img") {
    const image = element as HTMLImageElement;
    const fingerprint = await textFingerprint(`image\n${image.getAttribute("src") ?? ""}\n${normalizeVisibleText(image.getAttribute("alt") ?? "")}`);
    return [{ type: "image", fingerprint, observe: image, image, label: normalizeVisibleText(image.getAttribute("alt") ?? "") || "Image", getRects: () => elementRects(image),
      ready: () => image.complete && image.naturalWidth > 0 && elementRects(image).length > 0 }];
  }
  if (tag === "ul" || tag === "ol") {
    const items = Array.from(element.children).filter((child) => child.tagName.toLowerCase() === "li");
    const units = (await Promise.all(group(items, 5).map(async (itemsInGroup): Promise<Candidate | null> => {
      const text = normalizeVisibleText(itemsInGroup.map(visibleText).join(" "));
      return text ? { type: "list", fingerprint: await textFingerprint(text), label: text.slice(0, 90),
        observe: element, getRects: () => rowsOrItemsRects(itemsInGroup), ready: () => itemsInGroup.every((item) => elementRects(item).length > 0) } : null;
    }))).filter((unit): unit is Candidate => unit !== null);
    return units;
  }
  if (tag === "table") {
    let rows = Array.from(element.querySelectorAll(":scope > tbody > tr"));
    if (!rows.length) rows = Array.from(element.children).filter((child) => child.tagName.toLowerCase() === "tr");
    if (rows[0]?.querySelector("th")) rows = rows.slice(1);
    const units = (await Promise.all(group(rows, 10).map(async (rowsInGroup): Promise<Candidate | null> => {
      const text = normalizeVisibleText(rowsInGroup.map((row) => Array.from(row.children).map(visibleText).join(" ")).join(" "));
      return text ? { type: "table", fingerprint: await textFingerprint(text), label: text.slice(0, 90),
        observe: element, getRects: () => rowsOrItemsRects(rowsInGroup), ready: () => rowsInGroup.every((row) => elementRects(row).length > 0) } : null;
    }))).filter((unit): unit is Candidate => unit !== null);
    return units;
  }
  if (tag === "pre") {
    const geometry = textGeometry(element);
    const lines = geometry.text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
    let lineOffset = 0;
    const result = [];
    for (const lineGroup of group(lines, 20)) {
      const start = lineOffset;
      const end = start + lineGroup.join("\n").length;
      lineOffset = end + 1;
      const text = normalizeVisibleText(lineGroup.join("\n"));
      if (text) result.push({ type: "code", fingerprint: await textFingerprint(text), label: text.slice(0, 90), observe: element,
        getRects: () => geometry.rects(start, end), ready: () => elementRects(element).length > 0 });
    }
    return result;
  }
  if (tag === "blockquote") {
    const paragraphs = Array.from(element.children).filter((child) => child.tagName.toLowerCase() === "p");
    const items = paragraphs.length ? paragraphs : [element];
    const result = [];
    for (const paragraph of items) {
      const chunks = splitTextRanges(paragraph, 120);
      for (const chunk of chunks) result.push({ type: "blockquote", fingerprint: await textFingerprint(chunk.text), label: chunk.text.slice(0, 90), observe: paragraph,
        getRects: chunk.rects, ready: () => elementRects(paragraph).length > 0 });
    }
    return result;
  }
  if (/^h[1-6]$/.test(tag)) {
    const geometry = textGeometry(element);
    const text = normalizeVisibleText(geometry.text);
    if (!text) return [];
    return [{ type: "heading", fingerprint: await textFingerprint(text), label: text.slice(0, 90), observe: element,
      getRects: () => geometry.rects(0, geometry.text.length), ready: () => elementRects(element).length > 0 }];
  }
  if (TAG_TYPE[tag]) {
    const chunks = splitTextRanges(element, 120);
    const type = tag === "p" && element.parentElement?.closest("blockquote")
      ? "blockquote"
      : TAG_TYPE[tag];
    const result = [];
    for (const chunk of chunks) result.push({ type, fingerprint: await textFingerprint(chunk.text), label: chunk.text.slice(0, 90), observe: element, getRects: chunk.rects,
      ready: () => elementRects(element).length > 0 });
    return result;
  }
  return [];
}

function isNestedInTrackedContainer(element: Element) {
  const parent = element.parentElement?.closest("h1,h2,h3,h4,h5,h6,p,ul,ol,table,pre,blockquote,[data-image-wrap],figure,[data-video-wrap='true']");
  if (!parent) return false;
  if (parent.matches("figure,[data-image-wrap]") && !parent.querySelector("img")) return false;
  if (parent.matches("[data-video-wrap='true']") && !parent.querySelector("video")) return false;
  return true;
}

export async function mapReadingManifest(
  root: HTMLElement,
  manifest: ReadingManifestBlock[],
  report?: (diagnostic: ReadingManifestDiagnostic) => void,
): Promise<ReadingUnit[] | null> {
  const selector = "h1,h2,h3,h4,h5,h6,p,ul,ol,img,[data-image-wrap],figure,table,pre,blockquote,iframe,[data-video-wrap='true']";
  const elements = Array.from(root.querySelectorAll(selector)).filter((element) => !isNestedInTrackedContainer(element));
  const actual: Candidate[] = [];
  for (const element of elements) actual.push(...await unitsForElement(element));
  const mapped: ReadingUnit[] = [];
  const headings = Array.from(root.querySelectorAll('h1,h2,h3,h4,h5,h6'));
  const elementPositions = new Map(elements.map((element, index) => [element, index]));
  let headingIndex = 0;
  let activeHeading: Element | null = null;
  const sharedLength = Math.min(actual.length, manifest.length);
  for (let index = 0; index < sharedLength; index++) {
    const expected = manifest[index];
    const candidate = actual[index];
    const reason = expected.blockIndex !== index ? 'BLOCK_INDEX'
      : expected.type !== candidate.type ? 'BLOCK_TYPE'
        : expected.textFingerprint !== candidate.fingerprint ? 'FINGERPRINT' : null;
    if (reason) {
      report?.({
        result: 'MISMATCH', reason, expectedCount: manifest.length, actualCount: actual.length,
        firstMismatch: {
          index,
          expectedBlockIndex: expected.blockIndex,
          expectedType: expected.type,
          actualType: candidate.type,
          expectedFingerprint: expected.textFingerprint,
          actualFingerprint: candidate.fingerprint,
          requiredMillis: expected.requiredMillis,
        },
      });
      return null;
    }
    const targetPosition = elementPositions.get(candidate.observe) ?? -1;
    while (headingIndex < headings.length && (elementPositions.get(headings[headingIndex]) ?? Number.MAX_SAFE_INTEGER) <= targetPosition) {
      activeHeading = headings[headingIndex++];
    }
    const labelSource = candidate.observe.textContent?.replace(/\s+/g, ' ').trim() ?? '';
    mapped.push({ block: expected, observe: candidate.observe, getRects: candidate.getRects, ready: candidate.ready,
      image: candidate.image, heading: activeHeading?.textContent?.replace(/\s+/g, ' ').trim() || undefined,
      headingKey: activeHeading ? String(elementPositions.get(activeHeading)) : undefined,
      label: candidate.label || labelSource.slice(0, 90) || expected.type });
  }
  if (actual.length !== manifest.length) {
    const index = sharedLength;
    const expected = manifest[index];
    const candidate = actual[index];
    report?.({
      result: 'MISMATCH', reason: 'BLOCK_COUNT', expectedCount: manifest.length, actualCount: actual.length,
      firstMismatch: {
        index,
        expectedBlockIndex: expected?.blockIndex ?? null,
        expectedType: expected?.type ?? null,
        actualType: candidate?.type ?? null,
        expectedFingerprint: expected?.textFingerprint ?? null,
        actualFingerprint: candidate?.fingerprint ?? null,
        requiredMillis: expected?.requiredMillis ?? null,
      },
    });
    return null;
  }
  report?.({ result: 'MATCH', reason: 'NONE', expectedCount: manifest.length, actualCount: actual.length, firstMismatch: null });
  return mapped;
}

function intersectRects(rect: DOMRect, clip: DOMRect) {
  const left = Math.max(rect.left, clip.left);
  const top = Math.max(rect.top, clip.top);
  const right = Math.min(rect.right, clip.right);
  const bottom = Math.min(rect.bottom, clip.bottom);
  return new DOMRect(left, top, Math.max(0, right - left), Math.max(0, bottom - top));
}

export function visibleFractions(unit: ReadingUnit, container: HTMLElement): number[] {
  const box = container.getBoundingClientRect();
  const clips = [new DOMRect(box.left + container.clientLeft, box.top + container.clientTop,
    container.clientWidth, container.clientHeight)];
  let ancestor = unit.observe.parentElement;
  while (ancestor && ancestor !== container) {
    const style = window.getComputedStyle(ancestor);
    if ([style.overflow, style.overflowX, style.overflowY].some((value) =>
      value === 'auto' || value === 'scroll' || value === 'hidden' || value === 'clip')) {
      const rect = ancestor.getBoundingClientRect();
      clips.push(new DOMRect(rect.left + ancestor.clientLeft, rect.top + ancestor.clientTop,
        ancestor.clientWidth, ancestor.clientHeight));
    }
    ancestor = ancestor.parentElement;
  }
  const rects = unit.getRects();
  if (!rects.length) return [0];
  if (unit.image && rects[0].height > container.clientHeight * 1.5) {
    const image = rects[0];
    return Array.from({ length: 4 }, (_, index) => {
      const bandHeight = image.height / 4;
      const band = new DOMRect(image.left, image.top + index * bandHeight, image.width, bandHeight);
      const visible = clips.reduce((current, clip) => intersectRects(current, clip), band);
      return band.width * band.height > 0 ? visible.width * visible.height / (band.width * band.height) : 0;
    });
  }
  const total = rects.reduce((sum, rect) => sum + rect.width * rect.height, 0);
  const visible = rects.reduce((sum, rect) => {
    const clipped = clips.reduce((current, clip) => intersectRects(current, clip), rect);
    return sum + clipped.width * clipped.height;
  }, 0);
  return [total > 0 ? Math.min(1, visible / total) : 0];
}
