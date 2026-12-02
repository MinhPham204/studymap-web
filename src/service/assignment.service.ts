import type { ApiResponse, PageResponse } from '../types/dto/api-response.dto';
import type {
  AssignmentApiItem,
  AssignmentFormData,
  AssignmentListItem,
  AssignmentQueryParams,
  AssignmentSubmission,
  AssignmentSubmissionApiItem,
  AssignmentType,
  CreateAssignmentRequest,
  SubmissionQueryParams,
  SubmissionStatus,
  SubmitAssignmentRequest,
  UpdateAssignmentRequest,
} from '../types/dto/assignment';
import axiosInstance from './axios-instance';

const CONTEXT_PATH = '/roadmap';

const mapAssignmentType = (type: AssignmentApiItem['type']): AssignmentType => {
  switch ((type ?? '').toUpperCase()) {
    case 'FILE':
    case 'FILE_UPLOAD':
    case 'FILE_SUBMISSION':
      return 'file';
    case 'TEXT':
    case 'TEXT_SUBMISSION':
    default:
      return 'text';
  }
};

const mapAssignmentTypeToApi = (
  type: AssignmentFormData['type'],
): CreateAssignmentRequest['type'] => {
  switch (type) {
    case 'file':
      return 'FILE_UPLOAD';
    case 'text':
    default:
      return 'TEXT_SUBMISSION';
  }
};

const mapCreateAssignmentPayload = (
  data: AssignmentFormData,
): CreateAssignmentRequest => ({
  title: data.title.trim(),
  description: data.description.trim(),
  type: mapAssignmentTypeToApi(data.type),
  visible: data.visibility === 'visible',
  allocationId: data.allocationId,
});

const mapUpdateAssignmentPayload = (
  data: Partial<AssignmentFormData>,
): UpdateAssignmentRequest => ({
  title: (data.title ?? '').trim(),
  description: (data.description ?? '').trim(),
  visible: data.visibility === 'visible',
});

const mapSubmitAssignmentPayload = (
  data: SubmitAssignmentRequest,
): SubmitAssignmentRequest => ({
  textContent: data.textContent?.trim() || undefined,
  fileIds: data.fileIds?.filter((fileId): fileId is string =>
    Boolean(fileId?.trim()),
  ),
  allocationId: data.allocationId,
  logicalActivityId: data.logicalActivityId,
});

const mapAssignment = (assignment: AssignmentApiItem): AssignmentListItem => ({
  id: assignment.id,
  roadmapId: assignment.roadmapId,
  allocationId: assignment.allocationId,
  classId: assignment.classId,
  className: assignment.className,
  logicalActivityId: assignment.logicalActivityId,
  effectiveStartAt: assignment.effectiveStartAt,
  effectiveDeadlineAt: assignment.effectiveDeadlineAt,
  roadmapVersionId: assignment.roadmapVersionId,
  roadmapName: assignment.roadmapName,
  title: assignment.title,
  description: assignment.description,
  type: mapAssignmentType(assignment.type),
  visibility: assignment.visible ? 'visible' : 'hidden',
  startDate: assignment.startDate,
  endDate: assignment.endDate,
  createdAt: assignment.createdDate,
  updatedAt: assignment.updatedDate,
  createdBy: assignment.teacherId,
  teacherId: assignment.teacherId,
  fileUrl: assignment.fileUrl,
  workspaceStatus: assignment.workspaceStatus,
  assignmentSource: assignment.assignmentSource,
  canSubmit: assignment.canSubmit,
  canEditSubmission: assignment.canEditSubmission,
  canGrade: assignment.canGrade,
  submissionId: assignment.submissionId,
  submissionStatus: assignment.submissionStatus ?? null,
  submittedAt: assignment.submittedAt ?? null,
  feedback: assignment.feedback ?? null,
  grade: assignment.grade ?? null,
  gradeVisible: assignment.gradeVisible ?? false,
  submissionCount: 0,
  totalStudents: 0,
});

const mapSubmissionStatus = (status?: string): SubmissionStatus => {
  switch (status?.toUpperCase()) {
    case 'PENDING':
      return 'PENDING';
    case 'GRADED':
      return 'GRADED';
    case 'RETURNED':
      return 'RETURNED';
    case 'REJECTED':
      return 'REJECTED';
    case 'LATE':
      return 'late';
    case 'NOT_SUBMITTED':
      return 'not_submitted';
    case 'SUBMITTED':
    default:
      return 'submitted';
  }
};

const mapSubmission = (
  submission: AssignmentSubmissionApiItem,
): AssignmentSubmission => {
  const primaryFile = submission.files?.[0];
  const fallbackUrl = submission.fileUrls?.[0];
  const hasFiles = Boolean(
    primaryFile || fallbackUrl || submission.fileIds?.length,
  );

  return {
    id: submission.id,
    assignmentId: submission.assignmentId,
    roadmapId: submission.roadmapId,
    studentId: submission.studentId,
    submitter: {
      userId: submission.studentProfile?.userId ?? submission.studentId,
      displayName:
        submission.studentProfile?.displayName ?? submission.studentName,
      avatarUrl: submission.studentProfile?.avatarUrl ?? '',
    },
    type: hasFiles ? 'file' : 'text',
    content: submission.textContent ?? '',
    fileIds: submission.fileIds ?? [],
    files: submission.files ?? [],
    fileUrl: primaryFile?.downloadUrl ?? fallbackUrl,
    fileName: primaryFile?.originalName ?? primaryFile?.name,
    submittedAt: submission.submittedAt,
    status: mapSubmissionStatus(submission.status),
    grade: submission.grade ?? null,
    feedback: submission.feedback ?? null,
  };
};

export const AssignmentService = {
  getAssignmentsByRoadmap: (
    roadmapId: string,
    params: Pick<AssignmentQueryParams, 'page' | 'size' | 'pageSize'> = {},
  ): Promise<ApiResponse<PageResponse<AssignmentApiItem[]>>> => {
    const page = params.page ?? 1;
    const size = params.size ?? params.pageSize ?? 10;
    const url = `${CONTEXT_PATH}/api/roadmap/${roadmapId}/assignments`;

    return axiosInstance.get(url, {
      params: { page, size },
    });
  },
  getAssignment: (
    assignmentId: string,
  ): Promise<ApiResponse<AssignmentApiItem>> => {
    const url = `${CONTEXT_PATH}/api/assignment/${assignmentId}`;
    return axiosInstance.get(url);
  },
  duplicateAssignment: (assignmentId: string, title: string, requestId: string): Promise<ApiResponse<AssignmentApiItem>> =>
    axiosInstance.post(`${CONTEXT_PATH}/api/assignment/${assignmentId}/duplicate`, { title, requestId }),
  getTeacherWorkspace: (
    params: { roadmapId?: string; allocationId?: string; page?: number; size?: number } = {},
  ): Promise<ApiResponse<PageResponse<AssignmentApiItem[]>>> => {
    const url = `${CONTEXT_PATH}/api/assignment/my-assignments`;
    return axiosInstance.get(url, {
      params: {
        roadmapId: params.roadmapId,
        allocationId: params.allocationId,
        page: params.page ?? 1,
        size: params.size ?? 50,
      },
    });
  },
  getStudentWorkspace: (
    params: { roadmapId?: string; allocationId?: string; roadmapVersionId?: string; page?: number; size?: number } = {},
  ): Promise<ApiResponse<PageResponse<AssignmentApiItem[]>>> => {
    const url = `${CONTEXT_PATH}/api/assignment/workspace`;
    return axiosInstance.get(url, {
      params: {
        roadmapId: params.roadmapId,
        allocationId: params.allocationId,
        roadmapVersionId: params.roadmapVersionId,
        page: params.page ?? 1,
        size: params.size ?? 50,
      },
    });
  },

  createAssignment: (
    roadmapId: string,
    data: AssignmentFormData,
  ): Promise<ApiResponse<AssignmentApiItem>> => {
    const url = `${CONTEXT_PATH}/api/roadmap/${roadmapId}/assignments`;
    return axiosInstance.post(url, mapCreateAssignmentPayload(data));
  },

  submitAssignment: (
    assignmentId: string,
    data: SubmitAssignmentRequest,
  ): Promise<ApiResponse<AssignmentSubmissionApiItem>> => {
    const url = `${CONTEXT_PATH}/api/assignment/${assignmentId}/submit`;
    return axiosInstance.post(url, mapSubmitAssignmentPayload(data));
  },

  getMySubmission: (
    assignmentId: string,
    allocationId?: string,
    logicalActivityId?: string,
  ): Promise<ApiResponse<AssignmentSubmissionApiItem>> => {
    const url = `${CONTEXT_PATH}/api/assignment/${assignmentId}/my-submission`;
    return axiosInstance.get(url, { params: allocationId ? { allocationId, logicalActivityId } : undefined });
  },

  getAssignmentSubmissions: (
    assignmentId: string,
    params: Pick<SubmissionQueryParams, 'page' | 'size' | 'pageSize' | 'allocationId' | 'logicalActivityId'> = {},
  ): Promise<ApiResponse<PageResponse<AssignmentSubmissionApiItem[]>>> => {
    const page = params.page ?? 1;
    const size = params.size ?? params.pageSize ?? 10;
    const url = `${CONTEXT_PATH}/api/assignment/${assignmentId}/submissions`;

    return axiosInstance.get(url, {
      params: { page, size, allocationId: params.allocationId, logicalActivityId: params.logicalActivityId },
    });
  },

  updateAssignment: (
    assignmentId: string,
    data: Partial<AssignmentFormData>,
  ): Promise<ApiResponse<AssignmentApiItem>> => {
    const url = `${CONTEXT_PATH}/api/assignment/${assignmentId}`;
    return axiosInstance.put(url, mapUpdateAssignmentPayload(data));
  },

  deleteAssignment: (assignmentId: string): Promise<ApiResponse<boolean>> => {
    const url = `${CONTEXT_PATH}/api/assignment/${assignmentId}`;
    return axiosInstance.delete(url);
  },

  gradeSubmission: (
    assignmentId: string,
    submissionId: string,
    grade: number,
    feedback: string,
  ): Promise<ApiResponse<AssignmentSubmissionApiItem>> => {
    const url = `${CONTEXT_PATH}/api/assignment/${assignmentId}/submissions/${submissionId}/grade`;
    return axiosInstance.patch(url, { grade, feedback });
  },

  mapAssignment,
  mapSubmission,

  mapAssignments: (
    assignments: AssignmentApiItem[] = [],
  ): AssignmentListItem[] => assignments.map(mapAssignment),

  mapSubmissions: (
    submissions: AssignmentSubmissionApiItem[] = [],
  ): AssignmentSubmission[] => submissions.map(mapSubmission),
};

export default AssignmentService;
