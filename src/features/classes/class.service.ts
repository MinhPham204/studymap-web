import axios from "axios";
import axiosInstance from "../../service/axios-instance";
import type { ApiResponse } from "../../types/dto/api-response.dto";
import type { RoadmapPublishedResponse } from "../../types/dto/roadmap.dto";

export type ClassStudent = { userId: string; displayName: string; joinedAt: string };
export type Classroom = {
  classId: string; name: string; description: string; ownerId: string;
  owner: boolean; studentCount: number; joinCode?: string;
  createdAt: string; updatedAt: string; students?: ClassStudent[];
};
export type ClassInput = { name: string; description: string };
export type Invitation = { name: string; description: string; joined: boolean };
export type ClassGroup = {
  groupId: string; classId: string; name: string; members: ClassStudent[];
  createdAt: string; updatedAt: string;
};
export type GroupInput = { name: string; studentIds: string[] };
export type ClassAnnouncement = {
  announcementId: string; classId: string; groupId?: string | null; title: string; body: string;
  createdAt: string; pendingNotifications?: number;
};
export type AnnouncementInput = { requestId: string; title: string; body: string; groupId: string | null };
export type ActivityRequirement = { logicalActivityId: string; assetType: "QUIZ" | "ASSIGNMENT" | "FLASHCARD"; assetId: string; required: boolean };
export type AllocationSchedule = { startAt: string | null; deadlineAt: string | null; nodeDeadlines: Record<string, string>; activityDeadlines?: Record<string, string> };
export type AllocationActivity = ActivityRequirement & { placementId?: string | null; nodeId?: string | null; title: string; effectiveStartAt?: string | null; effectiveDeadlineAt?: string | null };
export type ClassRoadmapAllocation = { allocationId: string; classId: string; roadmapId: string; roadmapVersionId?: string | null; assignedBy: string; createdAt: string; updatedAt: string; groupId?: string | null; requirements?: ActivityRequirement[]; startAt?: string | null; deadlineAt?: string | null; nodeDeadlines?: Record<string, string>; activityDeadlines?: Record<string, string> };
export type ClassActivityPlacement = { id: string; logicalActivityId: string; allocationId: string; roadmapId: string; scope: "ROADMAP" | "NODE"; nodeId?: string | null; assetType: "QUIZ" | "ASSIGNMENT" | "FLASHCARD"; assetId: string; position: number; active: boolean; requiredVideoResourceIds?: string[]; overridesSharedActivity?: boolean; events?: Array<{ requestId: string; oldAssetId?: string; newAssetId?: string; createdAt?: string; deliveryStatus?: string }> };
export type RedoRequirement = { id: string; allocationId: string; roadmapId: string; logicalActivityId: string; changeEventId: string; studentId: string; assetId: string; assetType: "QUIZ" | "ASSIGNMENT"; requestedBy: string; reason: string; createdAt: string; status: "PENDING" | "COMPLETED"; notificationStatus: string };
export type ActivityResultHistoryItem = { resultId: string; assetType: "QUIZ" | "ASSIGNMENT"; assetId?: string | null; title?: string | null; status?: string | null; score?: string | null; round?: number | null; recordedAt?: string | null };
export type ClassRoadmapChange = { eventId: string; publishedEventId?: string | null; createdAt: string; deliveryStatus: "PENDING" | "SENT" | string; changes: Array<{ type: string; titleBefore?: string | null; titleAfter?: string | null }> };
export type PublishedClassAllocation = { allocation: ClassRoadmapAllocation; published: RoadmapPublishedResponse };

const path = "/roadmap/api/classes";
const id = encodeURIComponent;
async function result<T>(request: Promise<ApiResponse<T>>): Promise<T> {
  const response = await request;
  if (response.code !== 1000 || response.result === undefined) {
    throw new Error(response.message || "The class request could not be completed.");
  }
  return response.result;
}
export function classError(error: unknown): string {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    return error.response?.data.message || "Unable to reach the class service. Please try again.";
  }
  return error instanceof Error ? error.message : "The class request failed. Please try again.";
}

export const classroomService = {
  list: () => result<Classroom[]>(axiosInstance.get(path)),
  get: (classId: string) => result<Classroom>(axiosInstance.get(`${path}/${id(classId)}`)),
  create: (input: ClassInput) => result<Classroom>(axiosInstance.post(path, input)),
  edit: (classId: string, input: ClassInput) => result<Classroom>(axiosInstance.put(`${path}/${id(classId)}`, input)),
  preview: (code: string) => result<Invitation>(axiosInstance.post(`${path}/invitations/preview`, { code })),
  join: (code: string) => result<Classroom>(axiosInstance.post(`${path}/join`, { code })),
  leave: (classId: string): Promise<ApiResponse<void>> => axiosInstance.delete(`${path}/${id(classId)}/membership`),
  remove: (classId: string, userId: string): Promise<ApiResponse<void>> =>
    axiosInstance.delete(`${path}/${id(classId)}/students/${id(userId)}`),
  groups: (classId: string) => result<ClassGroup[]>(axiosInstance.get(`${path}/${id(classId)}/groups`)),
  createGroup: (classId: string, input: GroupInput) =>
    result<ClassGroup>(axiosInstance.post(`${path}/${id(classId)}/groups`, input)),
  editGroup: (classId: string, groupId: string, input: GroupInput) =>
    result<ClassGroup>(axiosInstance.put(`${path}/${id(classId)}/groups/${id(groupId)}`, input)),
  deleteGroup: (classId: string, groupId: string): Promise<ApiResponse<void>> =>
    axiosInstance.delete(`${path}/${id(classId)}/groups/${id(groupId)}`),
  announcements: (classId: string) => result<ClassAnnouncement[]>(axiosInstance.get(`${path}/${id(classId)}/announcements`)),
  announce: (classId: string, input: AnnouncementInput) =>
    result<ClassAnnouncement>(axiosInstance.post(`${path}/${id(classId)}/announcements`, input)),
  retryAnnouncement: (classId: string, announcementId: string) =>
    result<ClassAnnouncement>(axiosInstance.post(`${path}/${id(classId)}/announcements/${id(announcementId)}/retry`)),
  allocations: (classId: string) => result<ClassRoadmapAllocation[]>(axiosInstance.get(`${path}/${id(classId)}/allocations`)),
  createAllocation: (classId: string, roadmapId: string, groupId?: string | null) => result<ClassRoadmapAllocation>(axiosInstance.post(`${path}/${id(classId)}/allocations`, { roadmapId, ...(groupId ? { groupId } : {}) })),
  setRequirements: (classId: string, allocationId: string, requirements: ActivityRequirement[]) =>
    result<ClassRoadmapAllocation>(axiosInstance.put(`${path}/${id(classId)}/allocations/${id(allocationId)}/requirements`, { requirements })),
  setSchedule: (classId: string, allocationId: string, input: AllocationSchedule) =>
    result<ClassRoadmapAllocation>(axiosInstance.put(`${path}/${id(classId)}/allocations/${id(allocationId)}/schedule`, input)),
  publishedAllocation: (classId: string, allocationId: string) =>
    result<PublishedClassAllocation>(axiosInstance.get(`${path}/${id(classId)}/allocations/${id(allocationId)}/published`)),
  learningItems: (classId: string, allocationId: string) =>
    result<AllocationActivity[]>(axiosInstance.get(`${path}/${id(classId)}/allocations/${id(allocationId)}/learning-items`)),
  placements: (classId: string, allocationId: string) =>
    result<ClassActivityPlacement[]>(axiosInstance.get(`${path}/${id(classId)}/allocations/${id(allocationId)}/activities/teacher`)),
  studentPlacements: (classId: string, allocationId: string) =>
    result<ClassActivityPlacement[]>(axiosInstance.get(`${path}/${id(classId)}/allocations/${id(allocationId)}/activities/student`)),
  addPlacement: (classId: string, allocationId: string, input: Omit<ClassActivityPlacement, "id" | "logicalActivityId" | "allocationId" | "roadmapId" | "active" | "creationRequestId"> & { requestId: string }) =>
    result<ClassActivityPlacement>(axiosInstance.post(`${path}/${id(classId)}/allocations/${id(allocationId)}/activities`, input)),
  createActivity: (classId: string, allocationId: string, input: { requestId: string; assetType: "QUIZ" | "ASSIGNMENT" | "FLASHCARD"; nodeId: string; title: string; description?: string; assignmentType?: "TEXT_SUBMISSION" | "FILE_UPLOAD"; durationMinutes?: number; maxAttempts?: number }) =>
    result<ClassActivityPlacement>(axiosInstance.post(`${path}/${id(classId)}/allocations/${id(allocationId)}/activities/create`, input)),
  replacePlacement: (classId: string, allocationId: string, placementId: string, input: { requestId: string; expectedAssetId: string; newAssetId: string; expectedUpdatedAt: string }) =>
    result<ClassActivityPlacement>(axiosInstance.patch(`${path}/${id(classId)}/allocations/${id(allocationId)}/activities/${id(placementId)}`, input)),
  overrideSharedActivity: (classId: string, allocationId: string, logicalActivityId: string, input: { requestId: string; expectedAssetId: string; newAssetId: string; assetType: "QUIZ" | "ASSIGNMENT" | "FLASHCARD"; expectedPublishEventId: string }) =>
    result<ClassActivityPlacement>(axiosInstance.put(`${path}/${id(classId)}/allocations/${id(allocationId)}/activities/shared/${id(logicalActivityId)}/override`, input)),
  changeHistory: (classId: string, allocationId: string, audience: "teacher" | "student") =>
    result<ClassRoadmapChange[]>(axiosInstance.get(`${path}/${id(classId)}/allocations/${id(allocationId)}/changes/${audience}`)),
  redoRequirements: (classId: string, allocationId: string, audience: "teacher" | "student") =>
    result<RedoRequirement[]>(axiosInstance.get(`${path}/${id(classId)}/allocations/${id(allocationId)}/redo-requirements/${audience}`)),
  activityResultHistory: (classId: string, allocationId: string, logicalActivityId: string, audience: "teacher" | "student", studentId?: string) =>
    result<ActivityResultHistoryItem[]>(axiosInstance.get(`${path}/${id(classId)}/allocations/${id(allocationId)}/activities/${id(logicalActivityId)}/results/${audience}`,
      { params: audience === "teacher" && studentId ? { studentId } : undefined })),
  requestRedo: (classId: string, allocationId: string, input: { logicalActivityId: string; changeEventId: string; assetType: "QUIZ" | "ASSIGNMENT"; assetId: string; studentIds: string[]; reason: string }) =>
    result<RedoRequirement[]>(axiosInstance.post(`${path}/${id(classId)}/allocations/${id(allocationId)}/redo-requirements`, input)),
};
