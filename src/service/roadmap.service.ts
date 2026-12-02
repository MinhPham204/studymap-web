import type { AIGeneratedRoadmapResponse } from '../types/dto/ai.dto';
import type { ApiResponse, PageResponse } from '../types/dto/api-response.dto';
import type {
  CommentCreateRequest,
  CommentResponse,
} from '../types/dto/comment.dto';
import type {
  AccessStatusRoadmap,
  AddTeacherRequest,
  AddStudentRequest,
  CreateFocusSessionRequest,
  CreateRoadmapRequest,
  CreateRoadmapNoteRequest,
  FocusSessionStatisticsResponse,
  ImportJobResponse,
  NodeTrackingResponse,
  NodeTrackingUpdate,
  RemoveRoadmapPermissionResponse,
  RoadmapAccessPermission,
  RoadmapCategory,
  RoadmapListSort,
  RoadmapDraftResponse,
  AttachRoadmapActivityRequest,
  RoadmapPublishedResponse,
  RoadmapAttachmentConflict,
  PlacementImpact,
  PlacementResolution,
  RoadmapFocusTrackingResponse,
  RoadmapNoteResponse,
  RoadmapReactionResponse,
  RoadmapResponse,
  RoadmapTrackingProgressResponse,
  Role,
  RolePermissionResponse,
  SaveGeneratedRoadmapResponse,
  UpdateFocusedMinutesRequest,
  UpdateRoadmapImageRequest,
  UpdateRoadmapImageResponse,
  UpdateRoadmapNoteRequest,
  UpdateUserRoleRequest,
} from '../types/dto/roadmap.dto';
import axiosInstance from './axios-instance';

const CONTEXT_PATH = '/roadmap';

export const RoadmapService = {
  getMyRoadmap: ({
    size,
    page,
    search,
    categoryId,
    sort,
  }: {
    size: number;
    page: number;
    search?: string;
    categoryId?: string;
    sort?: RoadmapListSort;
  }): Promise<ApiResponse<PageResponse<RoadmapResponse[]>>> => {
    const url = `${CONTEXT_PATH}/api/roadmap/my-roadmap`;
    const params = { size, page, search, categoryId, sort };
    return axiosInstance.get(url, { params });
  },
  getAccessibleRoadmaps: ({
    size,
    page,
    scope,
    search,
    categoryId,
    sort,
  }: {
    size: number;
    page: number;
    scope?: AccessStatusRoadmap;
    search?: string;
    categoryId?: string;
    sort?: RoadmapListSort;
  }): Promise<ApiResponse<PageResponse<RoadmapResponse[]>>> => {
    const url = `${CONTEXT_PATH}/api/roadmap/accessible`;
    const params = { size, page, scope, search, categoryId, sort };
    return axiosInstance.get(url, { params });
  },
  getPublicRoadmaps: ({
    size,
    page,
    search,
    categoryId,
    sort,
  }: {
    size: number;
    page: number;
    search?: string;
    categoryId?: string;
    sort?: RoadmapListSort;
  }): Promise<ApiResponse<PageResponse<RoadmapResponse[]>>> => {
    const url = `${CONTEXT_PATH}/api/roadmap/public`;
    const params = { size, page, search, categoryId, sort };
    return axiosInstance.get(url, { params });
  },
  getRoadmapById: (id: string): Promise<ApiResponse<RoadmapResponse>> => {
    const url = `${CONTEXT_PATH}/api/roadmap/${id}`;
    return axiosInstance.get(url);
  },
  getRoadmapDraft: (id: string): Promise<ApiResponse<RoadmapDraftResponse>> => {
    const url = `${CONTEXT_PATH}/api/roadmap/${id}/draft`;
    return axiosInstance.get(url);
  },
  attachActivityToDraft: (id: string, attachment: AttachRoadmapActivityRequest): Promise<ApiResponse<RoadmapDraftResponse>> =>
    axiosInstance.post(`${CONTEXT_PATH}/api/roadmap/${id}/draft/attachments`, attachment),
  detachDraftQuiz: (id: string, logicalActivityId: string, request: {
    expectedAssetId: string;
    expectedNodeId: string;
    expectedCheckpointId: string;
    expectedCheckpointSequence: number;
  }): Promise<ApiResponse<RoadmapDraftResponse>> =>
    axiosInstance.delete(`${CONTEXT_PATH}/api/roadmap/${id}/draft/attachments/${encodeURIComponent(logicalActivityId)}`, { data: request }),
  createAndAttachDraftActivity: (id: string, request: {
    requestId: string;
    assetType: "QUIZ" | "ASSIGNMENT" | "FLASHCARD";
    scope: "ROADMAP" | "NODE";
    nodeId?: string | null;
    position?: number;
    quiz?: unknown;
    assignment?: unknown;
    flashcard?: unknown;
    initialQuestions?: Array<{
      questionText: string;
      questionType: "MULTIPLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER";
      codeSnippet?: string;
      imageUrl?: string;
      explanation?: string;
      correctAnswer?: string;
      points: number;
      options: Array<{ optionText: string; isCorrect: boolean; orderIndex: number }>;
    }>;
    initialCards?: Array<{ frontContent: string; backContent: string; hint?: string }>;
  }): Promise<ApiResponse<{ assetType: string; assetId: string; title: string; createdAt?: string | null; draft: RoadmapDraftResponse }>> =>
    axiosInstance.post(`${CONTEXT_PATH}/api/roadmap/${id}/draft/attachments/create`, request),
  createAndReplaceDraftQuiz: (id: string, logicalActivityId: string, request: {
    requestId: string;
    expectedAssetId: string;
    expectedCheckpointId: string;
    expectedCheckpointSequence: number;
    expectedNodeId: string;
    quiz: { title: string; description?: string; durationMinutes?: number; passingScore?: number; maxAttempts?: number };
    questions: Array<{
      questionText: string;
      questionType: "MULTIPLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER";
      orderIndex: number;
      codeSnippet?: string;
      imageUrl?: string;
      explanation?: string;
      correctAnswer?: string;
      points: number;
      options: Array<{ optionText: string; isCorrect: boolean; orderIndex: number; imageUrl?: string }>;
    }>;
  }): Promise<ApiResponse<{ assetType: string; assetId: string; title: string; createdAt?: string | null; draft: RoadmapDraftResponse }>> =>
    axiosInstance.post(`${CONTEXT_PATH}/api/roadmap/${id}/draft/attachments/${encodeURIComponent(logicalActivityId)}/quiz-copy`, request),
  replaceDraftActivity: (id: string, logicalActivityId: string, request: { expectedAssetId: string; assetType: "QUIZ" | "ASSIGNMENT" | "FLASHCARD"; newAssetId: string; expectedCheckpointId: string; expectedCheckpointSequence: number }): Promise<ApiResponse<RoadmapDraftResponse>> =>
    axiosInstance.patch(`${CONTEXT_PATH}/api/roadmap/${id}/draft/attachments/${encodeURIComponent(logicalActivityId)}`, request),
  replacePublishedActivity: (id: string, logicalActivityId: string, request: { requestId: string; expectedPublishEventId: string; expectedAssetId: string; assetType: "QUIZ" | "ASSIGNMENT" | "FLASHCARD"; newAssetId: string }): Promise<ApiResponse<RoadmapPublishedResponse>> =>
    axiosInstance.patch(`${CONTEXT_PATH}/api/roadmap/${id}/published/attachments/${encodeURIComponent(logicalActivityId)}`, request),
  getAssetUsage: (assetType: "QUIZ" | "ASSIGNMENT" | "FLASHCARD", assetId: string): Promise<ApiResponse<Array<{ state: string; roadmapId: string; roadmapName?: string | null; usageId?: string | null; logicalActivityId?: string | null; scope: "ROADMAP" | "NODE"; nodeId?: string | null; allocationId?: string | null; classId?: string | null }>>> =>
    axiosInstance.get(`${CONTEXT_PATH}/api/v1/content/${assetType}/${encodeURIComponent(assetId)}/usage`),
  getCurrentPublishedRoadmap: (id: string): Promise<ApiResponse<RoadmapPublishedResponse>> => {
    const url = `${CONTEXT_PATH}/api/roadmap/${id}/published`;
    return axiosInstance.get(url);
  },
  getPublishConflicts: (id: string): Promise<ApiResponse<RoadmapAttachmentConflict[]>> =>
    axiosInstance.get(`${CONTEXT_PATH}/api/roadmap/${id}/publish-conflicts`),
  getPublishPlacementImpacts: (id: string): Promise<ApiResponse<PlacementImpact[]>> =>
    axiosInstance.get(`${CONTEXT_PATH}/api/roadmap/${id}/publish-placement-impacts`),
  publishRoadmap: (id: string, publishRequestId: string, attachmentConflictResolutions?: Record<string, "KEEP_PUBLISHED" | "USE_DRAFT">, placementResolutions?: Record<string, PlacementResolution>): Promise<ApiResponse<RoadmapPublishedResponse>> => {
    const url = `${CONTEXT_PATH}/api/roadmap/${id}/publish`;
    return axiosInstance.post(url, { publishRequestId, attachmentConflictResolutions, placementResolutions });
  },
  duplicateRoadmap: (
    id: string,
    name: string,
    source: "DRAFT" | "PUBLISHED",
    requestId: string,
    checkpoint?: { checkpointId?: string | null; checkpointSequence?: number },
  ): Promise<ApiResponse<{ id: string; name: string }>> =>
    axiosInstance.post(`${CONTEXT_PATH}/api/roadmap/${id}/duplicate`, {
      name, source, requestId,
      expectedCheckpointId: checkpoint?.checkpointId ?? null,
      expectedCheckpointSequence: checkpoint?.checkpointSequence ?? null,
    }),
  getPublicRoadmapById: (
    id: string,
  ): Promise<ApiResponse<RoadmapResponse>> => {
    const url = `${CONTEXT_PATH}/api/roadmap/public/${id}`;
    return axiosInstance.get(url);
  },
  createRoadmap: (
    roadmap: CreateRoadmapRequest,
  ): Promise<ApiResponse<RoadmapResponse>> => {
    const url = `${CONTEXT_PATH}/api/roadmap`;
    return axiosInstance.post(url, roadmap);
  },
  getRoadmapCategories: (): Promise<ApiResponse<RoadmapCategory[]>> => {
    const url = `${CONTEXT_PATH}/api/roadmap-category`;
    return axiosInstance.get(url);
  },
  getTracking: (
    roadmapId: string,
    allocationId?: string,
  ): Promise<ApiResponse<RoadmapTrackingProgressResponse>> => {
    const url = `${CONTEXT_PATH}/api/roadmap-tracking-progress/${roadmapId}`;
    const params = allocationId ? { allocationId } : undefined;
    return axiosInstance.get(url, { params });
  },
  getLearningProgress: (roadmapId: string, allocationId?: string) => {
    const url = `${CONTEXT_PATH}/api/roadmap-tracking-progress/${roadmapId}/learning-progress`;
    return axiosInstance.get<ApiResponse<{
      roadmapId: string;
      allocationId: string | null;
      roadmapVersionId?: string | null;
      nodes: Array<{ nodeId: string; status: string }>;
      items: Array<{ type: string; nodeId?: string | null; itemId: string; logicalActivityId?: string | null; status: string; required?: boolean | null }>;
    }>>(url, { params: allocationId ? { allocationId } : undefined });
  },
  getStatusOfANode: (
    roadmapId: string,
    nodeId: string,
  ): Promise<ApiResponse<NodeTrackingResponse>> => {
    const url = `${CONTEXT_PATH}/api/roadmap-tracking-progress/${roadmapId}/${nodeId}`;
    return axiosInstance.get(url);
  },
  updateNodeTracking: (
    roadmapId: string,
    nodeTracking: NodeTrackingUpdate,
  ): Promise<ApiResponse<boolean>> => {
    const url = `${CONTEXT_PATH}/api/roadmap-tracking-progress/${roadmapId}`;
    return axiosInstance.patch(url, nodeTracking);
  },
  reconcileNodeCompletion: (
    roadmapId: string,
    nodeId: string,
    allocationId?: string,
  ): Promise<ApiResponse<NodeTrackingResponse>> => {
    const url = `${CONTEXT_PATH}/api/roadmap-tracking-progress/${roadmapId}/${nodeId}/reconcile-completion`;
    return axiosInstance.post(url, undefined, { params: allocationId ? { allocationId } : undefined });
  },
  getRoadmapPermission(
    roadmapId: string,
  ): Promise<ApiResponse<RoadmapAccessPermission[]>> {
    const url = `${CONTEXT_PATH}/api/roadmap/${roadmapId}/permissions`;
    return axiosInstance.get(url);
  },
  addRoadMapPermission(
    roadmapId: string,
    roadmapPermisisonRequest: RoadmapAccessPermission,
  ): Promise<ApiResponse<RoadmapAccessPermission>> {
    const url = `${CONTEXT_PATH}/api/roadmap/scope/user/${roadmapId}`;
    return axiosInstance.post(url, roadmapPermisisonRequest);
  },
  removeRoadmapPermission(
    roadmapId: string,
    userId: string,
  ): Promise<ApiResponse<RoadmapAccessPermission>> {
    const url = `${CONTEXT_PATH}/api/roadmap/scope/user/${roadmapId}`;
    return axiosInstance.delete(url, { data: { userId } });
  },
  deleteRoadmap(roadmapId: string): Promise<ApiResponse<boolean>> {
    const url = `${CONTEXT_PATH}/api/roadmap/${roadmapId}`;
    return axiosInstance.delete(url);
  },
  updateImageOfRoadmap(
    roadmapId: string,
    payload: UpdateRoadmapImageRequest,
  ): Promise<ApiResponse<UpdateRoadmapImageResponse>> {
    const url = `${CONTEXT_PATH}/api/roadmap/image/${roadmapId}`;
    return axiosInstance.patch(url, payload);
  },
  updateRoadmapScope(
    roadmapId: string,
    scope: AccessStatusRoadmap,
  ): Promise<ApiResponse<RoadmapResponse>> {
    const url = `${CONTEXT_PATH}/api/roadmap/${roadmapId}/scope`;
    return axiosInstance.patch(url, null, { params: { scope } });
  },
  saveGeneratedRoadmap(
    roadmap: AIGeneratedRoadmapResponse,
  ): Promise<ApiResponse<SaveGeneratedRoadmapResponse>> {
    const url = `${CONTEXT_PATH}/api/roadmap/ai-generated`;
    return axiosInstance.post(url, roadmap);
  },
  toggleReaction(
    roadmapId: string,
  ): Promise<ApiResponse<RoadmapReactionResponse>> {
    const url = `${CONTEXT_PATH}/api/roadmap/${roadmapId}/reactions`;
    const payload = { content: 'STAR' };
    return axiosInstance.post(url, payload);
  },
  getComments(
    roadmapId: string,
    params: { page: number; size: number },
  ): Promise<ApiResponse<PageResponse<CommentResponse[]>>> {
    const url = `${CONTEXT_PATH}/api/roadmap/${roadmapId}/comments`;
    return axiosInstance.get(url, { params });
  },
  addComment(
    roadmapId: string,
    payload: CommentCreateRequest,
  ): Promise<ApiResponse<CommentResponse>> {
    const url = `${CONTEXT_PATH}/api/roadmap/${roadmapId}/comments`;
    return axiosInstance.post(url, payload);
  },
  reactToComment(
    roadmapId: string,
    commentId: string,
    reaction: string,
  ): Promise<ApiResponse<CommentResponse>> {
    const url = `${CONTEXT_PATH}/api/roadmap/${roadmapId}/comments/${commentId}/reactions`;
    return axiosInstance.post(url, { content: reaction });
  },

  // Notes
  createNote(
    roadmapId: string,
    payload: CreateRoadmapNoteRequest,
  ): Promise<ApiResponse<RoadmapNoteResponse>> {
    const url = `${CONTEXT_PATH}/api/roadmap/${roadmapId}/notes`;
    return axiosInstance.post(url, payload);
  },
  getNote(roadmapId: string): Promise<ApiResponse<RoadmapNoteResponse>> {
    const url = `${CONTEXT_PATH}/api/roadmap/${roadmapId}/notes`;
    return axiosInstance.get(url);
  },
  updateNote(
    roadmapId: string,
    noteId: string,
    payload: UpdateRoadmapNoteRequest,
  ): Promise<ApiResponse<RoadmapNoteResponse>> {
    const url = `${CONTEXT_PATH}/api/roadmap/${roadmapId}/notes/${noteId}`;
    return axiosInstance.patch(url, payload);
  },
  deleteNote(roadmapId: string, noteId: string): Promise<ApiResponse<void>> {
    const url = `${CONTEXT_PATH}/api/roadmap/${roadmapId}/notes/${noteId}`;
    return axiosInstance.delete(url);
  },

  // Role-based permission APIs
  getRoadmapPermissionByRole(
    roadmapId: string,
    role?: Role,
  ): Promise<ApiResponse<RolePermissionResponse[]>> {
    const url = `${CONTEXT_PATH}/api/roadmap/${roadmapId}/permissions`;
    const params = role ? { role } : undefined;
    return axiosInstance.get(url, { params });
  },

  addTeacher(
    roadmapId: string,
    request: AddTeacherRequest,
  ): Promise<ApiResponse<RolePermissionResponse>> {
    const url = `${CONTEXT_PATH}/api/roadmap/${roadmapId}/teachers`;
    return axiosInstance.post(url, request);
  },

  addStudent(
    roadmapId: string,
    request: AddStudentRequest,
  ): Promise<ApiResponse<RolePermissionResponse>> {
    const url = `${CONTEXT_PATH}/api/roadmap/${roadmapId}/students`;
    return axiosInstance.post(url, request);
  },

  removeTeacher(
    roadmapId: string,
    userId: string,
  ): Promise<ApiResponse<RemoveRoadmapPermissionResponse>> {
    const url = `${CONTEXT_PATH}/api/roadmap/${roadmapId}/teachers/${userId}`;
    return axiosInstance.delete(url);
  },

  removeStudent(
    roadmapId: string,
    userId: string,
  ): Promise<ApiResponse<RemoveRoadmapPermissionResponse>> {
    const url = `${CONTEXT_PATH}/api/roadmap/${roadmapId}/students/${userId}`;
    return axiosInstance.delete(url);
  },

  updateUserRole(
    roadmapId: string,
    userId: string,
    request: UpdateUserRoleRequest,
  ): Promise<ApiResponse<RolePermissionResponse>> {
    const url = `${CONTEXT_PATH}/api/roadmap/${roadmapId}/permissions/${userId}/role`;
    return axiosInstance.patch(url, request);
  },

  // Excel Import APIs
  importPermissions(
    roadmapId: string,
    file: File,
  ): Promise<ApiResponse<ImportJobResponse>> {
    const url = `${CONTEXT_PATH}/api/roadmap/${roadmapId}/permissions/import`;
    const formData = new FormData();
    formData.append('file', file);
    return axiosInstance.post(url, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },

  getImportJobStatus(
    jobId: string,
  ): Promise<ApiResponse<ImportJobResponse>> {
    const url = `${CONTEXT_PATH}/api/roadmap/import-jobs/${jobId}`;
    return axiosInstance.get(url);
  },

  getRoadmapImportJobs(
    roadmapId: string,
  ): Promise<ApiResponse<ImportJobResponse[]>> {
    const url = `${CONTEXT_PATH}/api/roadmap/${roadmapId}/import-jobs`;
    return axiosInstance.get(url);
  },

  // Focus Tracking
  createFocusSession(
    roadmapId: string,
    payload: CreateFocusSessionRequest,
  ): Promise<ApiResponse<RoadmapFocusTrackingResponse>> {
    const url = `${CONTEXT_PATH}/api/roadmap/${roadmapId}/focus-tracking/sessions`;
    return axiosInstance.post(url, payload);
  },

  updateFocusedMinutes(
    sessionId: string,
    payload: UpdateFocusedMinutesRequest,
  ): Promise<ApiResponse<RoadmapFocusTrackingResponse>> {
    const url = `${CONTEXT_PATH}/api/roadmap/focus-tracking/sessions/${sessionId}`;
    return axiosInstance.patch(url, payload);
  },

  getFocusSessions(params: {
    page: number;
    size: number;
  }): Promise<ApiResponse<PageResponse<RoadmapFocusTrackingResponse[]>>> {
    const url = `${CONTEXT_PATH}/api/roadmap/focus-tracking/sessions`;
    return axiosInstance.get(url, { params });
  },

  getFocusSessionStatistics(): Promise<ApiResponse<FocusSessionStatisticsResponse>> {
    const url = `${CONTEXT_PATH}/api/roadmap/focus-tracking/statistics`;
    return axiosInstance.get(url);
  },
};
