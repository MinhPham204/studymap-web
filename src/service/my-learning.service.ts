import axiosInstance from "./axios-instance";
import type { ApiResponse, PageResponse } from "../types/dto/api-response.dto";
import type { MyLearningItem, MyLearningSaveRequest, MyLearningNodeState, MyLearningLegacyNote, MyLearningFilter } from "../types/dto/my-learning";
const ROOT = "/roadmap/learning/api/v1/my-learning";
const compact = (params: Record<string, unknown>) => Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ""));
export type LearningRoadmap = { id: string; roadmapId: string | null; name: string | null; imageUrl?: string | null; categoryName?: string | null; available: boolean; completedNodes: number; totalNodes: number };
export type ClassLearningRoadmap = { roadmapId: string; classId: string; allocationId: string; className: string; name: string; imageUrl?: string | null; started: boolean; completedNodes: number; totalNodes: number };
export const MyLearningService = {
  getLearningRoadmaps: (): Promise<ApiResponse<LearningRoadmap[]>> => axiosInstance.get(`${ROOT}/roadmaps`),
  getClassLearningRoadmaps: (): Promise<ApiResponse<ClassLearningRoadmap[]>> => axiosInstance.get(`${ROOT}/class-roadmaps`),
  hasStartedRoadmap: (roadmapId: string): Promise<ApiResponse<boolean>> => axiosInstance.get(`${ROOT}/roadmaps/${encodeURIComponent(roadmapId)}/started`),
  startRoadmap: (roadmapId: string, allocationId?: string): Promise<ApiResponse<boolean>> => axiosInstance.post(`${ROOT}/roadmaps/${encodeURIComponent(roadmapId)}/start`, undefined, {params: compact({allocationId})}),
  saveState: (payload: MyLearningSaveRequest): Promise<ApiResponse<MyLearningItem | null>> => axiosInstance.put(`${ROOT}/items`, payload),
  getItems: ({filter, q, page=1, size=20}: {filter?: MyLearningFilter; q?: string; page?: number; size?: number} = {}): Promise<ApiResponse<PageResponse<MyLearningItem[]>>> => axiosInstance.get(`${ROOT}/items`, {params: compact({filter, q: q?.trim(), page, size})}),
  getNodeState: (roadmapId: string, nodeId: string, allocationId?: string): Promise<ApiResponse<MyLearningNodeState>> => axiosInstance.get(`${ROOT}/node-state`, {params: compact({roadmapId, nodeId, allocationId: allocationId?.trim()})}),
  deleteItem: (id: string): Promise<ApiResponse<void>> => axiosInstance.delete(`${ROOT}/items/${encodeURIComponent(id)}`),
  getLegacyNotes: (page=1, size=20): Promise<ApiResponse<PageResponse<MyLearningLegacyNote[]>>> => axiosInstance.get(`${ROOT}/legacy-notes`, {params:{page, size}}),
};
