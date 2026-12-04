import NodeSavedActions from "../../../../learning/my-learning/NodeSavedActions";
import DOMPurify from "dompurify";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useAnimationControls, useReducedMotion } from "framer-motion";
import DirectionalTabPanel from "../../../../../components/Transitions/DirectionalTabPanel";
import { FaBookOpen, FaCheckCircle, FaClipboardCheck, FaCommentDots, FaHistory, FaLayerGroup, FaPlay, FaPlus, FaQuestionCircle, FaTimesCircle } from "react-icons/fa";
import { IoChevronBack, IoChevronForward, IoCloseSharp } from "react-icons/io5";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { useAppSelector } from "../../../../../store/hooks";
import type { NodeTracking, RoadmapPublishedResponse, RoadmapActivityAttachment } from "../../../../../types/dto/roadmap.dto";
import type { Resource } from "../../../../../types/Node";
import type { GetQuizAttemptResponse, Quiz, QuizAttemptSummaryEntry, QuizFormData } from "../../../../../types/dto/quiz";
import type { KnowledgeCheckDraft } from "../../../../learning/knowledge-check/knowledge-check-draft";
import { toQuizQuestionCopies } from "../../../../learning/knowledge-check/knowledge-check-quiz-adapter";
import { RoadmapService } from "../../../../../service/roadmap.service";
import { getResourceHref, isResourcePreviewable } from "../../nodes/resource-link";
import { QuizService } from "../../../../../service/quiz.service";
import AssignmentService from "../../../../../service/assignment.service";
import FlashcardService from "../../../../../service/flashcard.service";
import { classroomService, type AllocationActivity } from "../../../../classes/class.service";
import { resourceStudyService, type StudyEvidence } from "../../../../../service/resource-study.service";
import type { AssignmentListItem } from "../../../../../types/dto/assignment";
import type { FlashcardSet } from "../../../../../types/dto/flashcard";
import { CreateQuizModal } from "../../quizz/CreateQuizModal";
import LearningAssistantMascot from "./LearningAssistantMascot";
import { MaterialsWorkspace } from "../../../../../pages/LearningMaterialsPage";
import { loadNodeQuizzes } from "../../../../learning/utils/load-node-quizzes";
import StatusDropdown from "./StatusDropdown";
import AIChatPanel from "./AIChatPanel";
import NodeCommentSection from "../../../../../components/Comments/NodeCommentSection";
import NodeContentStudy from "./NodeContentStudy";
import ResourceStudyLink from "../../resources/ResourceStudyLink";
import { READING_TRACKING_ENABLED, VIDEO_TRACKING_ENABLED } from "../../resources/temporary-reading-mode";
import useComments from "../../../hooks/useComments";
import { createPortal } from "react-dom";
import { loadItemConfigs } from "../../../class-resources";

const ALLOWED_IFRAME_HOSTS = new Set([
  "www.youtube.com",
  "youtube.com",
  "www.youtube-nocookie.com",
  "youtube-nocookie.com",
]);

type ActivityFilter = "ALL" | "TO_DO" | "COMPLETED" | "QUIZ" | "ASSIGNMENT" | "FLASHCARD";
type ActivityCounts = { QUIZ: number; ASSIGNMENT: number; FLASHCARD: number };
const EMPTY_ACTIVITY_COUNTS: ActivityCounts = { QUIZ: 0, ASSIGNMENT: 0, FLASHCARD: 0 };
const EMPTY_RESOURCES: Resource[] = [];
type ResourceEvidenceEntry = { status: "loading" | "loaded" | "error"; evidence?: StudyEvidence };

function resourceEvidenceKey(userId: string | undefined, allocationId: string | undefined, roadmapId: string, nodeId: string, resource: Resource) {
  return JSON.stringify([userId ?? "", allocationId ?? null, roadmapId, nodeId, resource.resourceId,
    resource.kind?.toUpperCase() ?? "", resource.fileId ?? null, resource.url ?? null]);
}

function atPositions<T extends { id: string; logicalActivityId?: string | null }>(rows: T[], positions: RoadmapActivityAttachment[], type: RoadmapActivityAttachment["assetType"]) {
  return positions.filter(item => item.assetType === type).flatMap(item => {
    const row = rows.find(value => value.id === item.assetId && (!value.logicalActivityId || value.logicalActivityId === item.logicalActivityId));
    return row ? [{ ...row, logicalActivityId: item.logicalActivityId }] : [];
  });
}

function quizProgress(attempts: QuizAttemptSummaryEntry[]) {
  const pendingStatuses = new Set(["AI_PENDING", "CREDIT_PENDING", "GRADING_CLAIMED", "GRADING"]);
  const completed = attempts.filter((attempt) => attempt.submittedAt && attempt.score != null &&
    !pendingStatuses.has(attempt.gradingStatus ?? ""));
  const highestScore = completed.reduce<number | undefined>((best, attempt) =>
    best === undefined || (attempt.score ?? -1) > best ? attempt.score : best, undefined);
  return {
    attemptsCount: attempts.length,
    isPassed: attempts.some((attempt) => attempt.isPassed === true),
    highestScore,
    hasResults: completed.length > 0,
    pendingGrading: attempts.some((attempt) => pendingStatuses.has(attempt.gradingStatus ?? "")),
  };
}

const sanitizeNodeContent = (content: string) => {
  const sanitized = DOMPurify.sanitize(content, {
    ADD_TAGS: ["iframe"],
    ADD_ATTR: [
      "allow",
      "allowfullscreen",
      "frameborder",
      "height",
      "referrerpolicy",
      "scrolling",
      "src",
      "title",
      "width",
    ],
  });

  if (typeof window === "undefined") {
    return sanitized;
  }

  const container = window.document.createElement("div");
  container.innerHTML = sanitized;

  container.querySelectorAll("iframe").forEach((iframe) => {
    const src = iframe.getAttribute("src");
    if (!src) {
      iframe.remove();
      return;
    }

    try {
      const url = new URL(src, window.location.origin);
      const isYoutubeEmbed =
        ALLOWED_IFRAME_HOSTS.has(url.hostname) &&
        url.pathname.startsWith("/embed/");

      if (!isYoutubeEmbed) {
        iframe.remove();
        return;
      }

      iframe.setAttribute("loading", "lazy");
      iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
      iframe.setAttribute("allowfullscreen", "true");
    } catch {
      iframe.remove();
    }
  });

  return container.innerHTML;
};

function ContentView({
  id,
  content,
  resources = EMPTY_RESOURCES,
  resourcesOnly = false,
  setOpenContent,
  onTrackingChange,
  nodeTitle,
  initialTrackingStatus,
  onPrev,
  onNext,
  hasPrev,
  hasNext,
  readOnly = false,
  contentReadOnly = false,
  historyReadOnly = false,
  publishedPreview = false,
  learningMode = false,
  roadmapId: roadmapIdProp,
  publishedSnapshot,
  workspaceMode = false,
  initialWorkspaceSection = "content",
}: {
  id: string;
  content: string | undefined;
  resources?: Resource[];
  resourcesOnly?: boolean;
  setOpenContent: (openContent: boolean) => void;
  onTrackingChange?: () => void;
  nodeTitle?: string;
  initialTrackingStatus?: NodeTracking;
  onPrev?: () => void;
  onNext?: () => void;
  hasPrev?: boolean;
  hasNext?: boolean;
  readOnly?: boolean;
  contentReadOnly?: boolean;
  historyReadOnly?: boolean;
  publishedPreview?: boolean;
  learningMode?: boolean;
  roadmapId?: string;
  publishedSnapshot?: RoadmapPublishedResponse;
  workspaceMode?: boolean;
  initialWorkspaceSection?: "content" | "resources" | "activities" | "discussion";
}) {
  const readingExitHandler = useRef<(() => Promise<boolean>) | null>(null);
  const registerReadingExit = useCallback((handler: (() => Promise<boolean>) | null) => {
    readingExitHandler.current = handler;
  }, []);
  const requestContentExit = useCallback((afterExit: () => void) => {
    void (async () => {
      const allowed = readingExitHandler.current ? await readingExitHandler.current() : true;
      if (allowed) afterExit();
    })();
  }, []);
  const closeContent = useCallback(() => requestContentExit(() => setOpenContent(false)), [requestContentExit, setOpenContent]);
  const navigateContent = useCallback((navigate?: () => void) => {
    if (navigate) requestContentExit(navigate);
  }, [requestContentExit]);
  const [trackingStatus, setTrackingStatus] = useState<NodeTracking | undefined>(
    initialTrackingStatus,
  );
  const trackingStatusRef = useRef(initialTrackingStatus);
  const onTrackingChangeRef = useRef(onTrackingChange);
  onTrackingChangeRef.current = onTrackingChange;
  const roadmapIdFromView = useAppSelector((state) => state.roadmap.view.roadmapId);
  const roadmapId = roadmapIdProp || roadmapIdFromView;
  const userRole = useAppSelector((state) => state.auth.user.profile?.role);
  const userId = useAppSelector((state) => state.auth.user.profile?.uid);
  const reduceMotion = useReducedMotion();
  const [isAIChatOpen, setIsAIChatOpen] = useState(false);
  const [aiPanelWidth, setAiPanelWidth] = useState(400);
  const [isAIResizing, setIsAIResizing] = useState(false);
  const workspaceMainRef = useRef<HTMLElement>(null);
  const [isCommentPopupOpen, setIsCommentPopupOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<"content" | "resources" | "activities" | "discussion">(resourcesOnly ? "resources" : initialWorkspaceSection);
  const workspaceSectionControls = useAnimationControls();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [nodeQuizzes, setNodeQuizzes] = useState<Quiz[]>([]);
  const [nodeLearningItems, setNodeLearningItems] = useState<AllocationActivity[]>([]);
  const [nodeAssignments, setNodeAssignments] = useState<AssignmentListItem[]>([]);
  const [nodeFlashcards, setNodeFlashcards] = useState<FlashcardSet[]>([]);
  const [publishedActivityCounts, setPublishedActivityCounts] = useState<ActivityCounts>(EMPTY_ACTIVITY_COUNTS);
  const [activitiesLoading, setActivitiesLoading] = useState(false);
  const [activityErrors, setActivityErrors] = useState<string[]>([]);
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>("ALL");
  const [openLearningPanel, setOpenLearningPanel] = useState<"resources" | "activities" | null>(null);
  const [resourceEvidence, setResourceEvidence] = useState<Record<string, ResourceEvidenceEntry>>({});
  const resourceEvidenceCache = useRef(new Map<string, ResourceEvidenceEntry>());
  const resourceEvidenceHandlers = useRef(new Map<string, (evidence: StudyEvidence) => void>());
  const [nodeContentEvidenceLoading, setNodeContentEvidenceLoading] = useState(false);
  const [nodeContentConfirming, setNodeContentConfirming] = useState(false);
  const [nodeContentEvidence, setNodeContentEvidence] = useState<StudyEvidence | null>(null);
  const [nodeContentConfirmError, setNodeContentConfirmError] = useState<string | null>(null);
  const [isQuizListOpen, setIsQuizListOpen] = useState(false);
  const [aiLibrary, setAiLibrary] = useState(false);
  const [aiLibraryActive, setAiLibraryActive] = useState(false);
  const [isCreateQuizOpen, setIsCreateQuizOpen] = useState(false);
  const [historyActiveAttempts, setHistoryActiveAttempts] = useState<Record<string, GetQuizAttemptResponse>>({});
  const [isLoadingQuizzes, setIsLoadingQuizzes] = useState(false);
  const [quizListError, setQuizListError] = useState("");
  const quizRequest = useRef(0);
  useEffect(() => {
    setNodeQuizzes([]); setQuizListError(""); setAiLibrary(false); setAiLibraryActive(false);
    return () => { quizRequest.current = quizRequest.current + 1; };
  }, [id, roadmapId, userRole]);
  const [historyByQuiz, setHistoryByQuiz] = useState<Record<string, QuizAttemptSummaryEntry[]>>({});
  const [loadingHistoryFor, setLoadingHistoryFor] = useState<string | null>(null);
  const [openHistoryFor, setOpenHistoryFor] = useState<string | null>(null);
  const historyCache = useRef<Record<string, QuizAttemptSummaryEntry[]>>({});
  const [panelWidth, setPanelWidth] = useState(720);
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const allocationId = searchParams.get("allocationId") ?? undefined;
  const personalTeacherLearning = userRole === "TEACHER" && learningMode && !allocationId;
  const isTeacher = userRole === "TEACHER" && !personalTeacherLearning;
  const requestedResource = searchParams.get("resourceId");
  const requestedNode = searchParams.get("nodeId");
  useEffect(() => {
    if (!allocationId || requestedNode !== id || !requestedResource) return;
    if (workspaceMode) {
      setActiveSection("resources");
      setOpenLearningPanel("resources");
    }
    const card = document.getElementById(`class-resource-${id}-${requestedResource}`);
    card?.scrollIntoView?.({ block: "nearest" });
  }, [allocationId, id, requestedNode, requestedResource, workspaceMode]);
  const scopeQuery = (logicalActivityId?: string) => allocationId ? `?allocationId=${encodeURIComponent(allocationId)}${logicalActivityId ? `&logicalActivityId=${encodeURIComponent(logicalActivityId)}` : ""}` : "";
  const workspaceReturnTo = (section: "resources" | "activities" = "activities") => {
    const params = new URLSearchParams(location.search);
    params.set("workspaceNodeId", id);
    params.set("workspaceSection", section);
    return `${location.pathname}?${params.toString()}${location.hash}`;
  };
  const renderAllocationSchedule = (logicalActivityId?: string) => {
    if (!allocationId || !logicalActivityId || historyReadOnly) return null;
    const item = nodeLearningItems.find(value => value.logicalActivityId === logicalActivityId);
    return <p className="mt-2 text-xs text-[var(--foreground-muted)]">{item ? `${item.required ? "Required" : "Optional"} · ${item.effectiveDeadlineAt ? `Due ${new Date(item.effectiveDeadlineAt).toLocaleString()}` : "No deadline"}` : "Schedule unavailable"}</p>;
  };
  const classId = searchParams.get("classId") ?? undefined;
  const [contentSchedule, setContentSchedule] = useState<{ required: boolean; deadline: string | null } | null>(null);
  const [contentScheduleError, setContentScheduleError] = useState(false);
  useEffect(() => {
    let active = true;
    setContentSchedule(null); setContentScheduleError(false);
    if (!classId || !allocationId || historyReadOnly || publishedPreview) return;
    Promise.all([classroomService.publishedAllocation(classId, allocationId), loadItemConfigs(classId, allocationId)])
      .then(([result, configs]) => {
        if (!active) return;
        const config = configs.find(item => item.type === "CONTENT" && item.nodeId === id);
        setContentSchedule({ required: config?.required ?? true, deadline: config?.deadlineAt ?? result.allocation.nodeDeadlines?.[id] ?? result.allocation.deadlineAt ?? null });
      }).catch(() => { if (active) setContentScheduleError(true); });
    return () => { active = false; };
  }, [classId, allocationId, id, historyReadOnly, publishedPreview]);
  const roadmapVersionId = searchParams.get("roadmapVersionId") ?? undefined;
  const [isResizing, setIsResizing] = useState(false);
  const resizeAIPanel = (clientX: number) => {
    const main = workspaceMainRef.current;
    if (!main) return;
    const maximum = Math.floor(main.clientWidth / 2);
    const minimum = Math.min(320, maximum);
    setAiPanelWidth(Math.max(minimum, Math.min(maximum, main.getBoundingClientRect().right - clientX)));
  };
  const handleAIResizeKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const maximum = Math.floor((workspaceMainRef.current?.clientWidth ?? 800) / 2);
    const minimum = Math.min(320, maximum);
    const next = aiPanelWidth + (event.key === "ArrowLeft" ? 24 : -24);
    setAiPanelWidth(Math.max(minimum, Math.min(maximum, next)));
  };
  const effectiveAiPanelWidth = Math.min(aiPanelWidth, Math.floor((workspaceMainRef.current?.clientWidth ?? 800) / 2));
  const activityPreviewOnly = publishedPreview || isTeacher;
  const canOpenLearningPanels = publishedPreview || (!readOnly && !historyReadOnly);
  const workspaceSections = [
    { id: "content" as const, label: "Content", icon: <FaBookOpen /> },
    ...(canOpenLearningPanels || resourcesOnly ? [{ id: "resources" as const, label: "Resources", icon: <FaBookOpen /> }] : []),
    ...(canOpenLearningPanels ? [{ id: "activities" as const, label: "Activities", icon: <FaLayerGroup /> }] : []),
    ...(!readOnly && !historyReadOnly ? [{ id: "discussion" as const, label: "Discussion", icon: <FaCommentDots /> }] : []),
  ];
  const studyTarget = (resource: Resource) => (!isTeacher || personalTeacherLearning) && !historyReadOnly
    && !publishedPreview && roadmapId && resource.resourceId
    ? { roadmapId, nodeId: id, resourceId: resource.resourceId, allocationId } : undefined;
  const canConfirmNodeContent = !READING_TRACKING_ENABLED && (userRole === "STUDENT" || personalTeacherLearning) && learningMode
    && !historyReadOnly && !publishedPreview && Boolean(roadmapId);

  const reconcileNodeCompletion = useCallback(async (refreshOutlineAfter = false) => {
    if ((userRole !== "STUDENT" && !personalTeacherLearning) || !learningMode || historyReadOnly || publishedPreview || !roadmapId) return;
    let trackingChanged = false;
    try {
      const response = await RoadmapService.reconcileNodeCompletion(roadmapId, id, allocationId);
      if (response.result?.trackingStatus) {
        const nextStatus = response.result.trackingStatus;
        setTrackingStatus(nextStatus);
        if (trackingStatusRef.current !== nextStatus) {
          trackingStatusRef.current = nextStatus;
          trackingChanged = true;
          onTrackingChangeRef.current?.();
        }
      }
    } catch {
      // Evidence remains saved; a later open or evidence update retries reconciliation.
    } finally {
      // Item evidence can change while the node remains IN_PROGRESS (for example,
      // when another required resource is still incomplete). Refresh the outline
      // after a successful learning mutation even when the node status is stable.
      if (refreshOutlineAfter && !trackingChanged) onTrackingChangeRef.current?.();
    }
  }, [allocationId, historyReadOnly, id, learningMode, personalTeacherLearning, publishedPreview, roadmapId, userRole]);

  useEffect(() => {
    void reconcileNodeCompletion();
  }, [reconcileNodeCompletion]);

  useEffect(() => {
    setNodeContentEvidence(null);
    setNodeContentConfirmError(null);
    if (canConfirmNodeContent && roadmapId) {
      let cancelled = false;
      setNodeContentEvidenceLoading(true);
      void resourceStudyService.evidence({ roadmapId, nodeId: id, resourceId: "__node_content__", allocationId })
        .then((response) => {
          if (!cancelled) setNodeContentEvidence(response.result ?? null);
        })
        .catch(() => {
          if (!cancelled) setNodeContentConfirmError("Could not load completion status.");
        }).finally(() => { if (!cancelled) setNodeContentEvidenceLoading(false); });
      return () => { cancelled = true; };
    }
    setNodeContentEvidenceLoading(false);
  }, [allocationId, canConfirmNodeContent, content, id, roadmapId]);

  const confirmNodeContent = async () => {
    if (!canConfirmNodeContent || nodeContentEvidenceLoading || !nodeContentEvidence || nodeContentConfirming || nodeContentEvidence.completedAt) return;
    setNodeContentConfirming(true);
    setNodeContentConfirmError(null);
    try {
      const response = await resourceStudyService.confirmComplete({
        roadmapId: roadmapId!, nodeId: id, resourceId: "__node_content__", allocationId,
      });
      if (!response.result?.completedAt) throw new Error("Node content completion was not accepted.");
      setNodeContentEvidence(response.result);
      await reconcileNodeCompletion(true);
    } catch {
      setNodeContentConfirmError("Could not save completion. Please try again.");
    } finally {
      setNodeContentConfirming(false);
    }
  };

  useEffect(() => {
    if ((userRole !== "STUDENT" && !personalTeacherLearning) || historyReadOnly || publishedPreview || !roadmapId) return;

    const statusResources = resources.filter((resource) => (["PDF", "VIDEO"].includes(resource.kind?.toUpperCase() ?? "")
      && (resource.kind?.toUpperCase() === "PDF" || VIDEO_TRACKING_ENABLED))
      && Boolean(resource.fileId && resource.resourceId));
    for (const resource of statusResources) {
      const key = resourceEvidenceKey(userId, allocationId, roadmapId, id, resource);
      const cached = resourceEvidenceCache.current.get(key);
      if (cached) {
        setResourceEvidence((current) => current[key] ? current : { ...current, [key]: cached });
        continue;
      }

      const loading: ResourceEvidenceEntry = { status: "loading" };
      resourceEvidenceCache.current.set(key, loading);
      setResourceEvidence((current) => ({ ...current, [key]: loading }));
      void resourceStudyService.evidence({ roadmapId, nodeId: id, resourceId: resource.resourceId!, allocationId })
        .then((response) => {
          const next: ResourceEvidenceEntry = response.result
            ? { status: "loaded", evidence: response.result }
            : { status: "error" };
          resourceEvidenceCache.current.set(key, next);
          setResourceEvidence((current) => ({ ...current, [key]: next }));
        })
        .catch(() => {
          const next: ResourceEvidenceEntry = { status: "error" };
          resourceEvidenceCache.current.set(key, next);
          setResourceEvidence((current) => ({ ...current, [key]: next }));
        });
    }
  }, [allocationId, historyReadOnly, id, personalTeacherLearning, publishedPreview, resources, roadmapId, userId, userRole]);

  const handleResourceEvidenceChange = useCallback((key: string, evidence: StudyEvidence) => {
    const next: ResourceEvidenceEntry = { status: "loaded", evidence };
    resourceEvidenceCache.current.set(key, next);
    setResourceEvidence((current) => ({ ...current, [key]: next }));
    if (evidence.completedAt) void reconcileNodeCompletion(true);
  }, [reconcileNodeCompletion]);

  useEffect(() => {
    if ((!publishedPreview && (readOnly || historyReadOnly)) || !roadmapId) return;
    let cancelled = false;
    setActivitiesLoading(true);
    setActivityErrors([]);
    setNodeQuizzes([]);
    setNodeAssignments([]);
    setNodeFlashcards([]);
    setPublishedActivityCounts(EMPTY_ACTIVITY_COUNTS);

    const loadNodeActivities = async () => {
      try {
        const publishedRequest = publishedPreview && publishedSnapshot
          ? Promise.resolve(publishedSnapshot)
          : allocationId && classId
          ? classroomService.publishedAllocation(classId, allocationId).then((result) => result.published)
          : RoadmapService.getCurrentPublishedRoadmap(roadmapId).then((result) => result.result);
        const placementsRequest = !publishedPreview && allocationId && classId
          ? isTeacher
            ? classroomService.placements(classId, allocationId)
            : classroomService.studentPlacements(classId, allocationId)
          : Promise.resolve([]);
        const itemsRequest = !publishedPreview && !historyReadOnly && allocationId && classId
          ? classroomService.learningItems(classId, allocationId) : Promise.resolve([]);
        const [publishedResult, placementsResult, itemsResult] = await Promise.allSettled([publishedRequest, placementsRequest, itemsRequest]);
        if (publishedResult.status === "rejected") throw publishedResult.reason;
        const published = publishedResult.value;
        const placements = placementsResult.status === "fulfilled" ? placementsResult.value : [];
        const nextErrors = placementsResult.status === "rejected" ? ["class placements"] : [];
        if (itemsResult.status === "rejected") nextErrors.push("class learning schedule");
        if (cancelled || !published) return;
        setNodeLearningItems(itemsResult.status === "fulfilled" ? itemsResult.value : []);

        const isNodeAttachment = (activity: NonNullable<typeof published.attachments>[number]) =>
          activity.scope === "NODE" && activity.nodeId === id;
        const sharedActivities = (published.attachments ?? []).filter(isNodeAttachment);
        const nodePlacements = placements.filter((placement) => placement.active && placement.scope === "NODE" && placement.nodeId === id);
        const overriddenIds = new Set(placements.filter((placement) => placement.active && placement.overridesSharedActivity).map((placement) => placement.logicalActivityId));
        const effectiveNodeActivities = [
          ...sharedActivities.filter((item) => !overriddenIds.has(item.logicalActivityId)),
          ...nodePlacements,
        ].filter((item, index, all) => all.findIndex((candidate) =>
          allocationId ? candidate.logicalActivityId === item.logicalActivityId : candidate.assetType === item.assetType && candidate.assetId === item.assetId,
        ) === index);
        setPublishedActivityCounts({
          QUIZ: effectiveNodeActivities.filter((item) => item.assetType === "QUIZ").length,
          ASSIGNMENT: effectiveNodeActivities.filter((item) => item.assetType === "ASSIGNMENT").length,
          FLASHCARD: effectiveNodeActivities.filter((item) => item.assetType === "FLASHCARD").length,
        });
        const allowedIds = (type: "QUIZ" | "ASSIGNMENT" | "FLASHCARD") => new Set([
          ...sharedActivities.filter((item) => item.assetType === type && !overriddenIds.has(item.logicalActivityId)).map((item) => item.assetId),
          ...nodePlacements.filter((item) => item.assetType === type).map((item) => item.assetId),
        ]);
        const quizIds = allowedIds("QUIZ");
        const assignmentIds = allowedIds("ASSIGNMENT");
        const flashcardIds = allowedIds("FLASHCARD");
        if (publishedPreview || isTeacher) {
          const nodeAttachments = effectiveNodeActivities;
          const [quizzes, assignments, flashcards] = await Promise.all([
            Promise.allSettled(nodeAttachments.filter((item) => item.assetType === "QUIZ").map((item) => QuizService.getQuizById(item.assetId).then((response) => response.result))),
            Promise.allSettled(nodeAttachments.filter((item) => item.assetType === "ASSIGNMENT").map((item) => AssignmentService.getAssignment(item.assetId).then((response) => response.result).then((assignment) => assignment ? AssignmentService.mapAssignment(assignment) : null))),
            Promise.allSettled(nodeAttachments.filter((item) => item.assetType === "FLASHCARD").map((item) => FlashcardService.getTeacherSet(item.assetId).then((response) => response.result))),
          ]);
          if (cancelled) return;
          if (quizzes.some((result) => result.status === "rejected")) nextErrors.push("quizzes");
          if (assignments.some((result) => result.status === "rejected")) nextErrors.push("assignments");
          if (flashcards.some((result) => result.status === "rejected")) nextErrors.push("flashcards");
          const quizRows = quizzes.flatMap((result) => result.status === "fulfilled" && result.value ? [result.value] : []);
          const assignmentRows = assignments.flatMap((result) => result.status === "fulfilled" && result.value ? [result.value] : []);
          const flashcardRows = flashcards.flatMap((result) => result.status === "fulfilled" && result.value ? [result.value] : []);
          setNodeQuizzes(allocationId ? atPositions(quizRows, effectiveNodeActivities, "QUIZ") : quizRows);
          setNodeAssignments(allocationId ? atPositions(assignmentRows, effectiveNodeActivities, "ASSIGNMENT") : assignmentRows);
          setNodeFlashcards(allocationId ? atPositions(flashcardRows, effectiveNodeActivities, "FLASHCARD") : flashcardRows);
        } else {
          const [quizResult, assignmentResult, flashcardResult] = await Promise.allSettled([
            quizIds.size ? QuizService.getQuizzesByNodeId(id, { roadmapId, allocationId, roadmapVersionId }) : Promise.resolve({ result: [] }),
            assignmentIds.size ? AssignmentService.getStudentWorkspace({ roadmapId, allocationId, roadmapVersionId, page: 1, size: 100 }) : Promise.resolve({ result: { data: [] } }),
            flashcardIds.size ? FlashcardService.getAvailableSets() : Promise.resolve({ result: [] }),
          ]);
          if (cancelled) return;
          if (quizResult.status === "fulfilled") {
            const rows = (quizResult.value.result ?? []).filter(quiz => quizIds.has(quiz.id));
            if (allocationId && !historyReadOnly) {
              const scoped = await Promise.all(atPositions(rows, effectiveNodeActivities, "QUIZ").map(async quiz => {
                try {
                  const [history, active] = await Promise.all([QuizService.getStudentAttemptsForQuiz(quiz.id, allocationId, quiz.logicalActivityId),
                    QuizService.getActiveQuizAttempt(quiz.id, allocationId, undefined, quiz.logicalActivityId)]);
                  if (!Array.isArray(history.result) || !active.result) throw new Error("Quiz progress unavailable");
                  const progress = quizProgress(history.result);
                  return { ...quiz, scopedIsPassed: progress.isPassed, scopedAttemptsCount: progress.attemptsCount,
                    scopedHighestScore: progress.highestScore, scopedHasResults: progress.hasResults, scopedPendingGrading: progress.pendingGrading,
                    userStatus: undefined,
                    statusTakeQuiz: active.result.mode === "CONTINUE" ? "CONTINUE" as const : quiz.maxAttempts && progress.attemptsCount >= quiz.maxAttempts ? "EXHAUSTED" as const : "START" as const };
                } catch { nextErrors.push("quiz progress"); return { ...quiz, userStatus: undefined, statusTakeQuiz: undefined }; }
              }));
              if (cancelled) return;
              setNodeQuizzes(scoped);
            } else if (userRole === "STUDENT") {
              const personalAttempts = await Promise.all(rows.map(async quiz => {
                try {
                  const history = await QuizService.getStudentAttemptsForQuiz(quiz.id);
                  if (!Array.isArray(history.result)) throw new Error("Quiz progress unavailable");
                  const attempts = history.result.filter((attempt) => !attempt.allocationId);
                  const progress = quizProgress(attempts);
                  return { ...quiz, scopedIsPassed: progress.isPassed, scopedAttemptsCount: progress.attemptsCount,
                    scopedHighestScore: progress.highestScore, scopedHasResults: progress.hasResults, scopedPendingGrading: progress.pendingGrading };
                } catch {
                  nextErrors.push("quiz progress");
                  return quiz;
                }
              }));
              if (cancelled) return;
              setNodeQuizzes(personalAttempts);
            } else setNodeQuizzes(rows);
          }
          else nextErrors.push("quizzes");
          if (assignmentResult.status === "fulfilled") {
            const rows = AssignmentService.mapAssignments(assignmentResult.value.result?.data ?? []).filter(assignment => assignmentIds.has(assignment.id));
            setNodeAssignments(allocationId && !historyReadOnly ? atPositions(rows, effectiveNodeActivities, "ASSIGNMENT") : rows);
          }
          else nextErrors.push("assignments");
          if (flashcardResult.status === "fulfilled") setNodeFlashcards((flashcardResult.value.result ?? []).filter(set => flashcardIds.has(set.id)
            && (allocationId ? set.allocationId === allocationId && effectiveNodeActivities.some(item => item.logicalActivityId === set.logicalActivityId) : !set.allocationId)));
          else nextErrors.push("flashcards");
        }
        setActivityErrors(nextErrors);
      } catch {
        if (!cancelled) setActivityErrors(["Published activity data"]);
      } finally {
        if (!cancelled) {
          setActivitiesLoading(false);
          void reconcileNodeCompletion();
        }
      }
    };
    void loadNodeActivities();
    return () => { cancelled = true; };
  }, [allocationId, classId, historyReadOnly, id, isTeacher, location.pathname, publishedPreview, publishedSnapshot, readOnly, roadmapId, roadmapVersionId, reconcileNodeCompletion, userRole]);

  const comments = useComments(roadmapId || "");
  const nodeComments = comments.getCommentsForNode(id);
  const isNodeCommentsLoading = comments.isNodeCommentsLoading(id);
  const isQuizPassed = (quiz: Quiz) => Boolean(quiz.scopedIsPassed ?? quiz.userStatus?.isPassed);
  const completedQuizCount = nodeQuizzes.filter(isQuizPassed).length;
  const submittedAssignmentCount = nodeAssignments.filter((assignment) => Boolean(assignment.submissionId)).length;
  const trackedActivityCount = publishedActivityCounts.QUIZ + publishedActivityCounts.ASSIGNMENT;
  const completedTrackedActivityCount = completedQuizCount + submittedAssignmentCount;
  const hasQuizActivities = publishedActivityCounts.QUIZ > 0;
  const hasAssignmentActivities = publishedActivityCounts.ASSIGNMENT > 0;
  const hasFlashcardActivities = publishedActivityCounts.FLASHCARD > 0;
  const checklistDescription = [
    hasQuizActivities && "Quizzes are complete when passed.",
    hasAssignmentActivities && "Assignments are complete when submitted.",
    hasFlashcardActivities && "Flashcards are optional support and do not count toward progress.",
  ].filter(Boolean).join(" ");
  const trackedActivityPercent = trackedActivityCount === 0
    ? 0
    : Math.round((completedTrackedActivityCount / trackedActivityCount) * 100);
  const quizMatchesFilter = (quiz: Quiz) => activityFilter === "ALL"
    || activityFilter === "QUIZ"
    || (activityFilter === "COMPLETED" ? isQuizPassed(quiz) : activityFilter === "TO_DO" ? !isQuizPassed(quiz) : false);
  const assignmentMatchesFilter = (assignment: AssignmentListItem) => activityFilter === "ALL"
    || activityFilter === "ASSIGNMENT"
    || (activityFilter === "COMPLETED" ? Boolean(assignment.submissionId) : activityFilter === "TO_DO" ? !assignment.submissionId : false);
  const flashcardMatchesFilter = () => activityFilter === "ALL" || activityFilter === "FLASHCARD";
  const visibleQuizzes = nodeQuizzes.filter(quizMatchesFilter);
  const visibleAssignments = nodeAssignments.filter(assignmentMatchesFilter);
  const visibleFlashcards = flashcardMatchesFilter() ? nodeFlashcards : [];
  const hasVisibleActivities = visibleQuizzes.length + visibleAssignments.length + visibleFlashcards.length > 0;
  const publishedActivityCount = publishedActivityCounts.QUIZ + publishedActivityCounts.ASSIGNMENT + publishedActivityCounts.FLASHCARD;

  const handleUpdateStatusNode = async (value: NodeTracking) => {
    try {
      if (roadmapId) {
        const data = {
          nodeId: id,
          status: value,
          allocationId,
        };
        await RoadmapService.updateNodeTracking(roadmapId, data);
        setTrackingStatus(value);
        if (onTrackingChange) {
          onTrackingChange();
        }
      }
    } catch (e) {
      console.log(e);
    }
  };

  useEffect(() => {
    trackingStatusRef.current = initialTrackingStatus;
    setTrackingStatus(initialTrackingStatus);
  }, [initialTrackingStatus]);

  useEffect(() => {
    const initialSection = resourcesOnly ? "resources" : initialWorkspaceSection;
    setOpenLearningPanel(initialSection === "resources" || initialSection === "activities" ? initialSection : null);
    setActiveSection(initialSection);
    if (initialSection === "discussion" && !readOnly && !historyReadOnly) {
      comments.openNodeComments(id);
      setIsCommentPopupOpen(true);
    } else setIsCommentPopupOpen(false);
    setActivityFilter("ALL");
  }, [id, resourcesOnly, initialWorkspaceSection, readOnly, historyReadOnly]);

  const selectWorkspaceSection = (section: "content" | "resources" | "activities" | "discussion") => {
    const sectionOrder = ["content", "resources", "activities", "discussion"] as const;
    const previousIndex = sectionOrder.indexOf(activeSection);
    const nextIndex = sectionOrder.indexOf(section);
    if (workspaceMode && section !== activeSection && !reduceMotion) {
      const direction = nextIndex >= previousIndex ? 1 : -1;
      workspaceSectionControls.stop();
      workspaceSectionControls.set({ x: direction * 24, opacity: 0 });
      requestAnimationFrame(() => {
        void workspaceSectionControls.start({
          x: 0,
          opacity: 1,
          transition: { duration: 0.22, ease: "easeOut" },
        });
      });
    } else {
      workspaceSectionControls.set({ x: 0, opacity: 1 });
    }
    setActiveSection(section);
    setOpenLearningPanel(section === "resources" || section === "activities" ? section : null);
    if (section === "discussion") {
      comments.openNodeComments(id);
      setIsCommentPopupOpen(true);
    } else {
      setIsCommentPopupOpen(false);
    }
  };

  useEffect(() => {
    if (!isResizing) return;

    const handleMouseMove = (event: MouseEvent) => {
      const nextWidth = Math.min(
        Math.max(window.innerWidth - event.clientX, 420),
        Math.floor(window.innerWidth * 0.92),
      );
      setPanelWidth(nextWidth);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    document.body.style.userSelect = "none";
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      document.body.style.userSelect = "";
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isResizing]);

  const handleOpenCommentPopup = () => {
    comments.openNodeComments(id);
    setIsCommentPopupOpen(true);
  };

  const handleOpenFlashcards = async (set: FlashcardSet) => {
    if (activityPreviewOnly) return;
    try {
      const response = await (allocationId ? FlashcardService.startSession(set.id, allocationId, set.logicalActivityId ?? undefined) : FlashcardService.startSession(set.id));
      if (response.result) navigate(`/flashcards/study/${response.result.id}`, { state: { returnTo: workspaceReturnTo() } });
    } catch {
      toast.error("This flashcard set is not available yet.");
    }
  };

  const refreshNodeQuizzes = async () => {
    const request = ++quizRequest.current;
    setIsLoadingQuizzes(true); setQuizListError("");
    try {
      let records: Quiz[];
      if (isTeacher && !historyReadOnly) {
        records = await loadNodeQuizzes(roadmapId || "", id, true);
      } else {
        const response = await QuizService.getQuizzesByNodeId(id, {
          roadmapId: roadmapId || undefined,
          allocationId,
          roadmapVersionId,
        });
        if (response.code !== 1000 || !Array.isArray(response.result)) {
          throw new Error("Quiz list unavailable");
        }
        records = response.result;
      }
      if (request !== quizRequest.current) return;
      if (allocationId && !historyReadOnly) {
        records = await Promise.all(nodeLearningItems.filter(item => item.assetType === "QUIZ" && item.nodeId === id).flatMap(item => {
          const quiz = records.find(row => row.id === item.assetId);
          return quiz ? [{ ...quiz, logicalActivityId: item.logicalActivityId }] : [];
        }).map(async quiz => {
          const [history, active] = await Promise.all([
            QuizService.getStudentAttemptsForQuiz(quiz.id, allocationId, quiz.logicalActivityId),
            QuizService.getActiveQuizAttempt(quiz.id, allocationId, undefined, quiz.logicalActivityId),
          ]);
          if (!Array.isArray(history.result) || !active.result) throw new Error("Quiz progress unavailable");
          const progress = quizProgress(history.result);
          return { ...quiz, userStatus: undefined, scopedAttemptsCount: progress.attemptsCount,
            scopedIsPassed: progress.isPassed, scopedHighestScore: progress.highestScore,
            scopedHasResults: progress.hasResults, scopedPendingGrading: progress.pendingGrading,
            statusTakeQuiz: active.result.mode === "CONTINUE" ? "CONTINUE" as const : quiz.maxAttempts && progress.attemptsCount >= quiz.maxAttempts ? "EXHAUSTED" as const : "START" as const };
        }));
      }
      if (request !== quizRequest.current) return;
      setNodeQuizzes(records);
      if (historyReadOnly && allocationId && roadmapVersionId) {
        const attempts = await Promise.all(records.map(async (quiz) => {
          try {
            const response = await QuizService.getActiveQuizAttempt(quiz.id, allocationId, roadmapVersionId);
            return [quiz.id, response.result] as const;
          } catch {
            return [quiz.id, undefined] as const;
          }
        }));
        if (request === quizRequest.current) {
          setHistoryActiveAttempts(Object.fromEntries(attempts.filter((entry) => Boolean(entry[1])) as [string, GetQuizAttemptResponse][]));
        }
      }
    } catch {
      if (request === quizRequest.current) setQuizListError("Unable to load quizzes. Please retry.");
    } finally { if (request === quizRequest.current) setIsLoadingQuizzes(false); }
  };
  const handleOpenQuizList = async () => {
    setIsQuizListOpen(true);
    if (nodeQuizzes.length === 0) {
      await refreshNodeQuizzes();
    }
  };

  const handleAiPublished = () => {
    setIsCreateQuizOpen(false);
    setAiLibrary(false);
    setAiLibraryActive(false);
    setIsQuizListOpen(true);
    void refreshNodeQuizzes();
  };

  const handleCreateQuiz = async (data: QuizFormData) => {
    if (!roadmapId) return;
    setIsCreateQuizOpen(false);
    navigate("/quizzes/new/questions", {
      state: {
        pendingQuizCreation: {
          context: "NODE",
          roadmapId,
          nodeId: id,
          quiz: { ...data, roadmapId, nodeId: id, visible: false, startDate: undefined, endDate: undefined },
          requestId: crypto.randomUUID(),
        },
      },
    });
  };

  const handleAiQuizGenerated = (data: QuizFormData, result: KnowledgeCheckDraft) => {
    if (!roadmapId) return;
    setIsCreateQuizOpen(false);
    navigate("/quizzes/new/questions", {
      state: {
        pendingQuizCreation: {
          context: "NODE", roadmapId, nodeId: id,
          quiz: { ...data, roadmapId, nodeId: id, visible: false, startDate: undefined, endDate: undefined },
          requestId: crypto.randomUUID(),
        },
        copyQuizQuestions: toQuizQuestionCopies(result.items),
      },
    });
  };

  const quizHistoryKey = (quiz: Quiz) => `${quiz.id}::${allocationId ?? "personal"}::${allocationId ? quiz.logicalActivityId ?? "unresolved" : "all"}::${allocationId ? roadmapVersionId ?? "current" : "personal"}`;
  const loadQuizHistory = async (quiz: Quiz) => {
    const quizId = quiz.id;
    const key = quizHistoryKey(quiz);
    if (historyCache.current[key]) {
      setHistoryByQuiz((prev) => ({ ...prev, [key]: historyCache.current[key] }));
      return;
    }
    setLoadingHistoryFor(key);
    try {
      const response = await QuizService.getStudentAttemptsForQuiz(quizId, allocationId, allocationId ? quiz.logicalActivityId : undefined);
      const entries = response.result ?? [];
      historyCache.current[key] = entries;
      setHistoryByQuiz((prev) => ({ ...prev, [key]: entries }));
    } catch {
      historyCache.current[key] = [];
      setHistoryByQuiz((prev) => ({ ...prev, [key]: [] }));
    } finally {
      setLoadingHistoryFor((current) => current === key ? null : current);
    }
  };
  const handleToggleHistory = async (quiz: Quiz) => {
    const key = quizHistoryKey(quiz);
    if (openHistoryFor === key) {
      setOpenHistoryFor(null);
      return;
    }
    setOpenHistoryFor(key);
    await loadQuizHistory(quiz);
  };
  const handleViewQuizResults = async (quiz: Quiz) => {
    setIsQuizListOpen(true);
    const key = quizHistoryKey(quiz);
    setOpenHistoryFor(key);
    await loadQuizHistory(quiz);
  };

  if (resourcesOnly && !workspaceMode) {
    return (
      <div className="pointer-events-auto flex h-full w-full flex-col overflow-hidden rounded-l-2xl bg-white p-6 shadow-2xl">
        <header className="mb-5 flex items-start justify-between border-b border-ink-200 pb-4">
          <div><p className="text-xs font-semibold uppercase tracking-wide text-primary-700">Resource node</p><h2 className="mt-1 text-xl font-bold text-ink-900">{nodeTitle || "Learning Resources"}</h2><p className="mt-1 text-sm text-ink-600">Resources attached to this node.</p></div>
          <button type="button" onClick={closeContent} aria-label="Close resources" className="rounded-lg p-2 text-ink-600 transition-colors hover:bg-ink-100 hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"><IoCloseSharp className="h-6 w-6" /></button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto space-y-3">
          {resources.length ? [...resources].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((resource, index) => {
            const href = getResourceHref(resource);
            const evidenceKey = roadmapId && resource.resourceId
              ? resourceEvidenceKey(userId, allocationId, roadmapId, id, resource) : undefined;
            const completed = Boolean(evidenceKey && resourceEvidence[evidenceKey]?.evidence?.completedAt);
            const onEvidenceChange = evidenceKey
              ? (evidence: StudyEvidence) => handleResourceEvidenceChange(evidenceKey, evidence)
              : undefined;
            return <article id={resource.resourceId ? `class-resource-${id}-${resource.resourceId}` : undefined} key={resource.resourceId || `${resource.fileId || resource.url}-${index}`} className="rounded-xl border border-ink-200 bg-ink-50 p-4 transition-colors hover:border-primary-300 hover:bg-primary-50">
              {href ? <ResourceStudyLink resource={resource} target={studyTarget(resource)} onEvidenceChange={onEvidenceChange} label={resource.title} className="font-semibold text-primary-700 hover:text-primary-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500" /> : <span className="font-semibold text-ink-700">{resource.title}</span>}
              <p className="mt-1 text-xs text-ink-600">{resource.kind || "Resource"}{resource.purpose ? ` · ${resource.purpose}` : ""}{completed ? " · Done" : resource.required ? " · Required" : " · Optional"}{allocationId ? ` · ${resource.effectiveDeadlineAt ? `Due ${new Date(resource.effectiveDeadlineAt).toLocaleString()}` : "No deadline"}` : ""}</p>
              {!href && <p className="mt-1 text-xs text-amber-700">Preview is unavailable for this resource.</p>}
              {resource.fileId && !isResourcePreviewable(resource) && href && <p className="mt-1 text-xs text-ink-600">This file opens as a download because inline preview is unavailable.</p>}
            </article>;
          }) : <p className="rounded-xl border border-dashed border-ink-300 p-5 text-sm text-ink-500">No resources for this node.</p>}
        </div>
      </div>
    );
  }

  return (
    <div
      data-node-panel
      className={`pointer-events-auto relative flex h-full flex-col overflow-hidden border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] shadow-2xl ${workspaceMode ? "w-full rounded-2xl" : "max-w-[92vw] border-l-0 rounded-l-2xl p-6 md:p-8"}`}
      style={workspaceMode ? undefined : { width: panelWidth }}
    >
      {workspaceMode && <div className="flex shrink-0 items-center justify-between border-b border-[var(--border)] px-4 py-2.5 text-sm text-[var(--foreground-muted)] sm:px-6">
        <div className="flex min-w-0 items-center gap-2"><span className="truncate">Learning workspace</span><span aria-hidden="true">/</span><span className="truncate font-medium text-[var(--foreground)]">Roadmap</span>
          {(readOnly || contentReadOnly || historyReadOnly) && <span className="shrink-0 rounded-full border border-[var(--border)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide">Preview</span>}
        </div>
        <button type="button" onClick={closeContent} aria-label="Close learning workspace" className="ml-3 shrink-0 rounded-lg p-2 text-[var(--foreground-muted)] hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"><IoCloseSharp className="h-5 w-5" /></button>
      </div>}
      {!workspaceMode && <button
        type="button"
        aria-label="Resize content panel"
        onMouseDown={() => setIsResizing(true)}
        className="group absolute left-0 top-0 h-full w-3 -translate-x-1/2 cursor-ew-resize bg-transparent transition-colors hover:bg-primary-100/60"
      >
        <span className="absolute left-1/2 top-1/2 h-12 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink-200 opacity-0 transition-opacity group-hover:opacity-100" />
      </button>}
      <div className="flex min-h-0 flex-1 flex-row">
        {workspaceMode && <aside aria-label="Learning sections" className={`z-10 flex shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)] py-3 transition-[width] duration-200 ${isSidebarCollapsed ? "w-12 items-center px-1" : "w-12 px-1 sm:w-52 sm:px-3"}`}>
          <button type="button" onClick={() => setIsSidebarCollapsed((value) => !value)} aria-label={isSidebarCollapsed ? "Expand learning navigation" : "Collapse learning navigation"} aria-expanded={!isSidebarCollapsed} className="mb-3 self-end rounded-lg p-2 text-[var(--foreground-muted)] hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"><span aria-hidden="true">{isSidebarCollapsed ? "»" : "«"}</span></button>
          {workspaceSections.map(({ id: section, label, icon }) => <button key={section} type="button" onClick={() => selectWorkspaceSection(section)} aria-current={activeSection === section ? "page" : undefined} aria-label={label} title={isSidebarCollapsed ? label : undefined} className={`mb-1 flex min-h-10 items-center gap-3 rounded-xl px-3 text-left text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] ${activeSection === section ? "bg-primary-50 text-primary-800 dark:bg-[var(--surface-muted)] dark:text-[var(--primary)]" : "text-[var(--foreground-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"}`}>
            <span className="shrink-0">{icon}</span>{!isSidebarCollapsed && <span className="hidden sm:inline">{label}</span>}
          </button>)}
        </aside>}
        <main ref={workspaceMainRef} className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden">
        <motion.div animate={workspaceSectionControls} className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <div className="flex min-h-0 flex-1 flex-row gap-4 p-4 sm:p-6">
        <div className="flex min-w-0 w-full min-h-0 flex-col gap-3 transition-all duration-300">
          <div className="flex flex-row items-start justify-between gap-4 border-b border-ink-200 pb-4">
            <div className="w-full">
              <div className="flex flex-col gap-3">
                {nodeTitle && (
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-ink-900 leading-tight border-l-4 border-primary-500 pl-3">
                      {nodeTitle}
                    </h2>
                    {(readOnly || contentReadOnly) && (
                      <span className="rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-sky-700">
                        Preview
                      </span>
                    )}
                  </div>
                )}
                {readOnly || historyReadOnly ? (
                  <div className="max-w-2xl text-sm leading-relaxed text-ink-500">
                    {publishedPreview
                      ? "Previewing the current Published content. Draft changes remain hidden until you publish them."
                      : historyReadOnly
                      ? "This previous Published version is read-only. Return to the currently assigned version to update progress or start learning activities."
                      : "Live preview mode lets community visitors inspect the roadmap structure and read node content without learner or teacher tools."}
                    {historyReadOnly && <button type="button"
                      className="mt-2 rounded-lg border border-ink-200 bg-white px-3 py-1.5 text-sm text-ink-700"
                      onClick={() => void handleOpenQuizList()}>View existing quiz attempts</button>}
                  </div>
                ) : (
                  <div className="ml-node-toolbar flex flex-wrap items-center gap-2">

                    <StatusDropdown
                      initial={trackingStatus}
                      onChange={handleUpdateStatusNode}
                    />
                    <div className="h-4 w-px bg-ink-200" />
                    {!workspaceMode && <button
                      className="flex items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-3 py-1.5 text-sm font-medium text-ink-700 transition-all duration-200 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
                      onClick={handleOpenCommentPopup}
                    >
                      <FaCommentDots className="h-3.5 w-3.5 text-sky-500" />
                      Comments
                    </button>}
                    {!workspaceMode && <button
                      type="button"
                      className="flex items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-3 py-1.5 text-sm font-medium text-ink-700 transition-all duration-200 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700"
                      onClick={() => void handleOpenQuizList()}
                    >
                      <FaQuestionCircle className="h-3.5 w-3.5 text-violet-500" />
                      Quizzes
                    </button>}
                    {isTeacher && !workspaceMode && (
                      <button
                        type="button"
                        className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white transition-all duration-200 hover:bg-emerald-700 disabled:opacity-50"
                        onClick={() => setIsCreateQuizOpen(true)}
                        disabled={contentReadOnly}
                      >
                        <FaPlus className="h-3 w-3" />
                        Create Quiz
                      </button>
                    )}
                    {!workspaceMode && <button
                      className="flex items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-3 py-1.5 text-sm font-medium text-ink-700 transition-all duration-200 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700"
                      onClick={() => setIsAIChatOpen(!isAIChatOpen)}
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                        className="h-3.5 w-3.5 text-amber-500"
                      >
                        <path d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z" />
                      </svg>
                      Chat AI
                    </button>}
                    {!isTeacher && !readOnly && !contentReadOnly && !historyReadOnly && roadmapId && <NodeSavedActions key={`${roadmapId}:${id}:${allocationId ?? ""}`} roadmapId={roadmapId} nodeId={id} allocationId={allocationId ?? undefined} />}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {(hasPrev || hasNext) && (
                <>
                  <button
                    type="button"
                    onClick={() => navigateContent(onPrev)}
                    disabled={!hasPrev}
                    className="rounded-lg p-2 transition-colors hover:bg-ink-200 disabled:opacity-30 disabled:cursor-not-allowed"
                    aria-label="Previous node"
                  >
                    <IoChevronBack className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateContent(onNext)}
                    disabled={!hasNext}
                    className="rounded-lg p-2 transition-colors hover:bg-ink-200 disabled:opacity-30 disabled:cursor-not-allowed"
                    aria-label="Next node"
                  >
                    <IoChevronForward className="h-5 w-5" />
                  </button>
                </>
              )}
              {!workspaceMode && <button
                className="rounded-lg p-2 transition-colors hover:bg-ink-200"
                onClick={closeContent}
                aria-label="Close content panel"
              >
                <IoCloseSharp className="h-6 w-6" />
              </button>}
            </div>
          </div>

          {!workspaceMode && canOpenLearningPanels && !resourcesOnly && <nav aria-label="Node learning panels" className="grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-2">
            <button type="button" onClick={() => setOpenLearningPanel("resources")} className="group flex items-center justify-between rounded-2xl border border-sky-100 bg-gradient-to-br from-sky-50 to-white p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500">
              <span className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-700 transition-colors group-hover:bg-sky-200"><FaBookOpen /></span><span><span className="block text-sm font-bold text-ink-900">Learning Resources</span><span className="mt-0.5 block text-xs text-ink-500">Open files and links for this node</span></span></span><span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-sky-800 shadow-sm">{resources.length}</span>
            </button>
            <button type="button" onClick={() => setOpenLearningPanel("activities")} className="group flex items-center justify-between rounded-2xl border border-primary-100 bg-gradient-to-br from-primary-50 to-white p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
              <span className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-100 text-primary-700 transition-colors group-hover:bg-primary-200"><FaLayerGroup /></span><span><span className="block text-sm font-bold text-ink-900">Learning Activity</span><span className="mt-0.5 block text-xs text-ink-500">Quizzes, assignments, and flashcards</span></span></span><span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-primary-800 shadow-sm">{publishedActivityCount}</span>
            </button>
          </nav>}

          {content && allocationId && !historyReadOnly && !publishedPreview && <p className="text-xs text-[var(--foreground-muted)]" role="status">{contentScheduleError ? "Content schedule unavailable" : contentSchedule ? `${contentSchedule.required ? "Required" : "Optional"} · ${contentSchedule.deadline ? `Due ${new Date(contentSchedule.deadline).toLocaleString()}` : "No deadline"}` : "Loading content schedule…"}</p>}
          {content && (READING_TRACKING_ENABLED && userRole === "STUDENT" && learningMode && !historyReadOnly && !publishedPreview && roadmapId
            ? <div className={`mx-auto ${workspaceMode ? "flex min-h-0 flex-col" : "h-full min-h-0"} w-full max-w-[900px] flex-1 overflow-hidden ${workspaceMode ? "pb-20" : ""}`} style={{ display: workspaceMode && activeSection !== "content" ? "none" : undefined }}>{READING_TRACKING_ENABLED && <NodeContentStudy roadmapId={roadmapId} nodeId={id} allocationId={allocationId}
                registerExitHandler={registerReadingExit}
                sourceHtml={content} learningScope={allocationId ? `ALLOCATION:${allocationId}` : `SELF:${roadmapId}`}
                sanitizedHtml={sanitizeNodeContent(content)} />}</div>
            : canConfirmNodeContent ? <div className="mx-auto mt-1 flex min-h-0 w-full max-w-[900px] flex-1 flex-col overflow-hidden rounded-xl border border-ink-200 bg-[var(--surface-muted)]" style={{ display: workspaceMode && activeSection !== "content" ? "none" : undefined }}>
                <div className="tiptap-content min-h-0 flex-1 overflow-y-auto px-6 py-6 text-base leading-[1.7]">
                  <div dangerouslySetInnerHTML={{ __html: sanitizeNodeContent(content) }} />
                </div>
                <div className="flex flex-col gap-3 border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div><p className="font-semibold text-[var(--foreground)]">{nodeContentEvidenceLoading ? "Loading completion status…" : nodeContentEvidence?.completedAt ? "Content completed" : "Complete this content when you are ready"}</p>
                    <p className="text-sm text-[var(--foreground-muted)]">{nodeContentEvidence?.completedAt ? "Your completion was saved." : "Your progress is saved when you select Complete."}</p>
                    {nodeContentConfirmError && <p role="alert" className="mt-1 text-sm text-danger-700">{nodeContentConfirmError}</p>}</div>
                  <button type="button" onClick={() => void confirmNodeContent()} disabled={nodeContentEvidenceLoading || !nodeContentEvidence || nodeContentConfirming || Boolean(nodeContentEvidence.completedAt)} className="inline-flex shrink-0 items-center justify-center rounded-xl bg-primary-700 px-5 py-3 font-semibold text-white shadow-sm transition-colors hover:bg-primary-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-ink-300 disabled:text-ink-600 motion-reduce:transform-none">{nodeContentConfirming ? "Saving…" : nodeContentEvidence?.completedAt ? "Completed" : "Complete"}</button>
                </div>
              </div>
              : <div className="tiptap-content mx-auto mt-1 min-h-0 w-full max-w-[900px] flex-1 overflow-y-auto rounded-xl border border-ink-200 bg-[var(--surface-muted)] px-6 py-6 text-base leading-[1.7]" style={{ display: workspaceMode && activeSection !== "content" ? "none" : undefined }}
                dangerouslySetInnerHTML={{ __html: sanitizeNodeContent(content) }} />)}
        </div>
        </div>
      {openLearningPanel && canOpenLearningPanels && (!resourcesOnly || workspaceMode) && <motion.section initial={reduceMotion ? false : { opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: reduceMotion ? 0 : 0.22 }} aria-label={openLearningPanel === "resources" ? "Learning Resources panel" : "Learning Activity panel"} className={`absolute inset-0 z-30 flex min-h-0 flex-col bg-[var(--surface)] shadow-2xl ${workspaceMode ? "" : "p-5 sm:p-7"}`}>
        {!workspaceMode && <header className="flex shrink-0 items-center justify-between gap-4 border-b border-ink-200 pb-5">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" onClick={() => setOpenLearningPanel(null)} aria-label="Back to node" className="rounded-xl border border-ink-200 bg-white p-2.5 text-ink-600 transition-colors hover:border-primary-300 hover:bg-primary-50 hover:text-primary-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"><IoChevronBack className="h-5 w-5" /></button>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary-700">{nodeTitle || "Roadmap node"}</p>
              <h3 className="mt-1 truncate text-xl font-bold text-ink-950">{openLearningPanel === "resources" ? "Learning Resources" : "Learning Activity"}</h3>
              <p className="mt-1 text-sm text-ink-500">{openLearningPanel === "resources" ? "Materials attached to this node." : publishedPreview ? "Activities in the current Published snapshot." : "Activities in the current Published roadmap and your class."}</p>
            </div>
          </div>
          <button type="button" onClick={() => setOpenLearningPanel(null)} aria-label="Close learning panel" className="rounded-xl p-2 text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"><IoCloseSharp className="h-6 w-6" /></button>
        </header>}

        <div className={`min-h-0 flex-1 overflow-y-auto ${workspaceMode ? "p-4 pb-24 sm:p-7 sm:pb-24" : "py-5"}`}>
          {openLearningPanel === "resources" ? resources.length ? <div className="mx-auto flex max-w-[920px] flex-col gap-3">
            {[...resources].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((resource, index) => {
              const href = getResourceHref(resource);
              const trackedResource = Boolean(resource.resourceId && resource.fileId
                && ["PDF", "VIDEO"].includes(resource.kind?.toUpperCase() ?? ""));
              const evidenceKey = roadmapId && resource.resourceId
                ? resourceEvidenceKey(userId, allocationId, roadmapId, id, resource) : "";
              const evidenceEntry = evidenceKey ? resourceEvidence[evidenceKey] : undefined;
              const learnerEvidenceView = (userRole === "STUDENT" || personalTeacherLearning)
                && !historyReadOnly && !publishedPreview && Boolean(roadmapId);
              const evidenceLoading = trackedResource && learnerEvidenceView && evidenceEntry?.status !== "loaded" && evidenceEntry?.status !== "error";
              const evidenceError = trackedResource && learnerEvidenceView && evidenceEntry?.status === "error";
              const isCompleted = Boolean(learnerEvidenceView && evidenceEntry?.status === "loaded" && evidenceEntry.evidence?.completedAt);
              let handleEvidenceChange: ((evidence: StudyEvidence) => void) | undefined;
              if (evidenceKey && trackedResource) {
                handleEvidenceChange = resourceEvidenceHandlers.current.get(evidenceKey);
                if (!handleEvidenceChange) {
                  handleEvidenceChange = (evidence) => handleResourceEvidenceChange(evidenceKey, evidence);
                  resourceEvidenceHandlers.current.set(evidenceKey, handleEvidenceChange);
                }
              }
              const badgeLabel = evidenceLoading ? <span role="status" aria-label="Loading resource status" className="inline-block h-5 w-16 animate-pulse rounded-full bg-ink-100" />
                : evidenceError ? "Status unavailable"
                  : isCompleted ? "Done" : resource.required ? "Required" : "Reference";
              const badgeClass = evidenceLoading || evidenceError
                ? "bg-ink-50 text-ink-500"
                : isCompleted ? "bg-emerald-50 text-emerald-800"
                  : resource.required ? "bg-amber-50 text-amber-800" : "bg-ink-50 text-ink-600";
              return <article id={resource.resourceId ? `class-resource-${id}-${resource.resourceId}` : undefined} key={resource.resourceId || `${resource.fileId || resource.url}-${index}`} className="group rounded-2xl border border-ink-200 bg-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-300 hover:bg-sky-50/40 hover:shadow-md">
                {allocationId && <p className="text-xs text-ink-600">{resource.required ? "Required" : "Optional"} · {resource.effectiveDeadlineAt ? `Due ${new Date(resource.effectiveDeadlineAt).toLocaleString()}` : "No deadline"}</p>}
                <div className="flex items-start justify-between gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 transition-colors group-hover:bg-sky-100"><FaBookOpen /></span><span className="rounded-full bg-ink-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-ink-500">{resource.kind || "Resource"}</span></div>
                <h4 className="mt-4 font-semibold text-ink-900">{href ? <ResourceStudyLink resource={resource} target={studyTarget(resource)} label={resource.title} onEvidenceChange={handleEvidenceChange} className="rounded-sm hover:text-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500" /> : resource.title}</h4>
                <p className="mt-1 text-sm text-ink-600">{resource.purpose || "Supporting material for this node."}</p>
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-ink-100 pt-3"><span title={evidenceError ? "Progress status could not be loaded." : undefined} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${badgeClass}`}>{badgeLabel}</span>{href ? <ResourceStudyLink resource={resource} target={studyTarget(resource)} label={resource.fileId && !isResourcePreviewable(resource) ? "Download" : "Open"} onEvidenceChange={handleEvidenceChange} className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-semibold text-primary-700 transition-colors hover:bg-primary-50 hover:text-primary-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500" /> : <span className="text-xs text-amber-700">Link unavailable</span>}</div>
                {resource.fileId && !isResourcePreviewable(resource) && href && <p className="mt-2 text-xs text-ink-500">This file downloads because inline preview is unavailable.</p>}
              </article>;
            })}
          </div> : <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-ink-300 bg-ink-50/50 px-6 text-center"><FaBookOpen className="h-8 w-8 text-ink-300" /><h4 className="mt-3 font-semibold text-ink-800">No learning resources</h4><p className="mt-1 max-w-sm text-sm text-ink-500">Files and links for this node will appear here once they are added.</p></div> : activitiesLoading ? <div role="status" className="flex min-h-64 items-center justify-center gap-3 text-sm text-ink-600"><span className="h-5 w-5 animate-spin rounded-full border-2 border-primary-200 border-t-primary-600" />Loading Published activities…</div> : <div className="space-y-5">
            {activityErrors.length > 0 && <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"><p className="font-semibold">Some activity types could not be loaded.</p><p className="mt-1 text-amber-800">Unavailable: {activityErrors.join(", ")}. The activities that loaded successfully remain available below.</p></div>}
            {nodeQuizzes.length + nodeAssignments.length + nodeFlashcards.length === 0 ? <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-ink-300 bg-ink-50/50 px-6 text-center"><FaLayerGroup className="h-8 w-8 text-ink-300" /><h4 className="mt-3 font-semibold text-ink-800">{publishedActivityCount > 0 || activityErrors.length > 0 ? "Activity details could not be displayed" : "No activities on this node"}</h4><p className="mt-1 max-w-sm text-sm text-ink-500">{publishedActivityCount > 0 || activityErrors.length > 0 ? "This node has Published activities, but the detail APIs did not return them for this account. Check access or refresh the panel." : "Quizzes, assignments, and flashcards appear here after they are attached and published."}</p></div> : <>
              <section aria-label="Activity progress" className="rounded-2xl border border-primary-100 bg-gradient-to-br from-primary-50 via-white to-sky-50 p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-primary-700">Node activity checklist</p><p className="mt-1 text-sm text-ink-600">{checklistDescription}</p></div>
                  {activityPreviewOnly ? <span className="rounded-full border border-ink-200 bg-white px-3 py-1.5 text-xs font-semibold text-ink-600">Published · learner progress hidden</span> : trackedActivityCount > 0 ? <span className="rounded-full border border-primary-200 bg-white px-3 py-1.5 text-sm font-bold text-primary-800">{completedTrackedActivityCount} / {trackedActivityCount} complete</span> : <span className="rounded-full border border-ink-200 bg-white px-3 py-1.5 text-xs font-semibold text-ink-600">No progress-tracked activities</span>}
                </div>
                {!activityPreviewOnly && trackedActivityCount > 0 && <div className="mt-4 h-2 overflow-hidden rounded-full bg-white" role="progressbar" aria-label="Node activity progress" aria-valuemin={0} aria-valuemax={trackedActivityCount} aria-valuenow={completedTrackedActivityCount}>
                  <div className="h-full rounded-full bg-gradient-to-r from-primary-600 to-sky-500 transition-[width] duration-300" style={{ width: `${trackedActivityPercent}%` }} />
                </div>}
                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  {hasQuizActivities && <span className="rounded-full bg-violet-50 px-3 py-1.5 font-semibold text-violet-800">Quiz · {activityPreviewOnly ? publishedActivityCounts.QUIZ : `${completedQuizCount}/${publishedActivityCounts.QUIZ}`}</span>}
                  {hasAssignmentActivities && <span className="rounded-full bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-800">Assignment · {activityPreviewOnly ? publishedActivityCounts.ASSIGNMENT : `${submittedAssignmentCount}/${publishedActivityCounts.ASSIGNMENT}`}</span>}
                  {hasFlashcardActivities && <span className="rounded-full bg-sky-50 px-3 py-1.5 font-semibold text-sky-800">Flashcards · {publishedActivityCounts.FLASHCARD} support</span>}
                </div>
              </section>

              <nav aria-label="Filter learning activities" className="flex flex-wrap gap-2 rounded-2xl border border-ink-100 bg-ink-50 p-2">
                {(activityPreviewOnly
                  ? [{ id: "ALL", label: `All · ${publishedActivityCount}` }, { id: "QUIZ", label: `Quiz · ${publishedActivityCounts.QUIZ}` }, { id: "ASSIGNMENT", label: `Assignment · ${publishedActivityCounts.ASSIGNMENT}` }, { id: "FLASHCARD", label: `Flashcard · ${publishedActivityCounts.FLASHCARD}` }]
                  : [{ id: "ALL", label: "All" }, { id: "TO_DO", label: "To do" }, { id: "COMPLETED", label: "Completed" }]
                ).map((filter) => <button key={filter.id} type="button" aria-pressed={activityFilter === filter.id} onClick={() => setActivityFilter(filter.id as ActivityFilter)} className={`rounded-xl px-3.5 py-2 text-sm font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${activityFilter === filter.id ? "bg-primary-700 text-white shadow-sm hover:bg-primary-800" : "bg-white text-ink-600 hover:bg-primary-50 hover:text-primary-800"}`}>{filter.label}</button>)}
              </nav>
              {!activityPreviewOnly && <p className="-mt-3 px-1 text-xs text-ink-500">To do and Completed filter progress-tracked activities.{hasFlashcardActivities ? " Flashcards remain under All because they are optional support." : ""}</p>}

              {!hasVisibleActivities ? <div className="flex min-h-40 flex-col items-center justify-center rounded-2xl border border-dashed border-ink-300 bg-ink-50/50 px-6 text-center"><FaCheckCircle className="h-7 w-7 text-emerald-400" /><h4 className="mt-3 font-semibold text-ink-800">No activities in this filter</h4><p className="mt-1 text-sm text-ink-500">Choose another filter to see the rest of this node&apos;s activities.</p></div> : <div className="space-y-3">
                {visibleQuizzes.length > 0 && <details open className="group/section overflow-hidden rounded-2xl border border-violet-100 bg-white shadow-sm">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 bg-violet-50/70 px-4 py-3 transition-colors hover:bg-violet-100/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500 sm:px-5">
                    <span className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-violet-700 shadow-sm"><FaQuestionCircle /></span><span><span className="block font-bold text-ink-900">Quizzes</span><span className="text-xs text-ink-500">{activityPreviewOnly ? `${publishedActivityCounts.QUIZ} attached to this node` : `${completedQuizCount} of ${publishedActivityCounts.QUIZ} completed`}</span></span></span><span className="flex items-center gap-2"><span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-violet-800 shadow-sm">{activityPreviewOnly ? publishedActivityCounts.QUIZ : `${completedQuizCount}/${publishedActivityCounts.QUIZ}`}</span><IoChevronForward className="h-4 w-4 text-ink-400 transition-transform group-open/section:rotate-90" /></span>
                  </summary>
                  <div className="space-y-3 border-t border-violet-100 p-3 sm:p-4">
                    {visibleQuizzes.map((quiz) => {
                      const passed = isQuizPassed(quiz);
                      const resultAvailable = quiz.scopedHasResults ?? Boolean(quiz.userStatus?.hasAttempted || quiz.userStatus?.attemptsCount);
                      const pending = quiz.scopedPendingGrading === true;
                      const active = quiz.statusTakeQuiz === "CONTINUE";
                      const quizStatus = activityPreviewOnly ? "Published" : pending ? "Pending grading" : passed ? "Done" : active ? "In progress" : (quiz.scopedAttemptsCount ?? quiz.userStatus?.attemptsCount ?? 0) > 0 ? "Attempted" : "Not started";
                      return <article key={`quiz-${quiz.logicalActivityId ?? quiz.id}`} className="group rounded-2xl border border-violet-100 bg-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-md">
                        <div className="flex items-start justify-between gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700 transition-colors group-hover:bg-violet-100"><FaQuestionCircle /></span><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${passed && !activityPreviewOnly ? "bg-emerald-50 text-emerald-800" : pending ? "bg-amber-50 text-amber-800" : "bg-violet-50 text-violet-800"}`}>{quizStatus}</span></div>
                        <h4 className="mt-4 font-semibold text-ink-900">{quiz.title}</h4><p className="mt-1 text-sm text-ink-500">{quiz.questionCount} question{quiz.questionCount === 1 ? "" : "s"}{quiz.durationMinutes ? ` · ${quiz.durationMinutes} min` : ""}</p>
                        {renderAllocationSchedule(quiz.logicalActivityId)}
                        {!activityPreviewOnly && <div className="mt-4 flex flex-wrap gap-2">
                          {resultAvailable && <button type="button" onClick={() => void handleViewQuizResults(quiz)} className="inline-flex items-center gap-2 rounded-lg border border-violet-300 bg-white px-4 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"><FaHistory className="h-3 w-3" />View results</button>}
                          {pending ? <span role="status" className="inline-flex items-center rounded-lg bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-800">Pending grading</span> : active || quiz.statusTakeQuiz !== "EXHAUSTED" ? <button type="button" onClick={() => navigate(`/quizzes/${quiz.id}/attempt${scopeQuery(quiz.logicalActivityId)}`, { state: { returnTo: workspaceReturnTo() } })} className="inline-flex items-center gap-2 rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-violet-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"><FaPlay className="h-3 w-3" />{active ? "Resume quiz" : resultAvailable ? "Retake quiz" : "Start quiz"}</button> : null}
                        </div>}
                      </article>;
                    })}
                  </div>
                </details>}

                {visibleAssignments.length > 0 && <details open className="group/section overflow-hidden rounded-2xl border border-emerald-100 bg-white shadow-sm">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 bg-emerald-50/70 px-4 py-3 transition-colors hover:bg-emerald-100/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500 sm:px-5">
                    <span className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-emerald-700 shadow-sm"><FaClipboardCheck /></span><span><span className="block font-bold text-ink-900">Assignments</span><span className="text-xs text-ink-500">{activityPreviewOnly ? `${publishedActivityCounts.ASSIGNMENT} attached to this node` : `${submittedAssignmentCount} of ${publishedActivityCounts.ASSIGNMENT} submitted`}</span></span></span><span className="flex items-center gap-2"><span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-emerald-800 shadow-sm">{activityPreviewOnly ? publishedActivityCounts.ASSIGNMENT : `${submittedAssignmentCount}/${publishedActivityCounts.ASSIGNMENT}`}</span><IoChevronForward className="h-4 w-4 text-ink-400 transition-transform group-open/section:rotate-90" /></span>
                  </summary>
                  <div className="space-y-3 border-t border-emerald-100 p-3 sm:p-4">
                    {visibleAssignments.map((assignment) => { const submitted = Boolean(assignment.submissionId); const submissionStatus = assignment.submissionStatus?.toUpperCase(); const statusLabel = activityPreviewOnly ? "Published" : !submitted ? "Not submitted" : submissionStatus === "GRADED" ? "Graded" : submissionStatus === "RETURNED" ? "Returned" : submissionStatus === "REJECTED" ? "Needs attention" : "Submitted"; return <article key={`assignment-${assignment.logicalActivityId ?? assignment.id}`} className="group rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md">
                      <div className="flex items-start justify-between gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition-colors group-hover:bg-emerald-100"><FaClipboardCheck /></span><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${submitted && !activityPreviewOnly ? "bg-emerald-50 text-emerald-800" : "bg-ink-50 text-ink-600"}`}>{statusLabel}</span></div><h4 className="mt-4 font-semibold text-ink-900">{assignment.title}</h4><p className="mt-1 line-clamp-2 text-sm text-ink-500">{assignment.description || (assignment.type === "file" ? "Submit a file for this node." : "Submit your response for this node.")}</p>
                      {renderAllocationSchedule(assignment.logicalActivityId)}{!activityPreviewOnly && <button type="button" onClick={() => navigate(`/roadmap/${roadmapId}/assignments/${assignment.id}/submit${scopeQuery(assignment.logicalActivityId)}`, { state: { returnTo: workspaceReturnTo() } })} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-emerald-800 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"><FaClipboardCheck className="h-3.5 w-3.5" />{assignment.submissionId ? "Open submission" : "Submit assignment"}</button>}
                    </article>; })}
                  </div>
                </details>}

                {visibleFlashcards.length > 0 && <details open className="group/section overflow-hidden rounded-2xl border border-sky-100 bg-white shadow-sm">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 bg-sky-50/70 px-4 py-3 transition-colors hover:bg-sky-100/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-500 sm:px-5">
                    <span className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-sky-700 shadow-sm"><FaBookOpen /></span><span><span className="block font-bold text-ink-900">Flashcards</span><span className="text-xs text-ink-500">Optional study support · excluded from progress</span></span></span><span className="flex items-center gap-2"><span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-sky-800 shadow-sm">{nodeFlashcards.length} support</span><IoChevronForward className="h-4 w-4 text-ink-400 transition-transform group-open/section:rotate-90" /></span>
                  </summary>
                  <div className="space-y-3 border-t border-sky-100 p-3 sm:p-4">
                    {visibleFlashcards.map((set) => <article key={`flashcard-${set.logicalActivityId ?? set.id}`} className="group rounded-2xl border border-sky-100 bg-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-md">
                      <div className="flex items-start justify-between gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700 transition-colors group-hover:bg-sky-100"><FaBookOpen /></span><span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-800">Study support</span></div><h4 className="mt-4 font-semibold text-ink-900">{set.title}</h4><p className="mt-1 text-sm text-ink-500">{set.cardCount > 0 ? `${set.cardCount} cards · Does not affect node progress` : "No cards yet · Ask your teacher to add study content."}</p>
                      {!activityPreviewOnly && <button type="button" disabled={set.cardCount === 0} onClick={() => void handleOpenFlashcards(set)} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-sky-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-sky-800 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:cursor-not-allowed disabled:bg-ink-300 disabled:text-ink-600 disabled:shadow-none"><FaBookOpen className="h-3.5 w-3.5" />{set.cardCount > 0 ? "Open flashcards" : "No cards available"}</button>}
                    </article>)}
                  </div>
                </details>}
              </div>}
            </>}
          </div>}
        </div>
      </motion.section>}
      {workspaceMode && activeSection === "discussion" && <motion.section initial={reduceMotion ? false : { opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: reduceMotion ? 0 : 0.22 }} aria-label="Discussion" className="absolute inset-0 z-30 flex min-h-0 flex-col overflow-y-auto bg-[var(--surface)] p-4 pb-24 sm:p-7 sm:pb-24">
        <h3 className="mb-5 text-lg font-semibold text-[var(--foreground)]">Discussion</h3>
        <NodeCommentSection nodeId={id} nodeLabel={nodeTitle || "Node"} comments={nodeComments} isLoading={isNodeCommentsLoading}
          onAddComment={(value) => comments.addNodeComment(id, value)}
          onReply={(parentId, value) => comments.addNodeComment(id, value, parentId)}
          onReact={(commentId, reaction) => comments.toggleNodeReaction(id, commentId, reaction)} />
      </motion.section>}
        </motion.div>
      {workspaceMode && isAIChatOpen && !readOnly && !historyReadOnly && <div
        role="separator"
        aria-label="Resize AI assistant panel"
        aria-orientation="vertical"
        aria-valuemin={Math.min(320, Math.floor((workspaceMainRef.current?.clientWidth ?? 800) / 2))}
        aria-valuemax={Math.floor((workspaceMainRef.current?.clientWidth ?? 800) / 2)}
        aria-valuenow={effectiveAiPanelWidth}
        tabIndex={0}
        onKeyDown={handleAIResizeKeyDown}
        onPointerDown={(event) => { if (typeof event.currentTarget.setPointerCapture === "function") event.currentTarget.setPointerCapture(event.pointerId); setIsAIResizing(true); }}
        onPointerMove={(event) => { if (isAIResizing) resizeAIPanel(event.clientX); }}
        onPointerUp={(event) => { setIsAIResizing(false); if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }}
        onPointerCancel={() => setIsAIResizing(false)}
        className={`workspace-ai-resize-handle${isAIResizing ? " is-resizing" : ""}`}
      />}
      {workspaceMode && !readOnly && !historyReadOnly && <aside aria-label="AI chat" aria-hidden={!isAIChatOpen} className={`workspace-ai-panel${isAIChatOpen ? " is-open" : ""}`} style={{ "--ai-panel-width": `${effectiveAiPanelWidth}px` } as React.CSSProperties}>
        <AIChatPanel isOpen={isAIChatOpen} onClose={() => setIsAIChatOpen(false)} nodeId={id} roadmapName={publishedSnapshot?.name} nodeTitle={nodeTitle} embedded />
      </aside>}
      {workspaceMode && !isAIChatOpen && !readOnly && !historyReadOnly && <LearningAssistantMascot onClick={() => setIsAIChatOpen(true)} />}
      </main>
      </div>

      {!workspaceMode && !readOnly && !historyReadOnly &&
        createPortal(
          <div className="fixed right-4 bottom-4 z-[9999]">
            <AIChatPanel
              isOpen={isAIChatOpen}
              onClose={() => setIsAIChatOpen(false)}
              nodeId={id}
              nodeContent={content}
            />
          </div>,
          document.body,
        )}

      {!readOnly && isQuizListOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className={`w-full ${isTeacher && aiLibrary ? "max-w-5xl" : "max-w-lg"} max-h-[85vh] overflow-hidden rounded-2xl bg-[var(--surface)] text-[var(--foreground)] shadow-2xl flex flex-col`}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-ink-200">
              <h3 className="text-base font-semibold text-ink-900">Node Quizzes</h3>
              <button
                className="p-2 rounded-lg hover:bg-ink-100 transition-colors"
                onClick={() => { if (!aiLibraryActive || window.confirm("Discard unsaved edits and close?")) { setIsQuizListOpen(false); setAiLibraryActive(false); } }}
                aria-label="Close quizzes"
              >
                <IoCloseSharp className="w-5 h-5" />
              </button>
            </div>
            {isTeacher && <nav aria-label="Quiz library" className="flex gap-2 border-b border-[var(--border)] px-5 py-3">
              <button className="rounded-lg border px-3 py-2 text-sm" aria-pressed={!aiLibrary} onClick={() => {
                if (!aiLibraryActive || window.confirm("Discard unsaved edits and switch tabs?")) { setAiLibrary(false); setAiLibraryActive(false); void refreshNodeQuizzes(); }
              }}>Quizzes</button>
              <button className="rounded-lg border px-3 py-2 text-sm" aria-pressed={aiLibrary} onClick={() => setAiLibrary(true)}>AI drafts</button>
            </nav>}
            <DirectionalTabPanel activeIndex={aiLibrary ? 1 : 0} className="flex-1 overflow-y-auto p-5">
              {isTeacher && aiLibrary && roadmapId ? <MaterialsWorkspace embedded kind="QUIZ" initialView="library" initialRoadmapId={roadmapId} initialNodeId={id}
                onActivityChange={setAiLibraryActive} onPublished={handleAiPublished} onDone={() => { setAiLibraryActive(false); setIsQuizListOpen(false); }} /> : isLoadingQuizzes ? (
                <div className="flex justify-center py-8 text-ink-400 text-sm">Loading quizzes…</div>
              ) : quizListError ? <div role="alert"><p>{quizListError}</p><button className="mt-3 rounded-lg border px-3 py-2" onClick={() => void refreshNodeQuizzes()}>Retry quizzes</button></div> : nodeQuizzes.length === 0 ? (
                <div className="text-center py-10">
                  <FaQuestionCircle className="mx-auto h-8 w-8 text-ink-200 mb-3" />
                  <p className="text-sm text-ink-500">No quizzes for this node.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {nodeQuizzes.map((quiz) => {
                    const us = quiz.userStatus;
                    const historyKey = quizHistoryKey(quiz);
                    const attemptCount = quiz.scopedAttemptsCount ?? us?.attemptsCount ?? 0;
                    const attempted = attemptCount > 0 || Boolean(us?.hasAttempted);
                    const hasResults = quiz.scopedHasResults ?? Boolean(us?.hasAttempted || us?.attemptsCount);
                    const bestScore = quiz.scopedHighestScore ?? (allocationId ? undefined : us?.highestScore);
                    const pendingGrading = quiz.scopedPendingGrading === true;
                    const isHistoryOpen = openHistoryFor === historyKey;
                    const historyEntries = historyByQuiz[historyKey] ?? [];
                    const historyBestScore = quizProgress(historyEntries).highestScore;
                    const isLoadingHistory = loadingHistoryFor === historyKey;
                    return (
                      <div key={quiz.id} className="rounded-xl border border-ink-200 bg-ink-50 overflow-hidden">
                        <div className="flex items-center justify-between px-4 py-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="text-sm font-semibold text-ink-900">{quiz.title}</p>
                              {isTeacher && <span className="text-xs text-[var(--foreground-muted)]">{quiz.visible ? "Published" : "Draft"}</span>}
                              {(quiz.scopedIsPassed ?? us?.isPassed) && (
                                <FaCheckCircle className="h-3.5 w-3.5 text-emerald-500 shrink-0" title="Passed" />
                              )}
                              {pendingGrading && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">Pending grading</span>}
                            </div>
                            {quiz.description && (
                              <p className="text-xs text-ink-500 mt-0.5 line-clamp-1">{quiz.description}</p>
                            )}
                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                              <span className="text-xs text-ink-400">
                                {quiz.questionCount} question{quiz.questionCount !== 1 ? "s" : ""}
                                {quiz.durationMinutes ? ` · ${quiz.durationMinutes} min` : ""}
                              </span>
                              {attempted && (
                                <>
                                  <span className="text-ink-300">·</span>
                                  <span className="text-xs text-violet-600 font-medium">
                                    {attemptCount} attempt{attemptCount !== 1 ? "s" : ""}
                                  </span>
                                  {bestScore != null && (
                                    <>
                                      <span className="text-ink-300">·</span>
                                      <span className="text-xs text-ink-500">
                                        Best: <span className="font-semibold text-ink-700">{bestScore}%</span>
                                      </span>
                                    </>
                                  )}
                                </>
                              )}
                              {quiz.maxAttempts != null && (us?.attemptsLeft != null || allocationId && quiz.scopedAttemptsCount != null) && (
                                <>
                                  <span className="text-ink-300">·</span>
                                  <span className={`text-xs font-medium ${attemptCount >= quiz.maxAttempts ? "text-red-500" : "text-amber-600"}`}>
                                    {Math.max(quiz.maxAttempts - attemptCount, 0)} left
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 ml-3 shrink-0">
                            {attempted && (
                              <button
                                onClick={() => void handleToggleHistory(quiz)}
                                className="rounded-lg border border-ink-200 bg-white px-2 py-1.5 text-xs font-medium text-ink-600 hover:bg-ink-100 transition-colors flex items-center gap-1"
                                title="View attempt results"
                              >
                                <FaHistory className="h-3 w-3" />
                                View results
                              </button>
                            )}
                            {isTeacher && !historyReadOnly ? (
                              <button
                                onClick={() => navigate(`/quizzes/${encodeURIComponent(quiz.id)}/questions?returnTo=${encodeURIComponent(`${location.pathname}${location.search}${location.hash}`)}`)}
                                className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 transition-colors"
                              >
                                View quiz
                              </button>
                            ) : historyReadOnly ? (
                              historyActiveAttempts[quiz.id]?.mode === "CONTINUE" && historyActiveAttempts[quiz.id]?.QuizAttemptStatus ? (
                                <button type="button" onClick={() => {
                                  setIsQuizListOpen(false);
                                  const params = new URLSearchParams({ allocationId: allocationId || "", attemptId: historyActiveAttempts[quiz.id].QuizAttemptStatus!.attemptId });
                                  navigate(`/quizzes/${quiz.id}/attempt?${params.toString()}`, { state: { returnTo: workspaceReturnTo() } });
                                }} className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700">Continue saved attempt</button>
                              ) : <span className="rounded-lg bg-gray-100 px-3 py-1.5 text-xs text-gray-600">No in-progress attempt for this version</span>
                            ) : !pendingGrading && quiz.statusTakeQuiz !== "EXHAUSTED" && (
                              <button
                                onClick={() => {
                                  setIsQuizListOpen(false);
                                  navigate(`/quizzes/${quiz.id}/attempt${scopeQuery(quiz.logicalActivityId)}`, { state: { returnTo: workspaceReturnTo() } });
                                }}
                                className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 transition-colors"
                              >
                                {quiz.statusTakeQuiz === "CONTINUE" ? "Resume quiz" : hasResults ? "Retake quiz" : "Start quiz"}
                              </button>
                            )}
                            {!isTeacher && pendingGrading && (
                              <span role="status" className="rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">Pending grading</span>
                            )}
                          </div>
                        </div>
                        {isHistoryOpen && (
                          <div className="border-t border-ink-200 bg-white px-4 py-3">
                            {isLoadingHistory ? (
                              <p className="text-xs text-ink-400 py-1">Loading history…</p>
                            ) : historyEntries.length === 0 ? (
                              <p className="text-xs text-ink-400 py-1">No completed attempts yet.</p>
                            ) : (
                              <div className="space-y-2">
                                {historyEntries.map((entry) => (
                                  <div key={entry.id} className="flex items-center justify-between text-xs">
                                    <span className="text-ink-500">
                                      Attempt #{entry.attemptNumber}
                                      {entry.roadmapVersionId && <span className="ml-2 rounded-full bg-blue-50 px-2 py-0.5 font-semibold text-blue-700">Published · {entry.roadmapVersionId.slice(-6)}</span>}
                                      {(entry.submittedAt || entry.startedAt) && (
                                        <span className="text-ink-400 ml-1">
                                          · {new Date(entry.submittedAt ?? entry.startedAt!).toLocaleString()}
                                        </span>
                                      )}
                                    </span>
                                    <div className="flex items-center gap-2">
                                      <span className="font-semibold text-ink-700">{entry.score == null ? "—" : `${entry.score}%`}</span>
                                      {entry.score != null && entry.score === historyBestScore && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">Best score</span>}
                                      {entry.gradingStatus && <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-medium text-ink-600">{entry.gradingStatus.replace(/_/g, " ")}</span>}
                                      {entry.isPassed === true ? (
                                        <FaCheckCircle className="h-3 w-3 text-emerald-500" />
                                      ) : entry.isPassed === false ? (
                                        <FaTimesCircle className="h-3 w-3 text-red-400" />
                                      ) : null}
                                      <button type="button" onClick={() => navigate(`/quizzes/${quiz.id}/results/${entry.id}${scopeQuery(quiz.logicalActivityId)}`, { state: { roadmapId, returnTo: workspaceReturnTo() } })} className="rounded-md border border-primary-200 px-2 py-1 font-semibold text-primary-700 hover:bg-primary-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">Details</button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </DirectionalTabPanel>
          </div>
        </div>
      )}

      {!workspaceMode && !readOnly && !historyReadOnly && isCommentPopupOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-2xl max-h-[85vh] overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-ink-200">
              <h3 className="text-base font-semibold text-ink-900">
                Node Comments
              </h3>
              <button
                className="p-2 rounded-lg hover:bg-ink-100 transition-colors"
                onClick={() => setIsCommentPopupOpen(false)}
                aria-label="Close comments"
              >
                <IoCloseSharp className="w-5 h-5" />
              </button>
            </div>
            <div className="px-5 pb-5 overflow-y-auto max-h-[calc(85vh-72px)]">
              <NodeCommentSection
                nodeId={id}
                nodeLabel={nodeTitle || "Node"}
                comments={nodeComments}
                isLoading={isNodeCommentsLoading}
                onAddComment={(content) => comments.addNodeComment(id, content)}
                onReply={(parentId, content) =>
                  comments.addNodeComment(id, content, parentId)
                }
                onReact={(commentId, reaction) =>
                  comments.toggleNodeReaction(id, commentId, reaction)
                }
              />
            </div>
          </div>
        </div>
      )}

      {isTeacher && (
        <CreateQuizModal
          key={`${roadmapId}:${id}`}
          isOpen={isCreateQuizOpen}
          onClose={() => setIsCreateQuizOpen(false)}
          onCreate={handleCreateQuiz}
          isCreating={false}
          contextLabel="node"
            onPublished={handleAiPublished}
            onAiGenerated={handleAiQuizGenerated}
            aiSource={roadmapId ? { roadmapId, nodeId: id, nodeContent: content ?? "" } : undefined}
        />
      )}
    </div>
  );
}

export default ContentView;
