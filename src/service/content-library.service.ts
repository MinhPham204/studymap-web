import axiosInstance from "./axios-instance";
import type { ApiResponse } from "../types/dto/api-response.dto";

export type LibraryAsset = { id: string; assetType: "QUIZ" | "ASSIGNMENT" | "FLASHCARD"; title: string; description?: string | null; listed: boolean | null };
export type LibraryPage = { data: LibraryAsset[]; page: number; size: number; totalElements: number; totalPages: number };
export type LibraryPreview = {
  id: string; assetType: LibraryAsset["assetType"]; title: string; description?: string | null;
  listed?: boolean | null;
  assignmentType?: string | null; fileUrl?: string | null; durationMinutes?: number | null; maxAttempts?: number | null;
  questions?: Array<{ id: string; questionText: string; questionType: string; codeSnippet?: string | null; imageUrl?: string | null;
    explanation?: string | null; correctAnswer?: string | null; points?: number | null;
    options: Array<{ id: string; optionText: string; imageUrl?: string | null; isCorrect?: boolean | null; orderIndex?: number | null }> }>;
  cards?: Array<{ id: string; frontContent: string; backContent: string; hint?: string | null; orderIndex?: number | null }>;
};

export const ContentLibraryService = {
  create: (request: { type: LibraryAsset["assetType"]; title: string; description?: string; assignmentType?: "FILE_UPLOAD" | "TEXT_SUBMISSION"; fileUrl?: string; durationMinutes?: number; maxAttempts?: number; initialCards?: Array<{ frontContent: string; backContent: string; hint?: string }> }): Promise<ApiResponse<LibraryAsset>> =>
    axiosInstance.post("/roadmap/api/v1/content-library/assets", request),
  createQuizWithQuestions: (request: {
    requestId: string;
    title: string;
    description?: string;
    durationMinutes?: number;
    passingScore?: number;
    maxAttempts?: number;
    questions: Array<{
      questionText: string;
      questionType: "MULTIPLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER";
      codeSnippet?: string;
      imageUrl?: string;
      explanation?: string;
      correctAnswer?: string;
      points: number;
      options: Array<{ optionText: string; imageUrl?: string; isCorrect: boolean; orderIndex: number }>;
    }>;
  }): Promise<ApiResponse<LibraryAsset>> => axiosInstance.post("/roadmap/api/v1/content-library/assets/quiz-with-questions", request),
  list: (assetType: LibraryAsset["assetType"], query = "", page = 0, size = 50): Promise<ApiResponse<LibraryPage>> =>
    axiosInstance.get("/roadmap/api/v1/content-library/assets", { params: { type: assetType, query, page, size } }),
  preview: (assetType: LibraryAsset["assetType"], assetId: string): Promise<ApiResponse<LibraryPreview>> =>
    axiosInstance.get(`/roadmap/api/v1/content-library/assets/${assetType}/${encodeURIComponent(assetId)}`),
  setListed: (assetType: LibraryAsset["assetType"], assetId: string, listed: boolean): Promise<ApiResponse<LibraryAsset>> =>
    axiosInstance.put(`/roadmap/api/v1/content-library/assets/${assetType}/${encodeURIComponent(assetId)}/listed`, { listed }),
  saveCopy: (request: {
    type: LibraryAsset["assetType"];
    sourceAssetId: string;
    requestId: string;
    title: string;
    description?: string;
    assignmentType?: "FILE_UPLOAD" | "TEXT_SUBMISSION";
    durationMinutes?: number;
    maxAttempts?: number;
    questions?: Array<{
      questionText: string;
      questionType: "MULTIPLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER";
      codeSnippet?: string;
      imageUrl?: string;
      explanation?: string;
      correctAnswer: string;
      points: number;
      options: Array<{ optionText: string; imageUrl?: string; isCorrect: boolean; orderIndex: number }>;
    }>;
    cards?: Array<{ frontContent: string; backContent: string; hint?: string }>;
  }): Promise<ApiResponse<LibraryAsset>> => axiosInstance.post("/roadmap/api/v1/content-library/assets/copy", request),
};
