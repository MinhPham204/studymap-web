import type {
  GenerationJobResponse,
  JobStatusResponse,
  GenerationJobsHistoryResponse,
} from "../types/dto/generation.dto";
import type { ApiResponse } from "../types/dto/api-response.dto";
import axiosInstance from "./axios-instance";

const CONTEXT_PATH = "/ai";

export const GenerationJobService = {
  /**
   * Submit a roadmap generation request
   * POST /ai with mode=GENERATE
   */
  submitGeneration: (request: {
    topic: string;
    description?: string;
    maxNodes?: number;
    roadmapCategoryId?: string;
    scope?: string;
  }): Promise<ApiResponse<GenerationJobResponse>> => {
    const url = `${CONTEXT_PATH}/ai`;
    return axiosInstance.post(url, {
      scope: request.scope || "ROADMAP",
      mode: "GENERATE",
      options: {
        topic: request.topic,
        description: request.description,
        maxNodes: request.maxNodes || 15,
        roadmapCategoryId: request.roadmapCategoryId,
      },
    });
  },

  /**
   * Get job status by jobId
   * GET /ai/jobs/{jobId}
   */
  getJobStatus: (jobId: string): Promise<ApiResponse<JobStatusResponse>> => {
    const url = `${CONTEXT_PATH}/jobs/${jobId}`;
    return axiosInstance.get(url);
  },

  /**
   * Get user's job history with pagination
   * GET /ai/jobs?limit=20&offset=0&status=COMPLETED
   */
  getUserJobs: (options: {
    limit?: number;
    page?: number;
    status?: string;
  } = {}): Promise<ApiResponse<GenerationJobsHistoryResponse>> => {
    const url = `${CONTEXT_PATH}/jobs`;
    const params = {
      limit: options.limit || 20,
      page: options.page || 0,
      ...(options.status && { status: options.status }),
    };
    return axiosInstance.get(url, { params });
  },

  /**
   * Retry a failed generation
   * POST /ai/jobs/{jobId}/retry
   */
  retryGeneration: (jobId: string): Promise<ApiResponse<GenerationJobResponse>> => {
    const url = `${CONTEXT_PATH}/jobs/${jobId}/retry`;
    return axiosInstance.post(url);
  },

  /**
   * Retry a specific failed step
   * POST /ai/jobs/{jobId}/steps/{stepId}/retry
   */
  retryStep: (jobId: string, stepId: string): Promise<ApiResponse<unknown>> => {
    const url = `${CONTEXT_PATH}/jobs/${jobId}/steps/${stepId}/retry`;
    return axiosInstance.post(url);
  },

  /**
   * Acknowledge a failed step (dismiss)
   * POST /ai/jobs/{jobId}/steps/{stepId}/acknowledge
   */
  acknowledgeStep: (jobId: string, stepId: string): Promise<ApiResponse<unknown>> => {
    const url = `${CONTEXT_PATH}/jobs/${jobId}/steps/${stepId}/acknowledge`;
    return axiosInstance.post(url);
  },
};
