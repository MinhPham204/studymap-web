import { afterEach, describe, it, expect, vi } from "vitest";
import { webcrypto } from "node:crypto";
import { ensureNodePersisted } from "./knowledge-check-sync";
import type { KnowledgeCheckSource } from "./knowledge-check-draft";
afterEach(() => { vi.unstubAllGlobals(); });
describe("node persisted content gate", () => {
  it.each(["draft-content", "draft-r3"])("checks the exact HTML fingerprint for %s revisions", async (prefix) => {
    vi.stubGlobal("crypto", webcrypto);
    const html = "<p>Java</p>";
    const digest = await webcrypto.subtle.digest("SHA-256", new TextEncoder().encode(html));
    const hash = Array.from(new Uint8Array(digest), (v) => v.toString(16).padStart(2, "0")).join("");
    const source: KnowledgeCheckSource = { roadmapId: "r", nodeId: "n", kind: "DRAFT", revision: `${prefix}:b1-content-sha256:${hash}` };
    await expect(ensureNodePersisted(source, html)).resolves.toBeUndefined();
    await expect(ensureNodePersisted(source, "<p>Unsaved</p>")).rejects.toMatchObject({ code: "SOURCE_CHANGED" });
  });
});
