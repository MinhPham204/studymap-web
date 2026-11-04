import { KnowledgeCheckClientError, type KnowledgeCheckSource } from "./knowledge-check-draft";
/** A successful Yjs send is not proof that the Redis consumer committed the node to Mongo. */
export async function ensureNodePersisted(source: KnowledgeCheckSource, html?: string) {
  if (source.kind === "PUBLISHED" || html === undefined) return;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(html));
  const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  if (!source.revision.endsWith(`b1-content-sha256:${hash}`)) throw new KnowledgeCheckClientError("SOURCE_CHANGED");
}
