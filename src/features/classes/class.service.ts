import axios from "axios";
import axiosInstance from "../../service/axios-instance";
import type { ApiResponse } from "../../types/dto/api-response.dto";
import type { RoadmapPublishedResponse } from "../../types/dto/roadmap.dto";

export type ClassStudent = { userId: string; displayName: string; joinedAt: string };
export type Classroom = {
  classId: string; name: string; description: string; ownerId: string; bannerId?: string | null; classColor?: string | null;
  owner: boolean; studentCount: number; joinCode?: string;
  createdAt: string; updatedAt: string; students?: ClassStudent[];
  teacherProfile?: { displayName: string; avatarUrl?: string };
  studentProfiles?: Record<string, { displayName: string; avatarUrl?: string | null }>;
  academicTerm?: string | null; enrollmentOpen?: boolean; settingsRevision?: number; joinedAt?: string | null;
  studentLeaderboardEnabled?: boolean;
};
export type ClassProgress = { scope: "CLASS" | "PERSONAL"; completed: number; total: number; calculatedAt: string; status?: "AVAILABLE" | "UNAVAILABLE" };
export type StudentLeaderboardMode = "PROGRESS" | "PERFORMANCE" | "ON_TIME";
export type StudentLeaderboardResult = { mode: StudentLeaderboardMode; rank: number | null; participants: number; value: number | null; completed: number; total: number; provisional: boolean; state: string };
export type UpcomingClassItem = {
  classId: string; className: string; roadmapId: string; allocationId: string;
  assignmentId: string; logicalActivityId: string; title: string; dueAt: string; status: string;
};
export type ClassesUpcoming = { items: UpcomingClassItem[]; nextByClass: Record<string, UpcomingClassItem> };
export type RecentClassItem = {
  type: "ROADMAP_ASSIGNED" | "RESOURCE_PUBLISHED"; classId: string; className: string;
  roadmapId: string; allocationId: string; title: string; occurredAt: string;
  nodeId?: string; resourceId?: string;
};
export type ClassSubmissionRow = {
  submissionId: string | null; studentId: string; studentName: string; allocationId: string;
  roadmapId: string; roadmapTitle: string; logicalActivityId: string; assignmentId: string; title: string;
  round: number | null; submittedAt: string | null; deadlineAt: string | null; status: string;
  grade: number | null; late: boolean; missing: boolean;
};
export type StudentLearningDetail = {
  studentId: string; studentName: string;
  roadmaps: Array<{ roadmapId: string; allocationId: string; title: string; completed: number; total: number; nodes: Array<{ nodeId: string; label: string; completed: boolean }> }>;
  submissions: ClassSubmissionRow[];
  activityHistory: Array<{ activityId: string; allocationId: string; logicalActivityId: string | null; type: "QUIZ" | "ASSIGNMENT" | "FLASHCARD" | "RESOURCE"; title: string; status: string; score: string | null; round: number | null; recordedAt: string | null; deadlineAt: string | null; late: boolean }>;
};
export type ClassLeaderboardEntry = {
  studentId: string; displayName: string; rank: number | null; score: number | null; provisional: boolean;
  learningProgress: number | null; quizPerformance: number | null; assignmentPerformance: number | null; onTimeCompletion: number | null;
};
export type ClassDashboard = {
  studentCount: number;
  progress: { completed: number; total: number; status: "AVAILABLE" | "UNAVAILABLE" | "NO_DATA" };
  roadmaps: Array<{ roadmapId: string; allocationId: string; title: string; completed: number; total: number; status: "AVAILABLE" | "UNAVAILABLE" }>;
  upcomingDeadlines: Array<{ allocationId: string; logicalActivityId: string; activityType: "QUIZ" | "ASSIGNMENT" | "FLASHCARD"; title: string; dueAt: string; submittedStudents: number; assignedStudents: number }>;
  pendingReviewCount: number;
  overdueStudents: number;
};
export type ClassLearningProgress = {
  classId: string; calculatedAt: string;
  classProgress: { completed: number; total: number; status: "AVAILABLE" | "UNAVAILABLE" | "NO_DATA" };
  allocations: Array<{ allocationId: string; roadmapId: string; title: string; status: string; eligibleStudents: number; completed: number; total: number; overdue: number }>;
  allocation: null | {
    allocationId: string; roadmapId: string; roadmapVersionId: string | null; title: string; status: "AVAILABLE" | "UNAVAILABLE"; eligibleStudents: number;
    progress: { completed: number; total: number; status: string };
    nodes: Array<{ nodeId: string; label: string; eligible: number; completed: number; inProgress: number; notStarted: number; overdue: number }>;
    students: Array<{ studentId: string; studentName: string; completed: number; total: number; progressPercent: number; learningStatus: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "NO_ELIGIBLE_NODES"; overdue: number; lastLearningActivityAt: string | null; cells: Array<{ nodeId: string; learningStatus: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED"; deadlineStatus: "NO_DEADLINE" | "NOT_DUE" | "OVERDUE" | "UNKNOWN" | "ON_TIME" | "LATE" }> }>;
  };
  page: number; size: number; totalStudents: number;
};
export type ClassLearningProgressQuery = { allocationId?: string; q?: string; learningStatus?: string; overdue?: boolean; page?: number; size?: number };
export type ClassInput = { name: string; description: string; classColor?: string; bannerId?: string; academicTerm?: string | null; requestId?: string; expectedRevision?: number };
export type Invitation = { name: string; description: string; joined: boolean };
export type ClassGroup = {
  groupId: string; classId: string; name: string; members: ClassStudent[];
  createdAt: string; updatedAt: string;
};
export type GroupInput = { name: string; studentIds: string[] };
export type ClassAnnouncement = {
  announcementId: string; classId: string; groupId?: string | null; title: string; body: string;
  createdAt: string; pendingNotifications?: number;
  revision?: number; pinned?: boolean; updatedAt?: string | null;
  bodyFormat?: "PLAIN_TEXT" | "MARKDOWN"; bodySource?: string;
  author?: { displayName: string; avatarUrl?: string | null };
  audience?: { type: "WHOLE_CLASS" | "GROUP"; groupId?: string | null; displayName: string };
};
export type AnnouncementInput = { requestId: string; title: string; body: string; groupId: string | null; bodyFormat?: "PLAIN_TEXT" | "MARKDOWN" };
export type AnnouncementEdit = Omit<AnnouncementInput, "groupId"> & { expectedRevision: number; notifyStudents: boolean };
export type AnnouncementPage = { items: ClassAnnouncement[]; nextCursor?: string | null };
export type ActivityRequirement = { logicalActivityId: string; assetType: "QUIZ" | "ASSIGNMENT" | "FLASHCARD"; assetId: string; required: boolean };
export type AllocationSchedule = { startAt: string | null; deadlineAt: string | null; nodeDeadlines: Record<string, string>; activityDeadlines?: Record<string, string> };
export type AllocationActivity = ActivityRequirement & { placementId?: string | null; nodeId?: string | null; title: string; effectiveStartAt?: string | null; effectiveDeadlineAt?: string | null };
export type ClassRoadmapAllocation = { allocationId: string; classId: string; roadmapId: string; roadmapVersionId?: string | null; assignedBy: string; createdAt: string; updatedAt: string; groupId?: string | null; requirements?: ActivityRequirement[]; startAt?: string | null; deadlineAt?: string | null; nodeDeadlines?: Record<string, string>; activityDeadlines?: Record<string, string> };
export type ClassActivityPlacement = { id: string; logicalActivityId: string; allocationId: string; roadmapId: string; scope: "ROADMAP" | "NODE"; nodeId?: string | null; assetType: "QUIZ" | "ASSIGNMENT" | "FLASHCARD"; assetId: string; position: number; active: boolean; requiredVideoResourceIds?: string[]; overridesSharedActivity?: boolean; events?: Array<{ requestId: string; oldAssetId?: string; newAssetId?: string; createdAt?: string; deliveryStatus?: string }> };
export type RedoRequirement = { id: string; allocationId: string; roadmapId: string; logicalActivityId: string; changeEventId: string; studentId: string; assetId: string; assetType: "QUIZ" | "ASSIGNMENT"; requestedBy: string; reason: string; createdAt: string; status: "PENDING" | "COMPLETED"; notificationStatus: string };
export type ActivityResultHistoryItem = { resultId: string; assetType: "QUIZ" | "ASSIGNMENT"; assetId?: string | null; title?: string | null; status?: string | null; score?: string | null; studentId?: string | null; studentName?: string | null; round?: number | null; recordedAt?: string | null };
export type ClassRoadmapChange = { eventId: string; publishedEventId?: string | null; createdAt: string; deliveryStatus: "PENDING" | "SENT" | string; changes: Array<{ type: string; titleBefore?: string | null; titleAfter?: string | null }> };
export type PublishedClassAllocation = { allocation: ClassRoadmapAllocation; published: RoadmapPublishedResponse };
export type AllocationLearningProgress = {
  roadmapId: string; allocationId: string; roadmapVersionId?: string | null;
  nodes: Array<{ nodeId: string; status: "PENDING" | "IN_PROGRESS" | "DONE" | "SKIP" | string }>;
  items: Array<{ type: string; nodeId?: string | null; itemId: string; logicalActivityId?: string | null; status: "TO_LEARN" | "IN_PROGRESS" | "DONE" | string; required?: boolean | null }>;
};
export type ClassAssignmentContent = {
  title: string; description: string; type: "TEXT_SUBMISSION" | "FILE_UPLOAD"; deadlineAt: string | null;
};
export type ClassAssignmentDraft = { id: string; revision: number; content: ClassAssignmentContent };
export type ClassAssignmentCompose = {
  destination: { className: string; roadmapId: string; roadmapName: string; audience: string };
  drafts: ClassAssignmentDraft[];
};
type ClassAssignmentSave = { draftId?: string; revision?: number; content: ClassAssignmentContent };

const path = "/roadmap/api/classes";
const id = encodeURIComponent;
const assignmentPath = (classId: string, allocationId: string) =>
  `${path}/${id(classId)}/allocations/${id(allocationId)}/assignments`;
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
  progress: () => result<Record<string, ClassProgress>>(axiosInstance.get(`${path}/dashboard/progress`)),
  upcoming: () => result<ClassesUpcoming>(axiosInstance.get(`${path}/dashboard/upcoming`)),
  recentContent: () => result<RecentClassItem[]>(axiosInstance.get(`${path}/dashboard/recent-content`)),
  submissions: (classId: string) => result<ClassSubmissionRow[]>(axiosInstance.get(`${path}/${id(classId)}/submissions`)),
  studentLearning: (classId: string, studentId: string, allocationId?: string) => result<StudentLearningDetail>(axiosInstance.get(`${path}/${id(classId)}/students/${id(studentId)}/learning`, { params: allocationId ? { allocationId } : undefined })),
  leaderboard: (classId: string) => result<ClassLeaderboardEntry[]>(axiosInstance.get(`${path}/${id(classId)}/leaderboard`)),
  dashboard: (classId: string) => result<ClassDashboard>(axiosInstance.get(`${path}/${id(classId)}/dashboard`)),
  classLearningProgress: (classId: string, query: ClassLearningProgressQuery = {}) =>
    result<ClassLearningProgress>(axiosInstance.get(`${path}/${id(classId)}/learning-progress`, { params: query })),
  teacherLearningProgress: (classId: string, allocationId: string, studentId: string) =>
    result<AllocationLearningProgress>(axiosInstance.get(`${path}/${id(classId)}/allocations/${id(allocationId)}/students/${id(studentId)}/learning-progress`)),
  list: () => result<Classroom[]>(axiosInstance.get(path)),
  get: (classId: string) => result<Classroom>(axiosInstance.get(`${path}/${id(classId)}`)),
  create: (input: ClassInput) => result<Classroom>(axiosInstance.post(path, input)),
  edit: (classId: string, input: ClassInput) => result<Classroom>(axiosInstance.put(`${path}/${id(classId)}`, input)),
  rotateInvitation: (classId: string, input: { requestId: string; expectedRevision: number }) =>
    result<Classroom>(axiosInstance.post(`${path}/${id(classId)}/invitations/rotate`, input)),
  setEnrollment: (classId: string, input: { requestId: string; expectedRevision: number; enrollmentOpen: boolean }) =>
    result<Classroom>(axiosInstance.patch(`${path}/${id(classId)}/enrollment`, input)),
  setStudentLeaderboard: (classId: string, input: { requestId: string; expectedRevision: number; enabled: boolean }) =>
    result<Classroom>(axiosInstance.patch(`${path}/${id(classId)}/student-leaderboard`, input)),
  studentLeaderboard: (classId: string, mode: StudentLeaderboardMode) =>
    result<StudentLeaderboardResult>(axiosInstance.get(`${path}/${id(classId)}/student-leaderboard`, { params: { mode } })),
  exportLog: (classId: string, from: string, to: string) =>
    axiosInstance.get<Blob, Blob>(`${path}/${id(classId)}/audit/export`, { params: { from, to }, responseType: "blob" }),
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
  announcementPage: (classId: string, filter: { audience: string; groupId?: string; cursor?: string; limit?: number }) =>
    result<AnnouncementPage>(axiosInstance.get(`${path}/${id(classId)}/announcements/page`, { params: filter })),
  editAnnouncement: (classId: string, announcementId: string, input: AnnouncementEdit) =>
    result<ClassAnnouncement>(axiosInstance.put(`${path}/${id(classId)}/announcements/${id(announcementId)}`, input)),
  pinAnnouncement: (classId: string, announcementId: string, input: { requestId: string; expectedRevision: number; pinned: boolean }) =>
    result<ClassAnnouncement>(axiosInstance.patch(`${path}/${id(classId)}/announcements/${id(announcementId)}/pin`, input)),
  deleteAnnouncement: (classId: string, announcementId: string, input: { requestId: string; expectedRevision: number }): Promise<ApiResponse<void>> =>
    axiosInstance.delete(`${path}/${id(classId)}/announcements/${id(announcementId)}`, { params: input }),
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
  learningProgress: (classId: string, allocationId: string) =>
    result<AllocationLearningProgress>(axiosInstance.get(`${path}/${id(classId)}/allocations/${id(allocationId)}/learning-progress`)),
  activityResults: (classId: string, allocationId: string, logicalActivityId: string) =>
    result<ActivityResultHistoryItem[]>(axiosInstance.get(`${path}/${id(classId)}/allocations/${id(allocationId)}/activities/${id(logicalActivityId)}/results/teacher`)),
  placements: (classId: string, allocationId: string) =>
    result<ClassActivityPlacement[]>(axiosInstance.get(`${path}/${id(classId)}/allocations/${id(allocationId)}/activities/teacher`)),
  assignmentCompose: (classId: string, allocationId: string) =>
    result<ClassAssignmentCompose>(axiosInstance.get(`${assignmentPath(classId, allocationId)}/compose`)),
  saveAssignmentDraft: (classId: string, allocationId: string, input: ClassAssignmentSave) =>
    result<ClassAssignmentDraft>(axiosInstance.post(`${assignmentPath(classId, allocationId)}/drafts`, input)),
  publishAssignment: (classId: string, allocationId: string, input: ClassAssignmentSave & { requestId: string }) =>
    result<{ assignmentId: string; logicalActivityId: string; effectiveDeadlineAt: string | null }>(
      axiosInstance.post(`${assignmentPath(classId, allocationId)}/publish`, input)),
  studentPlacements: (classId: string, allocationId: string) =>
    result<ClassActivityPlacement[]>(axiosInstance.get(`${path}/${id(classId)}/allocations/${id(allocationId)}/activities/student`)),
  addPlacement: (classId: string, allocationId: string, input: Omit<ClassActivityPlacement, "id" | "logicalActivityId" | "allocationId" | "roadmapId" | "active" | "creationRequestId"> & { requestId: string }) =>
    result<ClassActivityPlacement>(axiosInstance.post(`${path}/${id(classId)}/allocations/${id(allocationId)}/activities`, input)),
  placeLibraryActivity: (classId: string, allocationId: string, input: { requestId: string; assetType: "QUIZ" | "ASSIGNMENT" | "FLASHCARD"; scope: "ROADMAP" | "NODE"; nodeId?: string | null; sourceAssetId: string; title: string }) =>
    result<ClassActivityPlacement>(axiosInstance.post(`${path}/${id(classId)}/allocations/${id(allocationId)}/activities/from-library`, input)),
  createActivity: (classId: string, allocationId: string, input: { requestId: string; assetType: "QUIZ" | "ASSIGNMENT" | "FLASHCARD"; scope?: "ROADMAP" | "NODE"; nodeId?: string; title: string; description?: string; assignmentType?: "TEXT_SUBMISSION" | "FILE_UPLOAD"; durationMinutes?: number; maxAttempts?: number; passingScore?: number }) =>
    result<ClassActivityPlacement>(axiosInstance.post(`${path}/${id(classId)}/allocations/${id(allocationId)}/activities/create`, input)),
  replacePlacement: (classId: string, allocationId: string, placementId: string, input: { requestId: string; expectedAssetId: string; newAssetId: string; expectedUpdatedAt: string }) =>
    result<ClassActivityPlacement>(axiosInstance.patch(`${path}/${id(classId)}/allocations/${id(allocationId)}/activities/${id(placementId)}`, input)),
  removePlacement: (classId: string, allocationId: string, placementId: string) =>
    result<ClassActivityPlacement>(axiosInstance.delete(`${path}/${id(classId)}/allocations/${id(allocationId)}/activities/${id(placementId)}`)),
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
