import type { ApiResponse } from '../types/dto/api-response.dto';
import axiosInstance from './axios-instance';

export type StudyEvidence = {
  contentRevision: string;
  openedAt: string | null;
  completedAt: string | null;
  reachedEndAt: string | null;
  lastReadPosition: string | null;
  completionEvidenceType: 'READER_VERIFIED' | 'SELF_CONFIRMED' | 'VIDEO_SEQUENTIAL' | 'VIDEO_COVERAGE' | 'PDF_PAGE_COVERAGE' | null;
  activeStudyMillis: number;
  lastActiveAt: string | null;
  readerTracked: boolean;
  sessionId: string | null;
  coveredMillis: number;
  durationMillis: number;
  trackingSupported: boolean;
  resumePositionMillis: number;
  maxWatchedMillis?: number;
  pdfPageCount: number | null;
  validPdfPages: number;
  pdfPages: Record<string, { viewedZones: number; qualifiedMillis: number }>;
  contentManifest?: Array<{ blockIndex: number; type: string; textFingerprint: string; requiredMillis: number }>;
  contentBlockMillis?: Record<string, number>;
  contentCompletedWeightMillis?: number;
  contentTotalWeightMillis?: number;
  contentLocation?: { blockIndex: number | null; blockOffset: number | null; scrollOffset: number | null } | null;
};

export type ContentStartEvidence = {
  contentRevision: string;
  blockIndex: number;
  visible: boolean;
  focused: boolean;
};

export type StudyTarget = { roadmapId: string; nodeId: string; resourceId: string; allocationId?: string };
export type AllocationNodeActivity = {
  studentId: string;
  nodeId: string;
  activeStudyMillis: number;
  lastActiveAt: string | null;
  resources: Array<{
    resourceId: string;
    contentRevision: string;
    openedAt: string | null;
    completedAt: string | null;
    reachedEndAt: string | null;
    completionEvidenceType: StudyEvidence['completionEvidenceType'];
    activeStudyMillis: number;
    lastActiveAt: string | null;
  }>;
};

function path(target: StudyTarget) {
  const ids = [target.roadmapId, target.nodeId, target.resourceId].map(encodeURIComponent);
  const scope = target.allocationId ? `?allocationId=${encodeURIComponent(target.allocationId)}` : '';
  return `/roadmap/api/roadmaps/${ids[0]}/nodes/${ids[1]}/resources/${ids[2]}/study${scope}`;
}

function endpoint(target: StudyTarget, suffix: string) {
  const base = path(target);
  const index = base.indexOf('?');
  return index < 0 ? `${base}${suffix}` : `${base.slice(0, index)}${suffix}${base.slice(index)}`;
}

const event = () => ({ eventId: crypto.randomUUID() });

export const resourceStudyService = {
  allocationNodeActivity: (classId: string, allocationId: string, nodeId: string): Promise<ApiResponse<AllocationNodeActivity[]>> =>
    axiosInstance.get(`/roadmap/api/classes/${encodeURIComponent(classId)}/allocations/${encodeURIComponent(allocationId)}/study-activity?nodeId=${encodeURIComponent(nodeId)}`),
  evidence: (target: StudyTarget): Promise<ApiResponse<StudyEvidence>> =>
    axiosInstance.get(endpoint(target, '/evidence')),
  open: (target: StudyTarget, eventId: string = crypto.randomUUID(), startEvidence?: ContentStartEvidence): Promise<ApiResponse<StudyEvidence>> =>
    axiosInstance.post(endpoint(target, '/sessions'), { eventId, ...(startEvidence ? { startEvidence } : {}) }),
  position: (target: StudyTarget, sessionId: string, position: {
    eventId?: string;
    page?: number; totalPages?: number; offset?: number;
    visible: boolean; focused: boolean; interacted?: boolean;
    pageCount?: number; pages?: Array<{ page: number; viewedZones: number; qualifiedMillis: number }>;
    sequence?: number; contentRevision?: string;
    contentBlocks?: Array<{ blockIndex: number; sessionQualifiedMillis: number }>;
    contentLocation?: { blockIndex: number | null; blockOffset: number | null; scrollOffset: number | null };
  }): Promise<ApiResponse<StudyEvidence>> =>
    axiosInstance.post(endpoint(target, `/sessions/${encodeURIComponent(sessionId)}/activity`), { ...event(), ...position }),
  videoPulse: (target: StudyTarget, sessionId: string, pulse: {
    sequence: number; startMillis: number; endMillis: number; playing: boolean;
    visible: boolean; focused: boolean; seeking: boolean;
  }, eventId: string = crypto.randomUUID()): Promise<ApiResponse<StudyEvidence>> =>
    axiosInstance.post(endpoint(target, `/sessions/${encodeURIComponent(sessionId)}/video-pulse`), { eventId, ...pulse }),
  reachedEnd: (target: StudyTarget, sessionId: string): Promise<ApiResponse<StudyEvidence>> =>
    axiosInstance.post(endpoint(target, `/sessions/${encodeURIComponent(sessionId)}/reached-end`), event()),
  complete: (target: StudyTarget, sessionId: string): Promise<ApiResponse<StudyEvidence>> =>
    axiosInstance.post(endpoint(target, `/sessions/${encodeURIComponent(sessionId)}/complete`), event()),
  confirmComplete: (target: StudyTarget): Promise<ApiResponse<StudyEvidence>> =>
    axiosInstance.post(endpoint(target, '/confirm-complete'), event()),
  close: (target: StudyTarget, sessionId: string): Promise<ApiResponse<StudyEvidence>> =>
    axiosInstance.post(endpoint(target, `/sessions/${encodeURIComponent(sessionId)}/close`)),
};
