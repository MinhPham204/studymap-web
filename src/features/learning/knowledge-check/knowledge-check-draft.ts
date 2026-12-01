/** Private B1 draft DTO; separate from learner quiz DTOs and the future roadmap version model. */
export const knowledgeCheckTypes = ["MULTIPLE_CHOICE", "TRUE_FALSE", "SHORT_ANSWER", "FLASHCARD"] as const;
export type KnowledgeCheckType = typeof knowledgeCheckTypes[number];
export type KnowledgeCheckDifficulty = "EASY" | "MEDIUM" | "HARD";
export interface KnowledgeCheckSource {
  roadmapId: string;
  nodeId: string;
  kind: "DRAFT" | "PUBLISHED";
  revision: string;
  versionId?: string | null;
}
export interface KnowledgeCheckOption { id: string; text: string; correct: boolean }
export interface KnowledgeCheckItem {
  id: string;
  type: KnowledgeCheckType;
  prompt: string;
  answer: string;
  explanation: string;
  options: KnowledgeCheckOption[];
}
export interface KnowledgeCheckDraft { id: string; source: KnowledgeCheckSource; items: KnowledgeCheckItem[]; editRevision?: number }
export interface KnowledgeCheckGenerationRequest {
  source: KnowledgeCheckSource;
  types: KnowledgeCheckType[];
  counts?: Partial<Record<KnowledgeCheckType, number>>;
  difficulty: KnowledgeCheckDifficulty;
}
export interface KnowledgeCheckDraftClient {
  generate(request: KnowledgeCheckGenerationRequest): Promise<KnowledgeCheckDraft>;
  /** Resolves only after the replacement is committed; a failure must leave the old draft active. */
  regenerate(id: string, request: KnowledgeCheckGenerationRequest): Promise<KnowledgeCheckDraft>;
  load(id: string, source: KnowledgeCheckSource): Promise<KnowledgeCheckDraft>;
  save(id: string, items: KnowledgeCheckItem[], source: KnowledgeCheckSource): Promise<KnowledgeCheckDraft>;
  delete(id: string, source: KnowledgeCheckSource): Promise<void>;
}
export type KnowledgeCheckErrorCode = "SOURCE_EMPTY" | "SOURCE_CHANGED" | "SOURCE_UNAVAILABLE" | "FORBIDDEN" | "INVALID_CONTENT"
  | "INVALID_AI_RESPONSE" | "AI_TIMEOUT" | "AI_UNAVAILABLE" | "INSUFFICIENT_CREDITS" | "STORE_FAILED" | "CONFLICT" | "DRAFT_REPLACED" | "UNKNOWN";
export class KnowledgeCheckClientError extends Error {
  readonly code: KnowledgeCheckErrorCode;
  constructor(code: KnowledgeCheckErrorCode) { super(code); this.code = code; }
}
export const sourceKey = (source: KnowledgeCheckSource) => JSON.stringify([
  source.roadmapId, source.nodeId, source.kind, source.revision, source.versionId ?? null,
]);

/** Review projections only; not the agreed Quiz/FlashcardSet persistence mapping. D02 stays unset. */
export function draftGroups(items: KnowledgeCheckItem[]) {
  return [
    { kind: "QUIZ", label: "Quiz", requiredDefault: null, items: items.filter((item) => item.type !== "FLASHCARD") },
    { kind: "FLASHCARD_SET", label: "Flashcard set", requiredDefault: null, items: items.filter((item) => item.type === "FLASHCARD") },
  ].filter((group) => group.items.length);
}

export function validDraftItems(items: KnowledgeCheckItem[]): boolean {
  const blank = (value: string) => typeof value !== "string" || !value.trim();
  const ids = new Set<string>();
  return Array.isArray(items) && items.every((item) => {
    if (!item || blank(item.id) || ids.has(item.id) || !knowledgeCheckTypes.includes(item.type)
      || blank(item.prompt) || blank(item.answer) || blank(item.explanation) || !Array.isArray(item.options)) return false;
    ids.add(item.id);
    if (item.type === "SHORT_ANSWER" || item.type === "FLASHCARD") return item.options.length === 0;
    if (item.options.length < 2 || item.options.length > 6 || (item.type === "TRUE_FALSE" && item.options.length !== 2)) return false;
    const optionIds = new Set<string>();
    if (!item.options.every((option) => {
      if (!option || blank(option.id) || option.id !== option.id.trim() || blank(option.text)
        || typeof option.correct !== "boolean" || optionIds.has(option.id)) return false;
      optionIds.add(option.id);
      return true;
    })) return false;
    const correct = item.options.filter((option) => option.correct);
    return correct.length === 1 && correct[0]?.id === item.answer;
  });
}

export function checkDraft(draft: KnowledgeCheckDraft, source: KnowledgeCheckSource, expectedId?: string): KnowledgeCheckDraft {
  if (!draft || !draft.source || sourceKey(draft.source) !== sourceKey(source)) throw new KnowledgeCheckClientError("SOURCE_CHANGED");
  if (!draft.id?.trim() || (expectedId !== undefined && draft.id !== expectedId)
    || !validDraftItems(draft.items)) throw new KnowledgeCheckClientError("INVALID_CONTENT");
  return draft;
}
