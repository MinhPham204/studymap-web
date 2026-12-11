import { isAxiosError } from "axios";
import axiosInstance from "../../../service/axios-instance";
import {
  checkDraft, KnowledgeCheckClientError,
  type KnowledgeCheckDraft, type KnowledgeCheckDraftClient, type KnowledgeCheckErrorCode, type KnowledgeCheckSource,
} from "./knowledge-check-draft";

export interface PublishedVersion { versionId: string; publishedAt: string; draftRevision: number | null }
interface Envelope<T> { code: number; result: T }
const base = "/roadmap/api/v1/knowledge-check";
// Generation can outlive the shared client's 15s default; backend provider transport times out at 60s.
const generationOptions = { timeout: 75_000 };
const reasons: KnowledgeCheckErrorCode[] = ["SOURCE_EMPTY", "SOURCE_CHANGED", "SOURCE_UNAVAILABLE", "FORBIDDEN", "INVALID_CONTENT",
  "INVALID_AI_RESPONSE", "AI_TIMEOUT", "AI_UNAVAILABLE", "INSUFFICIENT_CREDITS", "STORE_FAILED", "CONFLICT", "DRAFT_REPLACED"];
async function call<T>(work: () => Promise<Envelope<T>>): Promise<T> {
  try {
    const response = await work();
    if (response.code !== 1000) throw new KnowledgeCheckClientError("UNKNOWN");
    return response.result;
  } catch (failure) {
    if (failure instanceof KnowledgeCheckClientError) throw failure;
    if (isAxiosError<{ message?: string }>(failure)) {
      const code = reasons.find((reason) => reason === failure.response?.data?.message);
      throw new KnowledgeCheckClientError(code ?? (failure.response?.status === 403 ? "FORBIDDEN" : "UNKNOWN"));
    }
    throw new KnowledgeCheckClientError("UNKNOWN");
  }
}

export const knowledgeCheckApi = {
  quizPreview: (request: Parameters<KnowledgeCheckDraftClient["generate"]>[0]) =>
    call(() => axiosInstance.post<Envelope<KnowledgeCheckDraft>, Envelope<KnowledgeCheckDraft>>(`${base}/quiz-preview`, request, generationOptions)),
  flashcardPreview: (request: Parameters<KnowledgeCheckDraftClient["generate"]>[0]) =>
    call(() => axiosInstance.post<Envelope<KnowledgeCheckDraft>, Envelope<KnowledgeCheckDraft>>(`${base}/flashcard-preview`, request, generationOptions)),
  list(roadmapId: string, nodeId: string, versionId?: string) {
    return call(() => axiosInstance.get<Envelope<KnowledgeCheckDraft[]>, Envelope<KnowledgeCheckDraft[]>>(`${base}/drafts`, { params: { roadmapId, nodeId, ...(versionId ? { versionId } : {}) } }));
  },
  source(roadmapId: string, nodeId: string, versionId?: string) {
    return call(() => axiosInstance.get<Envelope<KnowledgeCheckSource>, Envelope<KnowledgeCheckSource>>(`${base}/source`, { params: { roadmapId, nodeId, ...(versionId ? { versionId } : {}) } }));
  },
  latest(roadmapId: string, nodeId: string, versionId?: string) {
    return call(() => axiosInstance.get<Envelope<KnowledgeCheckDraft | null>, Envelope<KnowledgeCheckDraft | null>>(`${base}/drafts/latest`, { params: { roadmapId, nodeId, ...(versionId ? { versionId } : {}) } }));
  },
  versions(roadmapId: string) {
    return call(() => axiosInstance.get<Envelope<PublishedVersion[]>, Envelope<PublishedVersion[]>>(`${base}/versions`, { params: { roadmapId } }));
  },
  publish(source: KnowledgeCheckSource) {
    return call(() => axiosInstance.post<Envelope<PublishedVersion>, Envelope<PublishedVersion>>(`${base}/versions`, { source }));
  },
  client: {
    generate: (request) => call(() => axiosInstance.post<Envelope<KnowledgeCheckDraft>, Envelope<KnowledgeCheckDraft>>(`${base}/drafts`, request, generationOptions)),
    regenerate: (id, request) => call(() => axiosInstance.post<Envelope<KnowledgeCheckDraft>, Envelope<KnowledgeCheckDraft>>(`${base}/drafts/${encodeURIComponent(id)}/regenerate`, request, generationOptions)),
    load: async (id, source) => checkDraft(await call(() => axiosInstance.get<Envelope<KnowledgeCheckDraft>, Envelope<KnowledgeCheckDraft>>(`${base}/drafts/${encodeURIComponent(id)}`)), source, id),
    save: (id, items, source) => call(() => axiosInstance.put<Envelope<KnowledgeCheckDraft>, Envelope<KnowledgeCheckDraft>>(`${base}/drafts/${encodeURIComponent(id)}`, { source, items })),
    delete: async (id) => { await call(() => axiosInstance.delete<Envelope<null>, Envelope<null>>(`${base}/drafts/${encodeURIComponent(id)}`)); },
  } satisfies KnowledgeCheckDraftClient,
};
