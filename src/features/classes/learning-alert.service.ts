import axiosInstance from "../../service/axios-instance";
import type { ApiResponse } from "../../types/dto/api-response.dto";
export type LearningAlert = { id: string; classId: string; studentId: string; studentName?: string; type: "DUE_SOON" | "OVERDUE" | "INACTIVE"; allocationId: string | null; versionId: string | null; nodeId: string | null; nodeLabel: string | null; missing: string[]; basis: string; createdAt: string };
export const learningAlertService = {
  list: async (classId: string): Promise<LearningAlert[]> => {
    const response: ApiResponse<LearningAlert[]> = await axiosInstance.get(`/roadmap/api/classes/${encodeURIComponent(classId)}/learning-alerts`);
    if (response.code !== 1000 || !response.result) throw new Error(response.message || "Không tải được cảnh báo.");
    return response.result;
  },
};
