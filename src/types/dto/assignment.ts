/**
 * Assignment Types
 * TypeScript interfaces for the assignment feature
 */

/**
 * Assignment type enum
 */
export type AssignmentType = 'file' | 'text';
export type AssignmentApiType =
  | 'FILE_UPLOAD'
  | 'TEXT_SUBMISSION'
  | 'FILE'
  | 'TEXT'
  | 'FILE_SUBMISSION';

/**
 * Assignment visibility status
 */
export type AssignmentVisibility = 'visible' | 'hidden';

/**
 * Submission status for a student
 */
export type SubmissionStatus =
  | 'submitted'
  | 'not_submitted'
  | 'late'
  | 'PENDING'
  | 'GRADED'
  | 'RETURNED'
  | 'REJECTED';

/**
 * Core Assignment interface
 */
export interface Assignment {
  logicalActivityId?: string;
  effectiveStartAt?: string | null;
  effectiveDeadlineAt?: string | null;
  id: string;
  roadmapId: string;
  allocationId?: string;
  roadmapVersionId?: string;
  roadmapName?: string;
  title: string;
  description: string;
  type: AssignmentType;
  visibility: AssignmentVisibility;
  startDate: string; // ISO date string
  endDate: string; // ISO date string
  createdAt: string;
  updatedAt: string;
  createdBy: string; // teacher ID
  teacherId?: string;
  fileUrl?: string | null;
  workspaceStatus?: string;
  assignmentSource?: "PUBLISHED_ROADMAP" | "CLASS_PLACEMENT" | "LEGACY";
  canSubmit?: boolean;
  canEditSubmission?: boolean;
  canGrade?: boolean;
  submissionId?: string;
  submissionStatus?: SubmissionStatus | string | null;
  submittedAt?: string | null;
  feedback?: string | null;
  grade?: number | null;
  gradeVisible?: boolean;
}

/**
 * Assignment with submission status (for students)
 */
export interface AssignmentWithStatus extends Assignment {
  submissionStatus: SubmissionStatus;
  submissionId?: string;
}

/**
 * Assignment for display in list (teacher view)
 */
export interface AssignmentListItem extends Assignment {
  classId?: string;
  className?: string;
  submissionCount: number;
  totalStudents: number;
}

/**
 * Assignment submission file metadata
 */
export interface AssignmentSubmissionFile {
  fileId: string;
  name: string;
  originalName: string;
  contentType: string;
  size: number;
  downloadUrl: string;
  createdAt: string;
}

/**
 * Assignment submission types
 */
export interface AssignmentSubmission {
  logicalActivityId?: string;
  effectiveDeadlineAt?: string | null;
  late?: boolean | null;
  id: string;
  assignmentId: string;
  roadmapId?: string;
  allocationId?: string;
  roadmapVersionId?: string;
  studentId?: string;
  submitter: {
    userId: string;
    displayName: string;
    avatarUrl: string;
  };
  type: AssignmentType;
  content?: string;
  fileIds?: string[];
  files?: AssignmentSubmissionFile[];
  fileUrl?: string;
  fileName?: string;
  submittedAt: string;
  status: SubmissionStatus;
  grade?: number | null;
  feedback?: string | null;
}

/**
 * Form data for creating/editing an assignment
 */
export interface AssignmentFormData {
  title: string;
  description: string;
  type: AssignmentType;
  startDate: string;
  endDate: string;
  allocationId?: string;
  visibility: AssignmentVisibility;
}

/**
 * API response types
 */
export interface AssignmentListResponse {
  currentPage: number;
  totalPages: number;
  pageSize: number;
  totalElements: number;
  data: AssignmentListItem[];
}

export interface AssignmentApiItem {
  classId?: string;
  className?: string;
  id: string;
  roadmapId: string;
  allocationId?: string;
  roadmapVersionId?: string;
  logicalActivityId?: string;
  effectiveStartAt?: string | null;
  effectiveDeadlineAt?: string | null;
  roadmapName?: string;
  teacherId: string;
  title: string;
  description: string;
  type: AssignmentApiType;
  visible: boolean;
  startDate: string;
  endDate: string;
  fileUrl: string | null;
  createdDate: string;
  updatedDate: string;
  workspaceStatus?: string;
  assignmentSource?: "PUBLISHED_ROADMAP" | "CLASS_PLACEMENT" | "LEGACY";
  canSubmit?: boolean;
  canEditSubmission?: boolean;
  canGrade?: boolean;
  submissionId?: string;
  submissionStatus?: string | null;
  submittedAt?: string | null;
  feedback?: string | null;
  grade?: number | null;
  gradeVisible?: boolean;
}

export interface AssignmentSubmissionApiItem {
  id: string;
  assignmentId: string;
  roadmapId: string;
  allocationId?: string;
  roadmapVersionId?: string;
  logicalActivityId?: string;
  placementId?: string;
  studentId: string;
  studentName: string;
  studentProfile?: {
    userId: string;
    displayName: string;
    avatarUrl?: string;
  };
  textContent?: string | null;
  fileIds?: string[];
  files?: AssignmentSubmissionFile[];
  fileUrls?: string[];
  status: string;
  grade?: number | null;
  feedback?: string | null;
  submittedAt: string;
}

export interface CreateAssignmentRequest {
  title: string;
  description: string;
  type: AssignmentApiType;
  visible: boolean;
  startDate?: string;
  endDate?: string;
  allocationId?: string;
}

export interface UpdateAssignmentRequest {
  title: string;
  description: string;
  visible: boolean;
  startDate?: string;
  endDate?: string;
}

export interface SubmitAssignmentRequest {
  textContent?: string;
  fileIds?: string[];
  allocationId?: string;
  logicalActivityId?: string;
}

export interface AssignmentDetailResponse {
  assignment: Assignment;
}

export interface SubmissionListResponse {
  submissions: AssignmentSubmission[];
  total: number;
  currentPage?: number;
  totalPages?: number;
  pageSize?: number;
}

export interface SubmissionDetailResponse {
  submission: AssignmentSubmission;
}

/**
 * Query parameters for fetching assignments
 */
export interface AssignmentQueryParams {
  roadmapId?: string;
  allocationId?: string;
  visibility?: AssignmentVisibility;
  page?: number;
  size?: number;
  pageSize?: number;
}

/**
 * Query parameters for fetching submissions
 */
export interface SubmissionQueryParams {
  assignmentId: string;
  allocationId?: string;
  logicalActivityId?: string;
  page?: number;
  size?: number;
  pageSize?: number;
}
