import type { EdgeMarkerType } from '@xyflow/react';
import type { CSSProperties } from 'react';
import type { Resource } from '../Node';

export type RoadmapResponse = {
  id: string;
  name: string;
  description?: string;
  nodes: NodeResponse[];
  edges: EdgeResponse[];
  scope: string;
  category: RoadmapCategory | null;
  ownerId: string;
  permission?: string | null;
  imageUrl?: string;
  totalStar: number;
  starred?: boolean;
  /**
   * Optional list fields. undefined = the server does not send them (older backend);
   * null = the server has no source for this viewer (for example not published yet).
   */
  preview?: RoadmapPreview | null;
  progress?: RoadmapProgress | null;
  updatedAt?: string | null;
  hasPublished?: boolean;
  classId?: string;
  className?: string;
  allocationId?: string;
  publishedAvailable?: boolean;
  /** Shared list only: every class assignment and direct share that reaches this roadmap. */
  sources?: RoadmapSource[] | null;
};

/** One way of reaching a shared roadmap; progress and schedule are never combined across sources. */
export type RoadmapSource = {
  kind: "CLASS" | "DIRECT";
  classId?: string | null;
  className?: string | null;
  groupId?: string | null;
  groupName?: string | null;
  allocationId?: string | null;
  publishedAvailable?: boolean | null;
  progress?: RoadmapProgress | null;
  startAt?: string | null;
  /** Deadline of the whole assignment; node and activity deadlines are not included. */
  deadlineAt?: string | null;
};

export type RoadmapPreviewNode = {
  id: string;
  label: string;
  x: number | null;
  y: number | null;
  width: number | null;
  height: number | null;
  /** TOPIC_NODE = learning topic, NO_TOPIC_NODE = title/start/end node. Optional for older backends. */
  type?: "TOPIC_NODE" | "NO_TOPIC_NODE" | null;
  /** Number of learning resources on the node. Optional for older backends. */
  resourceCount?: number;
};

export type RoadmapPreview = {
  nodes: RoadmapPreviewNode[];
  edges: Array<{ source: string; target: string }>;
};

/** Self-study progress of the caller: DONE nodes out of the nodes of the preview source. */
export type RoadmapProgress = { done: number; total: number };

export type RoadmapListSort = "updated" | "name";

export type RoadmapDraftResponse = RoadmapResponse & {
  roadmapId: string;
  baseRoadmapVersionId?: string | null;
  basePublishEventId?: string | null;
  latestRoadmapVersionId?: string | null;
  checkpointId?: string | null;
  checkpointSequence: number;
  updatedAt?: string | null;
  attachments?: RoadmapActivityAttachment[];
};

export type RoadmapActivityAttachment = {
  id?: string;
  logicalActivityId: string;
  scope: "ROADMAP" | "NODE";
  nodeId?: string | null;
  assetType: "QUIZ" | "ASSIGNMENT" | "FLASHCARD";
  assetId: string;
  position: number;
  requiredVideoResourceIds?: string[];
};

export type AttachRoadmapActivityRequest = Omit<RoadmapActivityAttachment, "logicalActivityId">;

export type RoadmapPublishedResponse = {
  roadmapId: string;
  publishEventId?: string | null;
  checkpointId: string;
  checkpointSequence: number;
  name: string;
  description?: string;
  nodes: NodeResponse[];
  edges: EdgeResponse[];
  category: RoadmapCategory | null;
  publishedBy?: string;
  publishedAt?: string;
  attachments?: RoadmapActivityAttachment[];
  lastPublishChanges?: Array<{ type: string; logicalId?: string | null }>;
};

export type PlacementImpact = {
  placementId: string; allocationId: string; classId: string | null; assetType: "QUIZ" | "ASSIGNMENT";
  assetId: string; logicalActivityId: string; removedNodeId: string;
  availableNodes: Array<{ nodeId: string; label: string }>;
};
export type PlacementResolution = { allocationId: string; action: "MOVE_TO_NODE" | "HIDE"; targetNodeId?: string | null };

export type RoadmapAttachmentConflict = {
  logicalActivityId: string;
  assetType: "QUIZ" | "ASSIGNMENT" | "FLASHCARD";
  draftAssetId: string;
  publishedAssetId: string;
  nodeId?: string | null;
  scope: "ROADMAP" | "NODE";
};

export type CreateRoadmapRequest = {
  name: string;
  description: string;
  roadmapCategoryId: string;
  teacherIds: string[];
  studentIds: string[];
};

export type EditRoadmapRequest = {
  name: string;
  description: string;
  roadmapCategoryId: string;
};

export type NodeRequest = {
  nodeId: string;
  content?: string | undefined;
  label: string | undefined;
  trackingStatus?: string | undefined;
  nodeType?: string;
  resources?: Resource[];
  style: {
    position: {
      x: number | undefined;
      y: number | undefined;
    };
    measured: {
      width: number | undefined;
      height: number | undefined;
    };
    type: string | undefined;
    decoration: CSSProperties | undefined;
    zIndex?: number;
    locked?: boolean;
  };
};
export type EdgeRequest = {
  edgeId: string;
  source: string;
  target: string;
  style: {
    sourceHandle: string | null | undefined;
    targetHandle: string | null | undefined;
    type: string | undefined;
    animated: boolean | undefined;
    decoration: CSSProperties | undefined;
    markerEnd: EdgeMarkerType | undefined;
    markerStart: EdgeMarkerType | undefined;
    [key: string]: unknown;
  };
};
export type NodeResponse = {
  nodeId: string;
  content?: string | undefined;
  label: string | undefined;
  trackingStatus?: string | undefined;
  nodeType?: string;
  resources?: Resource[];
  style: {
    position: {
      x: number | undefined;
      y: number | undefined;
    };
    measured: {
      width: number | undefined;
      height: number | undefined;
    };
    type: string | undefined;
    decoration: CSSProperties | undefined;
    zIndex?: number;
    locked?: boolean;
  };
};

export type EdgeResponse = {
  edgeId: string;
  source: string;
  target: string;
  style: {
    sourceHandle: string | null | undefined;
    targetHandle: string | null | undefined;
    type: string | undefined;
    animated: boolean | undefined;
    decoration: CSSProperties | undefined;
    markerEnd: EdgeMarkerType | undefined;
    markerStart: EdgeMarkerType | undefined;
    [key: string]: unknown;
  };
};

export type RoadmapCategory = {
  id: string;
  name: string;
  description: string;
  groupId?: string | null;
  groupName?: string;
};

export type FileResponse = {
  originalFileName: string;
  url: string;
};

export type AddRoadmapResourceRequest = {
  url: string;
  title?: string;
  type?: string;
  fileId?: string;
};

export type RoadmapResourceResponse = {
  id: string;
  fileId?: string;
  url: string;
  title?: string;
  type?: string;
  addedAt?: string;
  addedBy?: string;
};

export type UpdateRoadmapImageRequest = {
  imageUrl: string;
};

export type UpdateRoadmapImageResponse = {
  imageUrl: string;
};

export type RoadmapTrackingProgressResponse = {
  roadmapId: string;
  allocationId?: string;
  roadmapVersionId?: string;
  nodeTrackingStatus: NodeTrackingResponse[];
};

export const NodeTrackingEnum = {
  PENDING: 'PENDING',
  IN_PROGRESS: 'IN_PROGRESS',
  DONE: 'DONE',
  SKIP: 'SKIP',
} as const;

export type NodeTracking =
  (typeof NodeTrackingEnum)[keyof typeof NodeTrackingEnum];

export type NodeTrackingResponse = {
  nodeId: string;
  trackingStatus: NodeTracking;
  allocationId?: string;
  roadmapVersionId?: string;
};
export type NodeTrackingUpdate = {
  nodeId: string;
  status: NodeTracking;
  allocationId?: string;
};

export const AccessStatusRoadmapEnum = {
  PUBLIC: 'PUBLIC',
  GROUP: 'GROUP',
} as const;

export type AccessStatusRoadmap =
  (typeof AccessStatusRoadmapEnum)[keyof typeof AccessStatusRoadmapEnum];

export const AccessPermissionEnum = {
  VIEW: 'VIEW',
  EDIT: 'EDIT',
} as const;

export type AccessPermission =
  (typeof AccessPermissionEnum)[keyof typeof AccessPermissionEnum];

export type RoadmapAccessPermission = {
  userId: string;
  permission: AccessPermission;
};

export type RoadmapInfo = {
  name: string;
  description: string;
  category: RoadmapCategory | null;
};

export type RoadmapInfoBrief = {
  id: string;
  name: string;
};

export type SaveGeneratedRoadmapResponse = {
  id: string;
  name: string;
  description: string;
};

export type RoadmapReactionResponse = {
  id: string;
  userId: string;
  roadmapId: string;
  content: string;
  isDeleted: boolean;
  actorProfile: {
    userId: string;
    displayName: string;
    avatarUrl: string;
  };
  createdDate: string;
  updatedDate: string;
};

// Roadmap Notes
export type RoadmapNoteResponse = {
  id: string;
  roadmapId: string;
  userId: string;
  content: string;
  createdDate: string;
  updatedDate: string;
};

export type CreateRoadmapNoteRequest = {
  content: string;
};

export type UpdateRoadmapNoteRequest = {
  content: string;
};

export const RoleEnum = {
  STUDENT: 'STUDENT',
  TEACHER: 'TEACHER',
} as const;

export type Role = (typeof RoleEnum)[keyof typeof RoleEnum];

export type AddTeacherRequest = {
  userId: string;
  permission?: AccessPermission;
};

export type AddStudentRequest = {
  userId: string;
  permission?: AccessPermission;
};

export type UpdateUserRoleRequest = {
  role: Role;
};

export type RolePermissionResponse = {
  userId: string;
  permission: AccessPermission;
  role: Role;
};

export type RemoveRoadmapPermissionResponse = {
  userId: string;
  removed: boolean;
};

export type ImportJobStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'PARTIAL';

export type ImportError = {
  rowIndex: number;
  email: string;
  errorMessage: string;
};

export type ImportJobResponse = {
  jobId: string;
  status: ImportJobStatus;
  totalRows: number;
  successCount: number;
  failureCount: number;
  errors: ImportError[];
  createdAt: string;
  completedAt: string | null;
};

export type RoadmapFocusTrackingResponse = {
  id: string;
  roadmapId: string;
  userId: string;
  claimTargetMinutes: number;
  focusedMinutes: number;
  claimReached: boolean;
  trashSession: boolean;
  createdDate: string;
};

export type CreateFocusSessionRequest = {
  claimTargetMinutes: number;
};

export type UpdateFocusedMinutesRequest = {
  focusedMinutes: number;
};

export type FocusSessionStatisticsResponse = {
  totalSessions: number;
  validSessions: number;
  trashSessions: number;
  reachedClaimSessions: number;
  totalFocusedMinutes: number;
  totalClaimTargetMinutes: number;
};
