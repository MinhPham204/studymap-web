import {
  checkDraft, KnowledgeCheckClientError, sourceKey,
  type KnowledgeCheckDraft, type KnowledgeCheckDraftClient, type KnowledgeCheckErrorCode,
  type KnowledgeCheckItem, type KnowledgeCheckSource,
} from "../knowledge-check-draft";

/** Development-only fixture. No HTTP, storage, JWT or provider imports. Reload clears everything. */
export function createMemoryKnowledgeCheck() {
  const records = new Map<string, KnowledgeCheckDraft>();
  const retired = new Set<string>();
  let revision = 1;
  let failure: KnowledgeCheckErrorCode | "" = "";
  const draftSource = (): KnowledgeCheckSource => ({ roadmapId: "demo-roadmap", nodeId: "demo-node", kind: "DRAFT", revision: `demo-r${revision}` });
  const assertCurrent = (source: KnowledgeCheckSource) => {
    if (failure) throw new KnowledgeCheckClientError(failure);
    if (source.kind === "DRAFT" && sourceKey(source) !== sourceKey(draftSource())) throw new KnowledgeCheckClientError("SOURCE_CHANGED");
  };
  const owned = (id: string, source: KnowledgeCheckSource) => {
    assertCurrent(source);
    const record = records.get(id);
    if (retired.has(id)) throw new KnowledgeCheckClientError("DRAFT_REPLACED");
    if (!record) throw new KnowledgeCheckClientError("UNKNOWN");
    return checkDraft(structuredClone(record), source, id);
  };
  const client: KnowledgeCheckDraftClient = {
    async generate(request) {
      assertCurrent(request.source);
      const items: KnowledgeCheckItem[] = request.types.flatMap((type) => Array.from({ length: request.counts?.[type] ?? 1 }, () => {
        const choice = type === "MULTIPLE_CHOICE" || type === "TRUE_FALSE";
        return { id: crypto.randomUUID(), type, prompt: type === "FLASHCARD" ? "Java: JVM là gì?" : "JVM có thể chạy bytecode Java?",
          answer: choice ? "a" : "JVM là máy ảo thực thi bytecode.", explanation: "Ví dụ cố định từ AI stub, không gọi provider.",
          options: choice ? [{ id: "a", text: "Đúng", correct: true }, { id: "b", text: "Sai", correct: false }] : [] };
      }));
      const next = { id: crypto.randomUUID(), source: request.source, items };
      records.set(next.id, structuredClone(next)); return structuredClone(next);
    },
    async regenerate(id, request) {
      owned(id, request.source);
      const next = await client.generate(request);
      retired.add(id); return next;
    },
    async load(id, source) { return owned(id, source); },
    async save(id, items, source) {
      const previous = owned(id, source); const next = { ...previous, items: structuredClone(items) };
      records.set(id, next); return structuredClone(next);
    },
    async delete(id, source) { owned(id, source); records.delete(id); },
  };
  return { client, draftSource, changeDraft() { revision++; }, setFailure(value: typeof failure) { failure = value; },
    publish(): KnowledgeCheckSource { return { ...draftSource(), kind: "PUBLISHED", versionId: crypto.randomUUID(), revision: `demo-published-${revision}` }; },
    retainedCount: () => records.size };
}
