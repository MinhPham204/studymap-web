import axiosInstance from "../../service/axios-instance";
import type { ApiResponse } from "../../types/dto/api-response.dto";
import type { Allocation } from "./allocation.service";

export type StudyActivity = { key: string; kind: string; nodeId: string | null; title: string; url: string | null; required: boolean; durationSeconds: number; quizIds: string[] };
export type StudyPlan = { id: string; configured: boolean; revision: number | null; activities: StudyActivity[] };
export type Evidence = { openedAt: string | null; confirmedAt: string | null; readingMillis: number; coveredSeconds: number; satisfied: boolean };
export type ActivityState = { activity: StudyActivity; satisfied: boolean; pendingGrading: boolean; rejected: boolean; score: number | null; completedAt: string | null; evidence: Evidence | null };
export type NodeProgress = { nodeId: string; label: string; completed: boolean; status: string; missing: string[]; activities: ActivityState[]; deadline: string | null; activeMillis: number; lastActiveAt: string | null; abandoned: boolean };
export type Progress = { studentId: string; configured: boolean; totalNodes: number; completedNodes: number; percent: number; activeMillis: number; lastActiveAt: string | null; nodes: NodeProgress[]; activities: ActivityState[] };
export type Heartbeat = { eventId: string; activityKey: string; interactedAt: string; position: number | null; playing: boolean; playbackRate: number };
export type StudyScope = Pick<Allocation, "classId" | "allocationId" | "versionId">;
export type ManualNodeTracking = { nodeId: string; trackingStatus: "PENDING" | "IN_PROGRESS" | "DONE" | "SKIP" };
export const studyContext = (a: StudyScope, key: string) => `${a.allocationId}:${a.versionId}:${key}`;
const id = encodeURIComponent;
const path = (a: StudyScope) => `/roadmap/api/classes/${id(a.classId)}/legacy-allocations/${id(a.allocationId)}/study/${id(a.versionId)}`;
async function result<T>(promise: Promise<ApiResponse<T>>): Promise<T> {
  const r = await promise;
  if (r.code !== 1000 || r.result === undefined) throw new Error(r.message || "Không thể tải dữ liệu học.");
  return r.result;
}
export const studyService = {
  tracking: (a: Allocation) => result<ManualNodeTracking[]>(axiosInstance.get(`${path(a)}/tracking`)),
  trackNode: (a: Allocation, nodeId: string, status: ManualNodeTracking["trackingStatus"]) =>
    result<ManualNodeTracking>(axiosInstance.patch(`${path(a)}/nodes/${id(nodeId)}/tracking`, { status })),
  plan: (a: Allocation) => result<StudyPlan>(axiosInstance.get(`${path(a)}/plan`)),
  save: (a: Allocation, plan: StudyPlan) => result<StudyPlan>(axiosInstance.put(`${path(a)}/plan`, { activities: plan.activities, revision: plan.revision })),
  heartbeat: (a: StudyScope, heartbeat: Heartbeat) => result<Evidence>(axiosInstance.post(`${path(a)}/heartbeat`, heartbeat)),
  confirm: (a: Allocation, key: string) => result<Evidence>(axiosInstance.post(`${path(a)}/documents/${id(key)}/confirm`)),
  progress: (a: Allocation, studentId?: string) => result<Progress>(axiosInstance.get(`${path(a)}/progress`, { params: studentId ? { studentId } : {} })),
  reject: (a: Allocation, contentId: string, submissionId: string, feedback: string) => result<unknown>(axiosInstance.post(`/roadmap/api/classes/${id(a.classId)}/legacy-allocations/${id(a.allocationId)}/learning/${id(a.versionId)}/assignments/${id(contentId)}/submissions/${id(submissionId)}/reject`, { feedback })),
};
