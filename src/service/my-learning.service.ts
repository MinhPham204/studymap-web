import axiosInstance from "./axios-instance";
import type { ApiResponse, PageResponse } from "../types/dto/api-response.dto";
import type { MyLearningItem, MyLearningSaveRequest, MyLearningNodeState, MyLearningLegacyNote, MyLearningFilter } from "../types/dto/my-learning";
const ROOT = "/roadmap/learning/api/v1/my-learning";
const compact = (params: Record<string, unknown>) => Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ""));
export const MyLearningService = {
  saveState: (payload: MyLearningSaveRequest): Promise<ApiResponse<MyLearningItem | null>> => axiosInstance.put(`${ROOT}/items`, payload),
  getItems: ({filter, q, page=1, size=20}: {filter?: MyLearningFilter; q?: string; page?: number; size?: number} = {}): Promise<ApiResponse<PageResponse<MyLearningItem[]>>> => axiosInstance.get(`${ROOT}/items`, {params: compact({filter, q: q?.trim(), page, size})}),
  getNodeState: (roadmapId: string, nodeId: string, allocationId?: string): Promise<ApiResponse<MyLearningNodeState>> => axiosInstance.get(`${ROOT}/node-state`, {params: compact({roadmapId, nodeId, allocationId: allocationId?.trim()})}),
  deleteItem: (id: string): Promise<ApiResponse<void>> => axiosInstance.delete(`${ROOT}/items/${encodeURIComponent(id)}`),
  getLegacyNotes: (page=1, size=20): Promise<ApiResponse<PageResponse<MyLearningLegacyNote[]>>> => axiosInstance.get(`${ROOT}/legacy-notes`, {params:{page, size}}),
};
