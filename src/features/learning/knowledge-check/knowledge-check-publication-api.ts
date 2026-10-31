import axiosInstance from "../../../service/axios-instance";
import type { KnowledgeCheckDraft, KnowledgeCheckSource } from "./knowledge-check-draft";
export interface PublicationSettings { title: string; durationMinutes: number | null; maxAttempts: number | null; quizRequired: boolean | null; flashcardRequired: boolean | null }
export interface AiPublication { id: string; draftId: string; editRevision: number; source: KnowledgeCheckSource; publishedAt: string; settings: PublicationSettings; quizId: string | null; flashcardSetId: string | null }
interface Envelope<T> { code: number; result: T }
const base = "/roadmap/api/v1/knowledge-check";
async function checked<T>(work: Promise<Envelope<T>>) { const response = await work; if (response.code !== 1000) throw new Error("Publication failed"); return response.result; }
export const publicationApi = {
  approve: (draft: KnowledgeCheckDraft) => checked(axiosInstance.post<Envelope<{id: string}>, Envelope<{id: string}>>(`${base}/drafts/${encodeURIComponent(draft.id)}/approve`, { editRevision: draft.editRevision ?? 0 })),
  publish: (draft: KnowledgeCheckDraft, settings: PublicationSettings) => checked(axiosInstance.post<Envelope<AiPublication>, Envelope<AiPublication>>(`${base}/drafts/${encodeURIComponent(draft.id)}/publish`, { editRevision: draft.editRevision ?? 0, settings })),
  list: (roadmapId: string, nodeId: string) => checked(axiosInstance.get<Envelope<AiPublication[]>, Envelope<AiPublication[]>>(`${base}/publications`, { params: {roadmapId, nodeId} })),
};
