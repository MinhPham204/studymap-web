import type { ApiResponse } from "../types/dto/api-response.dto";
import type {
  FlashcardAnalytics,
  FlashcardCardPayload,
  FlashcardImportResult,
  FlashcardRating,
  FlashcardSession,
  FlashcardSet,
  FlashcardSetPayload,
} from "../types/dto/flashcard";
import axiosInstance from "./axios-instance";

const TEACHER_PATH = "/roadmap/api/v1/flashcard-sets";
const STUDENT_PATH = "/roadmap/api/v1/student/flashcards";

export const FlashcardService = {
  getTeacherSets: (roadmapId?: string): Promise<ApiResponse<FlashcardSet[]>> =>
    axiosInstance.get(`${TEACHER_PATH}/my-sets`, { params: { roadmapId } }),

  getTeacherSet: (setId: string): Promise<ApiResponse<FlashcardSet>> =>
    axiosInstance.get(`${TEACHER_PATH}/${setId}`),

  getPublishedSetForRoadmap: (setId: string, roadmapId: string): Promise<ApiResponse<FlashcardSet>> =>
    axiosInstance.get(`${TEACHER_PATH}/${setId}/published`, { params: { roadmapId } }),

  duplicateSet: (setId: string, title: string, requestId: string): Promise<ApiResponse<FlashcardSet>> =>
    axiosInstance.post(`${TEACHER_PATH}/${setId}/duplicate`, { title, requestId }),

  createSet: (payload: FlashcardSetPayload): Promise<ApiResponse<FlashcardSet>> =>
    axiosInstance.post(TEACHER_PATH, payload),

  updateSet: (
    setId: string,
    payload: Partial<FlashcardSetPayload>,
  ): Promise<ApiResponse<FlashcardSet>> =>
    axiosInstance.put(`${TEACHER_PATH}/${setId}`, payload),

  deleteSet: (setId: string): Promise<void> =>
    axiosInstance.delete(`${TEACHER_PATH}/${setId}`),

  setVisibility: (setId: string, visible: boolean): Promise<ApiResponse<FlashcardSet>> =>
    axiosInstance.put(`${TEACHER_PATH}/${setId}/visibility`, { visible }),

  addCard: (
    setId: string,
    payload: FlashcardCardPayload,
  ): Promise<ApiResponse<FlashcardSet>> =>
    axiosInstance.post(`${TEACHER_PATH}/${setId}/cards`, payload),

  updateCard: (
    setId: string,
    cardId: string,
    payload: FlashcardCardPayload,
  ): Promise<ApiResponse<FlashcardSet>> =>
    axiosInstance.put(`${TEACHER_PATH}/${setId}/cards/${cardId}`, payload),

  deleteCard: (setId: string, cardId: string): Promise<ApiResponse<FlashcardSet>> =>
    axiosInstance.delete(`${TEACHER_PATH}/${setId}/cards/${cardId}`),

  reorderCards: (setId: string, cardIds: string[]): Promise<ApiResponse<FlashcardSet>> =>
    axiosInstance.put(`${TEACHER_PATH}/${setId}/cards/reorder`, { cardIds }),

  importCards: (
    setId: string,
    file: File,
    replace = false,
  ): Promise<ApiResponse<FlashcardImportResult>> => {
    const formData = new FormData();
    formData.append("file", file);
    return axiosInstance.post(`${TEACHER_PATH}/${setId}/import`, formData, {
      params: { replace },
      headers: { "Content-Type": "multipart/form-data" },
    });
  },

  getAnalytics: (setId: string): Promise<ApiResponse<FlashcardAnalytics>> =>
    axiosInstance.get(`${TEACHER_PATH}/${setId}/analytics`),

  getAvailableSets: (): Promise<ApiResponse<FlashcardSet[]>> =>
    axiosInstance.get(`${STUDENT_PATH}/sets`),

  getPublishedSetsForRoadmap: (roadmapId: string): Promise<ApiResponse<FlashcardSet[]>> =>
    axiosInstance.get(`${STUDENT_PATH}/roadmaps/${encodeURIComponent(roadmapId)}/sets`),

  startSession: (setId: string, allocationId?: string | null, logicalActivityId?: string): Promise<ApiResponse<FlashcardSession>> =>
    allocationId ? axiosInstance.post(`${STUDENT_PATH}/sets/${encodeURIComponent(setId)}/sessions`, undefined, { params: { allocationId, logicalActivityId } })
      : axiosInstance.post(`${STUDENT_PATH}/sets/${encodeURIComponent(setId)}/sessions`),

  startPublishedSession: (roadmapId: string, setId: string): Promise<ApiResponse<FlashcardSession>> =>
    axiosInstance.post(`${STUDENT_PATH}/roadmaps/${encodeURIComponent(roadmapId)}/sets/${encodeURIComponent(setId)}/sessions`),

  getSession: (sessionId: string): Promise<ApiResponse<FlashcardSession>> =>
    axiosInstance.get(`${STUDENT_PATH}/sessions/${sessionId}`),

  rateCard: (
    sessionId: string,
    cardId: string,
    rating: FlashcardRating,
    currentIndex: number,
  ): Promise<ApiResponse<FlashcardSession>> =>
    axiosInstance.put(`${STUDENT_PATH}/sessions/${sessionId}/cards/${cardId}`, {
      rating,
      currentIndex,
    }),

  completeSession: (sessionId: string): Promise<ApiResponse<FlashcardSession>> =>
    axiosInstance.post(`${STUDENT_PATH}/sessions/${sessionId}/complete`),
};

export default FlashcardService;
