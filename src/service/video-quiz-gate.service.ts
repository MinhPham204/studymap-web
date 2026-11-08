import type { ApiResponse } from '../types/dto/api-response.dto';
import axiosInstance from './axios-instance';

export const videoQuizGateService = {
  configurePublished: (roadmapId: string, logicalActivityId: string, requiredVideoResourceIds: string[]): Promise<ApiResponse<string[]>> =>
    axiosInstance.put(`/roadmap/api/roadmap/${encodeURIComponent(roadmapId)}/published/attachments/${encodeURIComponent(logicalActivityId)}/video-gate`, { requiredVideoResourceIds }),
  configurePlacement: (classId: string, allocationId: string, placementId: string, requiredVideoResourceIds: string[]): Promise<ApiResponse<string[]>> =>
    axiosInstance.put(`/roadmap/api/classes/${encodeURIComponent(classId)}/allocations/${encodeURIComponent(allocationId)}/activities/${encodeURIComponent(placementId)}/video-gate`, { requiredVideoResourceIds }),
  configureDraft: (roadmapId: string, logicalActivityId: string, requiredVideoResourceIds: string[]): Promise<ApiResponse<string[]>> =>
    axiosInstance.put(`/roadmap/api/roadmap/${encodeURIComponent(roadmapId)}/draft/attachments/${encodeURIComponent(logicalActivityId)}/video-gate`, { requiredVideoResourceIds }),
};
