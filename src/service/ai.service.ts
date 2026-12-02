import { EAIScope, EAIMode } from "../types/dto/ai.dto";
import type {
  AIRequest,
  AIResponse,
  ChatContentNodeRequest,
  ChatContentNodeResponse,
  ChatSessionRequest,
  ChatSessionResponse,
  QuestionListResponse,
} from "../types/dto/ai.dto";
import type { ApiResponse } from "../types/dto/api-response.dto";
import axiosInstance from "./axios-instance";
const CONTEXT_PATH = "/ai";

export const AIService = {
  /**
   * Process AI request - POST /ai
   * Generic endpoint that handles different AI modes (CHAT, SUMMARY, QUIZ, etc.)
   * with different scopes (NODE, ROADMAP, GLOBAL)
   */
  process: (request: AIRequest): Promise<ApiResponse<AIResponse>> => {
    const url = `${CONTEXT_PATH}/ai`;
    // These wait for the model inside the request: chat (rewrite + retrieval + answer) and node drafting. The default
    // timeout would abort them while the server keeps working, and a draft finished after the abort is still billed.
    return request.scope === EAIScope.NODE && (request.mode === EAIMode.CHAT || request.mode === EAIMode.GENERATE)
      ? axiosInstance.post(url, request, { timeout: 120_000 })
      : axiosInstance.post(url, request);
  },

  /**
   * Get chat session - GET /chat/sessions
   * Fetches existing chat session with history
   */
  getChatSession: (
    request: ChatSessionRequest,
  ): Promise<ApiResponse<ChatSessionResponse>> => {
    const url = `${CONTEXT_PATH}/chat/sessions/query`;
    return axiosInstance.post(url, request);
  },

  getAIQuiz: (
    roadmapId: string,
    title: string,
    userId: string,
  ): Promise<QuestionListResponse> => {
    const url = `${CONTEXT_PATH}/chat`;

    return axiosInstance.post(url, { roadmapId, title, userId });
  },

  chatContentNode: (
    request: ChatContentNodeRequest,
  ): Promise<ChatContentNodeResponse> => {
    const url = `${CONTEXT_PATH}/node/ask`;
    return axiosInstance.post(url, request);
  },
};
