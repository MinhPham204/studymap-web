import type { ApiResponse, PageResponse } from "../types/dto/api-response.dto";
import type {
  GetQuizAttemptResponse,
  Question,
  QuestionFormData,
  QuizContentSaveRequest,
  QuizContentSaveResponse,
  Quiz,
  QuizAnswerPayload,
  QuizAttemptStatus,
  QuizAttemptSummaryEntry,
  QuizFormData,
  QuizAnalytics,
  QuizResult,
  QuizResultFormData,
  QuizResultListResponse,
} from "../types/dto/quiz";
import axiosInstance from "./axios-instance";

const CONTEXT_PATH = "/roadmap";

export const QuizService = {
  // Quiz CRUD operations (Teacher)
  getQuizzes: ({
    page = 0,
    size = 10,
    search,
    roadmapId,
    nodeId,
  }: {
    page?: number;
    size?: number;
    search?: string;
    roadmapId?: string;
    nodeId?: string;
  }): Promise<ApiResponse<PageResponse<Quiz[]>>> => {
    const url = `${CONTEXT_PATH}/api/v1/quizzes/my-quizzes`;
    const params = { page, size, search, roadmapId, nodeId };
    return axiosInstance.get(url, { params });
  },

  getQuizzesByNodeId: (
    nodeId: string,
    context?: { roadmapId?: string; allocationId?: string; roadmapVersionId?: string },
  ): Promise<ApiResponse<Quiz[]>> => {
    const url = `${CONTEXT_PATH}/api/v1/quizzes/by-node/${nodeId}`;
    return axiosInstance.get(url, { params: context });
  },

  getQuizById: (id: string): Promise<ApiResponse<Quiz>> => {
    const url = `${CONTEXT_PATH}/api/v1/quizzes/${id}`;
    return axiosInstance.get(url);
  },

  duplicateQuiz: (id: string, title: string, requestId: string): Promise<ApiResponse<Quiz>> =>
    axiosInstance.post(`${CONTEXT_PATH}/api/v1/quizzes/${id}/duplicate`, { title, requestId }),

  createQuiz: (quiz: QuizFormData): Promise<ApiResponse<Quiz>> => {
    const url = `${CONTEXT_PATH}/api/v1/quizzes`;
    return axiosInstance.post(url, quiz);
  },

  updateQuiz: (
    id: string,
    quiz: Partial<QuizFormData>,
  ): Promise<ApiResponse<Quiz>> => {
    const url = `${CONTEXT_PATH}/api/v1/quizzes/${id}`;
    return axiosInstance.put(url, quiz);
  },

  saveContent: (id: string, request: QuizContentSaveRequest): Promise<ApiResponse<QuizContentSaveResponse>> =>
    axiosInstance.put(`${CONTEXT_PATH}/api/v1/quizzes/${encodeURIComponent(id)}/questions/content`, request),

  deleteQuiz: (id: string): Promise<null> => {
    const url = `${CONTEXT_PATH}/api/v1/quizzes/${id}`;
    return axiosInstance.delete(url);
  },

  toggleVisibility: (
    quizId: string,
    visible: boolean,
  ): Promise<ApiResponse<Quiz>> => {
    const url = `${CONTEXT_PATH}/api/v1/quizzes/${quizId}/visibility`;
    const body = { visible };
    return axiosInstance.put(url, body);
  },

  duplicateQuestion: (
    quizId: string,
    questionId: string,
  ): Promise<Question> => {
    const url = `${CONTEXT_PATH}/api/v1/quizzes/${quizId}/questions/${questionId}/duplicate`;
    return axiosInstance.post(url);
  },

  // Question CRUD operations (Teacher)
  getQuestions: (quizId: string): Promise<ApiResponse<Question[]>> => {
    const url = `${CONTEXT_PATH}/api/v1/quizzes/${quizId}/questions`;
    return axiosInstance.get(url);
  },

  getQuestionById: (questionId: string): Promise<Question> => {
    const url = `${CONTEXT_PATH}/api/v1/questions/${questionId}`;
    return axiosInstance.get(url);
  },

  createQuestion: (
    quizId: string,
    question: QuestionFormData,
  ): Promise<ApiResponse<Question>> => {
    const url = `${CONTEXT_PATH}/api/v1/quizzes/${quizId}/questions`;
    // Transform to API request body format
    const requestBody = {
      questionText: question.questionText,
      questionType: question.questionType,
      codeSnippet: question.codeSnippet,
      imageUrl: question.imageUrl,
      explanation: question.explanation,
      correctAnswer: question.correctAnswer,
      points: question.points,
      options: question.options,
    };
    return axiosInstance.post(url, requestBody);
  },

  updateQuestion: (
    quizId: string,
    questionId: string,
    question: Partial<QuestionFormData>,
  ): Promise<ApiResponse<Question>> => {
    const url = `${CONTEXT_PATH}/api/v1/quizzes/${quizId}/questions/${questionId}`;
    // Transform to API request body format
    const requestBody = {
      ...(question.questionText && { questionText: question.questionText }),
      ...(question.questionType && { questionType: question.questionType }),
      ...(question.codeSnippet !== undefined && {
        codeSnippet: question.codeSnippet,
      }),
      ...(question.imageUrl !== undefined && { imageUrl: question.imageUrl }),
      ...(question.explanation !== undefined && {
        explanation: question.explanation,
      }),
      ...(question.correctAnswer !== undefined && {
        correctAnswer: question.correctAnswer,
      }),
      ...(question.points !== undefined && { points: question.points }),
      ...(question.options !== undefined && { options: question.options }),
    };
    return axiosInstance.put(url, requestBody);
  },

  deleteQuestion: (quizId: string, questionId: string): Promise<boolean> => {
    const url = `${CONTEXT_PATH}/api/v1/quizzes/${quizId}/questions/${questionId}`;
    return axiosInstance.delete(url);
  },

  reorderQuestions: (
    quizId: string,
    questionIds: string[],
  ): Promise<boolean> => {
    const url = `${CONTEXT_PATH}/api/v1/quizzes/${quizId}/questions/reorder`;
    return axiosInstance.patch(url, { questionIds });
  },

  // Quiz Result operations
  getStudentResults: (quizId?: string): Promise<QuizResultListResponse> => {
    const url = `${CONTEXT_PATH}/api/v1/quiz-results/my`;
    const params = { quizId };
    return axiosInstance.get(url, { params });
  },

  getTeacherResults: (quizId: string): Promise<ApiResponse<QuizResult[]>> => {
    const url = `${CONTEXT_PATH}/api/v1/quizzes/${quizId}/results`;
    return axiosInstance.get(url);
  },

  /** Scores and question wrong-rates for one scope; no allocationId means self-study attempts. */
  getAnalytics: (quizId: string, allocationId?: string | null): Promise<ApiResponse<QuizAnalytics>> => {
    const url = `${CONTEXT_PATH}/api/v1/quizzes/${encodeURIComponent(quizId)}/analytics`;
    return axiosInstance.get(url, allocationId ? { params: { allocationId } } : undefined);
  },

  getResultById: async (resultId: string): Promise<QuizResult> => {
    const url = `${CONTEXT_PATH}/api/v1/attempts/${resultId}`;
    const res: ApiResponse<QuizResult> = await axiosInstance.get(url);
    if (!res.result) throw new Error("Quiz result was not returned.");
    return res.result;
  },

  submitQuiz: (data: QuizResultFormData): Promise<QuizResult> => {
    const url = `${CONTEXT_PATH}/api/v1/quiz-results`;
    return axiosInstance.post(url, data);
  },

  getAttemptCount: (quizId: string, allocationId?: string, logicalActivityId?: string): Promise<number> => {
    const url = `${CONTEXT_PATH}/api/v1/quizzes/${quizId}/attempts/count`;
    return axiosInstance.get(url, { params: allocationId ? { allocationId, logicalActivityId } : undefined });
  },

  getStudentAttemptsForQuiz: (quizId: string, allocationId?: string, logicalActivityId?: string): Promise<ApiResponse<QuizAttemptSummaryEntry[]>> => {
    const url = `${CONTEXT_PATH}/api/v1/quizzes/${quizId}/attempts/my`;
    return axiosInstance.get(url, { params: allocationId ? { allocationId, logicalActivityId } : undefined });
  },

  getTeacherQuizAttempts: (
    quizId: string,
    page = 0,
    size = 20,
  ): Promise<ApiResponse<PageResponse<QuizAttemptSummaryEntry[]>>> => {
    const url = `${CONTEXT_PATH}/api/v1/quizzes/${quizId}/attempts`;
    return axiosInstance.get(url, { params: { page, size } });
  },

  // Student Quiz operations
  getAvailableQuizzes: ({
    page = 0,
    size = 10,
    roadmapId,
    nodeId,
    allocationId,
  }: {
    page?: number;
    size?: number;
    roadmapId?: string;
    nodeId?: string;
    allocationId?: string;
  }): Promise<ApiResponse<PageResponse<Quiz[]>>> => {
    const url = `${CONTEXT_PATH}/api/v1/quizzes/available`;
    const params = { page, size, roadmapId, nodeId, allocationId };
    return axiosInstance.get(url, { params });
  },

  // Quiz Attempt operations (Student)
  // Get active attempt for a quiz (returns RESUME or NEW mode)
  getActiveQuizAttempt: (
    quizId: string,
    allocationId?: string,
    roadmapVersionId?: string,
    logicalActivityId?: string,
  ): Promise<ApiResponse<GetQuizAttemptResponse>> => {
    const url = `${CONTEXT_PATH}/api/v1/quiz-attempts/active`;
    const params = { quizId, allocationId, roadmapVersionId, logicalActivityId };
    return axiosInstance.get(url, { params });
  },

  getActiveAttemptById: (attemptId: string): Promise<ApiResponse<GetQuizAttemptResponse>> =>
    axiosInstance.get(`${CONTEXT_PATH}/api/v1/quiz-attempts/${encodeURIComponent(attemptId)}/active`),

  startQuizAttempt: (
    quizId: string,
    allocationId?: string,
    logicalActivityId?: string,
  ): Promise<ApiResponse<QuizAttemptStatus>> => {
    const url = `${CONTEXT_PATH}/api/v1/quizzes/${quizId}/attempts/start`;
    return axiosInstance.post(url, undefined, { params: allocationId ? { allocationId, logicalActivityId } : undefined });
  },

  // Get attempt status (questions + state)
  getAttemptStatus: (
    attemptId: string,
  ): Promise<ApiResponse<QuizAttemptStatus>> => {
    const url = `${CONTEXT_PATH}/api/v1/quiz-attempts/${attemptId}/status`;
    return axiosInstance.get(url);
  },

  // Save attempt state (auto-save during quiz)
  saveQuizAttempt: (
    attemptId: string,
    state: {
      answers: QuizAnswerPayload[];
      flaggedQuestionIds: string[];
    },
  ): Promise<{ success: boolean; savedAt: string }> => {
    const url = `${CONTEXT_PATH}/api/v1/quiz-attempts/${attemptId}/auto-save`;
    return axiosInstance.put(url, state);
  },

  // Submit quiz attempt
  submitQuizAttempt: (
    attemptId: string,
    answers: QuizAnswerPayload[],
  ): Promise<ApiResponse<{ success: boolean; resultId: string; gradingStatus?: string; score?: number; isPassed?: boolean }>> => {
    const url = `${CONTEXT_PATH}/api/v1/quiz-attempts/${attemptId}/submit`;
    return axiosInstance.post(url, { answers });
  },
};
