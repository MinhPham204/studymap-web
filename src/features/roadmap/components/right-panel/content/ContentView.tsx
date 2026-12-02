import NodeSavedActions from "../../../../learning/my-learning/NodeSavedActions";
import DOMPurify from "dompurify";
import { useEffect, useRef, useState } from "react";
import { FaBookOpen, FaCheckCircle, FaClipboardCheck, FaCommentDots, FaHistory, FaLayerGroup, FaPlay, FaPlus, FaQuestionCircle, FaTimesCircle } from "react-icons/fa";
import { IoChevronBack, IoChevronForward, IoCloseSharp } from "react-icons/io5";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { useAppSelector } from "../../../../../store/hooks";
import type { NodeTracking, RoadmapPublishedResponse, RoadmapActivityAttachment } from "../../../../../types/dto/roadmap.dto";
import type { Resource } from "../../../../../types/Node";
import type { GetQuizAttemptResponse, Quiz, QuizAttemptSummaryEntry, QuizFormData } from "../../../../../types/dto/quiz";
import { RoadmapService } from "../../../../../service/roadmap.service";
import { getResourceHref, isResourcePreviewable } from "../../nodes/resource-link";
import { QuizService } from "../../../../../service/quiz.service";
import AssignmentService from "../../../../../service/assignment.service";
import FlashcardService from "../../../../../service/flashcard.service";
import { classroomService, type AllocationActivity } from "../../../../classes/class.service";
import type { AssignmentListItem } from "../../../../../types/dto/assignment";
import type { FlashcardSet } from "../../../../../types/dto/flashcard";
import { CreateQuizModal } from "../../quizz/CreateQuizModal";
import { MaterialsWorkspace } from "../../../../../pages/LearningMaterialsPage";
import { loadNodeQuizzes } from "../../../../learning/utils/load-node-quizzes";
import StatusDropdown from "./StatusDropdown";
import AIChatPanel from "./AIChatPanel";
import NodeCommentSection from "../../../../../components/Comments/NodeCommentSection";
import NodeContentStudy from "./NodeContentStudy";
import ResourceStudyLink from "../../resources/ResourceStudyLink";
import useComments from "../../../hooks/useComments";
import { createPortal } from "react-dom";

const ALLOWED_IFRAME_HOSTS = new Set([
  "www.youtube.com",
  "youtube.com",
  "www.youtube-nocookie.com",
  "youtube-nocookie.com",
]);

type ActivityFilter = "ALL" | "TO_DO" | "COMPLETED" | "QUIZ" | "ASSIGNMENT" | "FLASHCARD";
type ActivityCounts = { QUIZ: number; ASSIGNMENT: number; FLASHCARD: number };
const EMPTY_ACTIVITY_COUNTS: ActivityCounts = { QUIZ: 0, ASSIGNMENT: 0, FLASHCARD: 0 };

function atPositions<T extends { id: string; logicalActivityId?: string | null }>(rows: T[], positions: RoadmapActivityAttachment[], type: RoadmapActivityAttachment["assetType"]) {
  return positions.filter(item => item.assetType === type).flatMap(item => {
    const row = rows.find(value => value.id === item.assetId && (!value.logicalActivityId || value.logicalActivityId === item.logicalActivityId));
    return row ? [{ ...row, logicalActivityId: item.logicalActivityId }] : [];
  });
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
  resources = [],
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
  roadmapId: roadmapIdProp,
  publishedSnapshot,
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
  roadmapId?: string;
  publishedSnapshot?: RoadmapPublishedResponse;
}) {
  const [trackingStatus, setTrackingStatus] = useState<NodeTracking | undefined>(
    initialTrackingStatus,
  );
  const roadmapIdFromView = useAppSelector((state) => state.roadmap.view.roadmapId);
  const roadmapId = roadmapIdProp || roadmapIdFromView;
  const userRole = useAppSelector((state) => state.auth.user.profile?.role);
  const isTeacher = userRole === "TEACHER";
  const [isAIChatOpen, setIsAIChatOpen] = useState(false);
  const [isCommentPopupOpen, setIsCommentPopupOpen] = useState(false);
  const [nodeQuizzes, setNodeQuizzes] = useState<Quiz[]>([]);
  const [nodeLearningItems, setNodeLearningItems] = useState<AllocationActivity[]>([]);
  const [nodeAssignments, setNodeAssignments] = useState<AssignmentListItem[]>([]);
  const [nodeFlashcards, setNodeFlashcards] = useState<FlashcardSet[]>([]);
  const [publishedActivityCounts, setPublishedActivityCounts] = useState<ActivityCounts>(EMPTY_ACTIVITY_COUNTS);
  const [activitiesLoading, setActivitiesLoading] = useState(false);
  const [activityErrors, setActivityErrors] = useState<string[]>([]);
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>("ALL");
  const [openLearningPanel, setOpenLearningPanel] = useState<"resources" | "activities" | null>(null);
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
  const requestedResource = searchParams.get("resourceId");
  const requestedNode = searchParams.get("nodeId");
  useEffect(() => {
    if (!allocationId || requestedNode !== id || !requestedResource) return;
    const card = document.getElementById(`class-resource-${id}-${requestedResource}`);
    card?.scrollIntoView?.({ block: "nearest" });
  }, [allocationId, id, requestedNode, requestedResource]);
  const scopeQuery = (logicalActivityId?: string) => allocationId ? `?allocationId=${encodeURIComponent(allocationId)}${logicalActivityId ? `&logicalActivityId=${encodeURIComponent(logicalActivityId)}` : ""}` : "";
  const renderAllocationSchedule = (logicalActivityId?: string) => {
    if (!allocationId || !logicalActivityId || historyReadOnly) return null;
    const item = nodeLearningItems.find(value => value.logicalActivityId === logicalActivityId);
    return <p className="mt-2 text-xs text-[var(--foreground-muted)]">{item ? `${item.required ? "Required" : "Optional"} · ${item.effectiveDeadlineAt ? `Due ${new Date(item.effectiveDeadlineAt).toLocaleString()}` : "No deadline"}` : "Schedule unavailable"}</p>;
  };
  const classId = searchParams.get("classId") ?? undefined;
  const roadmapVersionId = searchParams.get("roadmapVersionId") ?? undefined;
  const [isResizing, setIsResizing] = useState(false);
  const activityPreviewOnly = publishedPreview || isTeacher;
  const canOpenLearningPanels = publishedPreview || (!readOnly && !historyReadOnly);
  const studyTarget = (resource: Resource) => !isTeacher && !readOnly && !historyReadOnly
    && !publishedPreview && roadmapId && resource.resourceId
    ? { roadmapId, nodeId: id, resourceId: resource.resourceId, allocationId } : undefined;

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
                  const count = history.result?.length ?? 0;
                  return { ...quiz, userStatus: undefined, scopedAttemptsCount: count,
                    statusTakeQuiz: active.result.mode === "CONTINUE" ? "CONTINUE" as const : quiz.maxAttempts && count >= quiz.maxAttempts ? "EXHAUSTED" as const : "START" as const };
                } catch { nextErrors.push("quiz progress"); return { ...quiz, userStatus: undefined, statusTakeQuiz: undefined }; }
              }));
              if (cancelled) return;
              setNodeQuizzes(scoped);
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
        if (!cancelled) setActivitiesLoading(false);
      }
    };
    void loadNodeActivities();
    return () => { cancelled = true; };
  }, [allocationId, classId, historyReadOnly, id, isTeacher, publishedPreview, publishedSnapshot, readOnly, roadmapId, roadmapVersionId]);

  const comments = useComments(roadmapId || "");
  const nodeComments = comments.getCommentsForNode(id);
  const isNodeCommentsLoading = comments.isNodeCommentsLoading(id);
  const completedQuizCount = nodeQuizzes.filter((quiz) => Boolean(quiz.userStatus?.isPassed)).length;
  const submittedAssignmentCount = nodeAssignments.filter((assignment) => Boolean(assignment.submissionId)).length;
  const trackedActivityCount = publishedActivityCounts.QUIZ + publishedActivityCounts.ASSIGNMENT;
  const completedTrackedActivityCount = completedQuizCount + submittedAssignmentCount;
  const trackedActivityPercent = trackedActivityCount === 0
    ? 0
    : Math.round((completedTrackedActivityCount / trackedActivityCount) * 100);
  const quizMatchesFilter = (quiz: Quiz) => activityFilter === "ALL"
    || activityFilter === "QUIZ"
    || (activityFilter === "COMPLETED" ? Boolean(quiz.userStatus?.isPassed) : activityFilter === "TO_DO" ? !quiz.userStatus?.isPassed : false);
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
    setTrackingStatus(initialTrackingStatus);
  }, [initialTrackingStatus]);

  useEffect(() => {
    setOpenLearningPanel(null);
    setActivityFilter("ALL");
  }, [id]);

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
      if (response.result) navigate(`/flashcards/study/${response.result.id}`);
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
          const count = history.result.length;
          return { ...quiz, userStatus: undefined, scopedAttemptsCount: count,
            statusTakeQuiz: active.result.mode === "CONTINUE" ? "CONTINUE" as const : quiz.maxAttempts && count >= quiz.maxAttempts ? "EXHAUSTED" as const : "START" as const };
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

  const handleToggleHistory = async (quizId: string) => {
    if (openHistoryFor === quizId) {
      setOpenHistoryFor(null);
      return;
    }
    setOpenHistoryFor(quizId);
    if (historyCache.current[quizId]) {
      setHistoryByQuiz((prev) => ({ ...prev, [quizId]: historyCache.current[quizId] }));
      return;
    }
    setLoadingHistoryFor(quizId);
    try {
      const response = await QuizService.getStudentAttemptsForQuiz(quizId, allocationId);
      const entries = response.result ?? [];
      historyCache.current[quizId] = entries;
      setHistoryByQuiz((prev) => ({ ...prev, [quizId]: entries }));
    } catch {
      historyCache.current[quizId] = [];
      setHistoryByQuiz((prev) => ({ ...prev, [quizId]: [] }));
    } finally {
      setLoadingHistoryFor(null);
    }
  };

  if (resourcesOnly) {
    return (
      <div className="pointer-events-auto flex h-full w-full flex-col overflow-hidden rounded-l-2xl bg-white p-6 shadow-2xl">
        <header className="mb-5 flex items-start justify-between border-b border-ink-200 pb-4">
          <div><p className="text-xs font-semibold uppercase tracking-wide text-primary-700">Resource node</p><h2 className="mt-1 text-xl font-bold text-ink-900">{nodeTitle || "Learning Resources"}</h2><p className="mt-1 text-sm text-ink-600">Resources attached to this node.</p></div>
          <button type="button" onClick={() => setOpenContent(false)} aria-label="Close resources" className="rounded-lg p-2 text-ink-600 transition-colors hover:bg-ink-100 hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"><IoCloseSharp className="h-6 w-6" /></button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto space-y-3">
          {resources.length ? [...resources].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((resource, index) => {
            const href = getResourceHref(resource);
            return <article id={resource.resourceId ? `class-resource-${id}-${resource.resourceId}` : undefined} key={resource.resourceId || `${resource.fileId || resource.url}-${index}`} className="rounded-xl border border-ink-200 bg-ink-50 p-4 transition-colors hover:border-primary-300 hover:bg-primary-50">
              {href ? <ResourceStudyLink resource={resource} target={studyTarget(resource)} label={resource.title} className="font-semibold text-primary-700 hover:text-primary-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500" /> : <span className="font-semibold text-ink-700">{resource.title}</span>}
              <p className="mt-1 text-xs text-ink-600">{resource.kind || "Resource"}{resource.purpose ? ` · ${resource.purpose}` : ""}{resource.required ? " · Required" : " · Reference"}</p>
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
      className="pointer-events-auto relative flex h-full max-w-[92vw] flex-col overflow-hidden border-l border-ink-200 bg-white p-6 shadow-2xl md:p-8"
      style={{ width: panelWidth }}
    >
      <button
        type="button"
        aria-label="Resize content panel"
        onMouseDown={() => setIsResizing(true)}
        className="group absolute left-0 top-0 h-full w-3 -translate-x-1/2 cursor-ew-resize bg-transparent transition-colors hover:bg-primary-100/60"
      >
        <span className="absolute left-1/2 top-1/2 h-12 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink-200 opacity-0 transition-opacity group-hover:opacity-100" />
      </button>
      <div className="flex min-h-0 flex-1 flex-row gap-4">
        <div className="flex w-full min-h-0 flex-col gap-3 transition-all duration-300">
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
                    <button
                      className="flex items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-3 py-1.5 text-sm font-medium text-ink-700 transition-all duration-200 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
                      onClick={handleOpenCommentPopup}
                    >
                      <FaCommentDots className="h-3.5 w-3.5 text-sky-500" />
                      Comments
                    </button>
                    <button
                      type="button"
                      className="flex items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-3 py-1.5 text-sm font-medium text-ink-700 transition-all duration-200 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700"
                      onClick={() => void handleOpenQuizList()}
                    >
                      <FaQuestionCircle className="h-3.5 w-3.5 text-violet-500" />
                      Quizzes
                    </button>
                    {isTeacher && (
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
                    <button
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
                    </button>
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
                    onClick={onPrev}
                    disabled={!hasPrev}
                    className="rounded-lg p-2 transition-colors hover:bg-ink-200 disabled:opacity-30 disabled:cursor-not-allowed"
                    aria-label="Previous node"
                  >
                    <IoChevronBack className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={onNext}
                    disabled={!hasNext}
                    className="rounded-lg p-2 transition-colors hover:bg-ink-200 disabled:opacity-30 disabled:cursor-not-allowed"
                    aria-label="Next node"
                  >
                    <IoChevronForward className="h-5 w-5" />
                  </button>
                </>
              )}
              <button
                className="rounded-lg p-2 transition-colors hover:bg-ink-200"
                onClick={() => setOpenContent(false)}
                aria-label="Close content panel"
              >
                <IoCloseSharp className="h-6 w-6" />
              </button>
            </div>
          </div>

          {canOpenLearningPanels && !resourcesOnly && <nav aria-label="Node learning panels" className="grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-2">
            <button type="button" onClick={() => setOpenLearningPanel("resources")} className="group flex items-center justify-between rounded-2xl border border-sky-100 bg-gradient-to-br from-sky-50 to-white p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500">
              <span className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-700 transition-colors group-hover:bg-sky-200"><FaBookOpen /></span><span><span className="block text-sm font-bold text-ink-900">Learning Resources</span><span className="mt-0.5 block text-xs text-ink-500">Open files and links for this node</span></span></span><span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-sky-800 shadow-sm">{resources.length}</span>
            </button>
            <button type="button" onClick={() => setOpenLearningPanel("activities")} className="group flex items-center justify-between rounded-2xl border border-primary-100 bg-gradient-to-br from-primary-50 to-white p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
              <span className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-100 text-primary-700 transition-colors group-hover:bg-primary-200"><FaLayerGroup /></span><span><span className="block text-sm font-bold text-ink-900">Learning Activity</span><span className="mt-0.5 block text-xs text-ink-500">Quizzes, assignments, and flashcards</span></span></span><span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-primary-800 shadow-sm">{publishedActivityCount}</span>
            </button>
          </nav>}

          {content && (!isTeacher && !readOnly && !historyReadOnly && !publishedPreview && roadmapId
            ? <NodeContentStudy roadmapId={roadmapId} nodeId={id} allocationId={allocationId}
                sanitizedHtml={sanitizeNodeContent(content)} />
            : <div className="tiptap-content mt-1 min-h-0 flex-1 overflow-y-auto rounded-xl border border-ink-200 bg-ink-50 p-4"
                dangerouslySetInnerHTML={{ __html: sanitizeNodeContent(content) }} />)}
        </div>
      </div>

      {openLearningPanel && canOpenLearningPanels && !resourcesOnly && <section aria-label={openLearningPanel === "resources" ? "Learning Resources panel" : "Learning Activity panel"} className="absolute inset-0 z-30 flex min-h-0 flex-col bg-white p-5 shadow-2xl sm:p-7">
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-ink-200 pb-5">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" onClick={() => setOpenLearningPanel(null)} aria-label="Back to node" className="rounded-xl border border-ink-200 bg-white p-2.5 text-ink-600 transition-colors hover:border-primary-300 hover:bg-primary-50 hover:text-primary-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"><IoChevronBack className="h-5 w-5" /></button>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary-700">{nodeTitle || "Roadmap node"}</p>
              <h3 className="mt-1 truncate text-xl font-bold text-ink-950">{openLearningPanel === "resources" ? "Learning Resources" : "Learning Activity"}</h3>
              <p className="mt-1 text-sm text-ink-500">{openLearningPanel === "resources" ? "Materials attached to this node." : publishedPreview ? "Activities in the current Published snapshot." : "Activities in the current Published roadmap and your class."}</p>
            </div>
          </div>
          <button type="button" onClick={() => setOpenLearningPanel(null)} aria-label="Close learning panel" className="rounded-xl p-2 text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"><IoCloseSharp className="h-6 w-6" /></button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto py-5">
          {openLearningPanel === "resources" ? resources.length ? <div className="grid gap-3 sm:grid-cols-2">
            {[...resources].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((resource, index) => {
              const href = getResourceHref(resource);
              return <article id={resource.resourceId ? `class-resource-${id}-${resource.resourceId}` : undefined} key={resource.resourceId || `${resource.fileId || resource.url}-${index}`} className="group rounded-2xl border border-ink-200 bg-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-300 hover:bg-sky-50/40 hover:shadow-md">
                <div className="flex items-start justify-between gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 transition-colors group-hover:bg-sky-100"><FaBookOpen /></span><span className="rounded-full bg-ink-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-ink-500">{resource.kind || "Resource"}</span></div>
                <h4 className="mt-4 font-semibold text-ink-900">{href ? <ResourceStudyLink resource={resource} target={studyTarget(resource)} label={resource.title} className="rounded-sm hover:text-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500" /> : resource.title}</h4>
                <p className="mt-1 text-sm text-ink-600">{resource.purpose || "Supporting material for this node."}</p>
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-ink-100 pt-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${resource.required ? "bg-amber-50 text-amber-800" : "bg-ink-50 text-ink-600"}`}>{resource.required ? "Required" : "Reference"}</span>{href ? <ResourceStudyLink resource={resource} target={studyTarget(resource)} label={resource.fileId && !isResourcePreviewable(resource) ? "Download" : "Open"} className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-semibold text-primary-700 transition-colors hover:bg-primary-50 hover:text-primary-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500" /> : <span className="text-xs text-amber-700">Link unavailable</span>}</div>
                {resource.fileId && !isResourcePreviewable(resource) && href && <p className="mt-2 text-xs text-ink-500">This file downloads because inline preview is unavailable.</p>}
              </article>;
            })}
          </div> : <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-ink-300 bg-ink-50/50 px-6 text-center"><FaBookOpen className="h-8 w-8 text-ink-300" /><h4 className="mt-3 font-semibold text-ink-800">No learning resources</h4><p className="mt-1 max-w-sm text-sm text-ink-500">Files and links for this node will appear here once they are added.</p></div> : activitiesLoading ? <div role="status" className="flex min-h-64 items-center justify-center gap-3 text-sm text-ink-600"><span className="h-5 w-5 animate-spin rounded-full border-2 border-primary-200 border-t-primary-600" />Loading Published activities…</div> : <div className="space-y-5">
            {activityErrors.length > 0 && <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"><p className="font-semibold">Some activity types could not be loaded.</p><p className="mt-1 text-amber-800">Unavailable: {activityErrors.join(", ")}. The activities that loaded successfully remain available below.</p></div>}
            {nodeQuizzes.length + nodeAssignments.length + nodeFlashcards.length === 0 ? <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-ink-300 bg-ink-50/50 px-6 text-center"><FaLayerGroup className="h-8 w-8 text-ink-300" /><h4 className="mt-3 font-semibold text-ink-800">{publishedActivityCount > 0 || activityErrors.length > 0 ? "Activity details could not be displayed" : "No activities on this node"}</h4><p className="mt-1 max-w-sm text-sm text-ink-500">{publishedActivityCount > 0 || activityErrors.length > 0 ? "This node has Published activities, but the detail APIs did not return them for this account. Check access or refresh the panel." : "Quizzes, assignments, and flashcards appear here after they are attached and published."}</p></div> : <>
              <section aria-label="Activity progress" className="rounded-2xl border border-primary-100 bg-gradient-to-br from-primary-50 via-white to-sky-50 p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-primary-700">Node activity checklist</p><p className="mt-1 text-sm text-ink-600">Quiz counts when passed; Assignment counts when submitted. Flashcards are support material and do not count.</p></div>
                  {activityPreviewOnly ? <span className="rounded-full border border-ink-200 bg-white px-3 py-1.5 text-xs font-semibold text-ink-600">Published · learner progress hidden</span> : trackedActivityCount > 0 ? <span className="rounded-full border border-primary-200 bg-white px-3 py-1.5 text-sm font-bold text-primary-800">{completedTrackedActivityCount} / {trackedActivityCount} complete</span> : <span className="rounded-full border border-ink-200 bg-white px-3 py-1.5 text-xs font-semibold text-ink-600">No progress-tracked activities</span>}
                </div>
                {!activityPreviewOnly && trackedActivityCount > 0 && <div className="mt-4 h-2 overflow-hidden rounded-full bg-white" role="progressbar" aria-label="Node activity progress" aria-valuemin={0} aria-valuemax={trackedActivityCount} aria-valuenow={completedTrackedActivityCount}>
                  <div className="h-full rounded-full bg-gradient-to-r from-primary-600 to-sky-500 transition-[width] duration-300" style={{ width: `${trackedActivityPercent}%` }} />
                </div>}
                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full bg-violet-50 px-3 py-1.5 font-semibold text-violet-800">Quiz · {activityPreviewOnly ? publishedActivityCounts.QUIZ : `${completedQuizCount}/${publishedActivityCounts.QUIZ}`}</span>
                  <span className="rounded-full bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-800">Assignment · {activityPreviewOnly ? publishedActivityCounts.ASSIGNMENT : `${submittedAssignmentCount}/${publishedActivityCounts.ASSIGNMENT}`}</span>
                  <span className="rounded-full bg-sky-50 px-3 py-1.5 font-semibold text-sky-800">Flashcards · {publishedActivityCounts.FLASHCARD} support</span>
                </div>
              </section>

              <nav aria-label="Filter learning activities" className="flex flex-wrap gap-2 rounded-2xl border border-ink-100 bg-ink-50 p-2">
                {(activityPreviewOnly
                  ? [{ id: "ALL", label: `All · ${publishedActivityCount}` }, { id: "QUIZ", label: `Quiz · ${publishedActivityCounts.QUIZ}` }, { id: "ASSIGNMENT", label: `Assignment · ${publishedActivityCounts.ASSIGNMENT}` }, { id: "FLASHCARD", label: `Flashcard · ${publishedActivityCounts.FLASHCARD}` }]
                  : [{ id: "ALL", label: "All" }, { id: "TO_DO", label: "To do" }, { id: "COMPLETED", label: "Completed" }]
                ).map((filter) => <button key={filter.id} type="button" aria-pressed={activityFilter === filter.id} onClick={() => setActivityFilter(filter.id as ActivityFilter)} className={`rounded-xl px-3.5 py-2 text-sm font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${activityFilter === filter.id ? "bg-primary-700 text-white shadow-sm hover:bg-primary-800" : "bg-white text-ink-600 hover:bg-primary-50 hover:text-primary-800"}`}>{filter.label}</button>)}
              </nav>
              {!activityPreviewOnly && <p className="-mt-3 px-1 text-xs text-ink-500">To do and Completed filter progress-tracked activities. Flashcards remain under All because they are optional support.</p>}

              {!hasVisibleActivities ? <div className="flex min-h-40 flex-col items-center justify-center rounded-2xl border border-dashed border-ink-300 bg-ink-50/50 px-6 text-center"><FaCheckCircle className="h-7 w-7 text-emerald-400" /><h4 className="mt-3 font-semibold text-ink-800">No activities in this filter</h4><p className="mt-1 text-sm text-ink-500">Choose another filter to see the rest of this node&apos;s activities.</p></div> : <div className="space-y-3">
                {visibleQuizzes.length > 0 && <details open className="group/section overflow-hidden rounded-2xl border border-violet-100 bg-white shadow-sm">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 bg-violet-50/70 px-4 py-3 transition-colors hover:bg-violet-100/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500 sm:px-5">
                    <span className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-violet-700 shadow-sm"><FaQuestionCircle /></span><span><span className="block font-bold text-ink-900">Quizzes</span><span className="text-xs text-ink-500">{activityPreviewOnly ? `${publishedActivityCounts.QUIZ} attached to this node` : `${completedQuizCount} of ${publishedActivityCounts.QUIZ} passed`}</span></span></span><span className="flex items-center gap-2"><span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-violet-800 shadow-sm">{activityPreviewOnly ? publishedActivityCounts.QUIZ : `${completedQuizCount}/${publishedActivityCounts.QUIZ}`}</span><IoChevronForward className="h-4 w-4 text-ink-400 transition-transform group-open/section:rotate-90" /></span>
                  </summary>
                  <div className="grid gap-3 border-t border-violet-100 p-3 sm:grid-cols-2 sm:p-4">
                    {visibleQuizzes.map((quiz) => { const passed = Boolean(quiz.userStatus?.isPassed); const quizStatus = activityPreviewOnly ? "Published" : passed ? "Passed" : quiz.statusTakeQuiz === "CONTINUE" ? "In progress" : (quiz.scopedAttemptsCount ?? quiz.userStatus?.attemptsCount ?? 0) > 0 ? "Attempted" : "Not started"; return <article key={`quiz-${quiz.logicalActivityId ?? quiz.id}`} className="group rounded-2xl border border-violet-100 bg-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-md">
                      <div className="flex items-start justify-between gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700 transition-colors group-hover:bg-violet-100"><FaQuestionCircle /></span><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${passed && !activityPreviewOnly ? "bg-emerald-50 text-emerald-800" : "bg-violet-50 text-violet-800"}`}>{quizStatus}</span></div><h4 className="mt-4 font-semibold text-ink-900">{quiz.title}</h4><p className="mt-1 text-sm text-ink-500">{quiz.questionCount} question{quiz.questionCount === 1 ? "" : "s"}{quiz.durationMinutes ? ` · ${quiz.durationMinutes} min` : ""}</p>
                      {renderAllocationSchedule(quiz.logicalActivityId)}{!activityPreviewOnly && <button type="button" disabled={quiz.statusTakeQuiz === "EXHAUSTED"} onClick={() => navigate(`/quizzes/${quiz.id}/attempt${scopeQuery(quiz.logicalActivityId)}`)} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-violet-800 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:cursor-not-allowed disabled:bg-ink-300"><FaPlay className="h-3 w-3" />{quiz.statusTakeQuiz === "CONTINUE" ? "Continue quiz" : quiz.statusTakeQuiz === "EXHAUSTED" ? "No attempts left" : passed ? "Review quiz" : "Start quiz"}</button>}
                    </article>; })}
                  </div>
                </details>}

                {visibleAssignments.length > 0 && <details open className="group/section overflow-hidden rounded-2xl border border-emerald-100 bg-white shadow-sm">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 bg-emerald-50/70 px-4 py-3 transition-colors hover:bg-emerald-100/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500 sm:px-5">
                    <span className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-emerald-700 shadow-sm"><FaClipboardCheck /></span><span><span className="block font-bold text-ink-900">Assignments</span><span className="text-xs text-ink-500">{activityPreviewOnly ? `${publishedActivityCounts.ASSIGNMENT} attached to this node` : `${submittedAssignmentCount} of ${publishedActivityCounts.ASSIGNMENT} submitted`}</span></span></span><span className="flex items-center gap-2"><span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-emerald-800 shadow-sm">{activityPreviewOnly ? publishedActivityCounts.ASSIGNMENT : `${submittedAssignmentCount}/${publishedActivityCounts.ASSIGNMENT}`}</span><IoChevronForward className="h-4 w-4 text-ink-400 transition-transform group-open/section:rotate-90" /></span>
                  </summary>
                  <div className="grid gap-3 border-t border-emerald-100 p-3 sm:grid-cols-2 sm:p-4">
                    {visibleAssignments.map((assignment) => { const submitted = Boolean(assignment.submissionId); const submissionStatus = assignment.submissionStatus?.toUpperCase(); const statusLabel = activityPreviewOnly ? "Published" : !submitted ? "Not submitted" : submissionStatus === "GRADED" ? "Graded" : submissionStatus === "RETURNED" ? "Returned" : submissionStatus === "REJECTED" ? "Needs attention" : "Submitted"; return <article key={`assignment-${assignment.logicalActivityId ?? assignment.id}`} className="group rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md">
                      <div className="flex items-start justify-between gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition-colors group-hover:bg-emerald-100"><FaClipboardCheck /></span><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${submitted && !activityPreviewOnly ? "bg-emerald-50 text-emerald-800" : "bg-ink-50 text-ink-600"}`}>{statusLabel}</span></div><h4 className="mt-4 font-semibold text-ink-900">{assignment.title}</h4><p className="mt-1 line-clamp-2 text-sm text-ink-500">{assignment.description || (assignment.type === "file" ? "Submit a file for this node." : "Submit your response for this node.")}</p>
                      {renderAllocationSchedule(assignment.logicalActivityId)}{!activityPreviewOnly && <button type="button" onClick={() => navigate(`/roadmap/${roadmapId}/assignments/${assignment.id}/submit${scopeQuery(assignment.logicalActivityId)}`, { state: { returnTo: `${location.pathname}${location.search}` } })} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-emerald-800 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"><FaClipboardCheck className="h-3.5 w-3.5" />{assignment.submissionId ? "Open submission" : "Submit assignment"}</button>}
                    </article>; })}
                  </div>
                </details>}

                {visibleFlashcards.length > 0 && <details open className="group/section overflow-hidden rounded-2xl border border-sky-100 bg-white shadow-sm">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 bg-sky-50/70 px-4 py-3 transition-colors hover:bg-sky-100/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-500 sm:px-5">
                    <span className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-sky-700 shadow-sm"><FaBookOpen /></span><span><span className="block font-bold text-ink-900">Flashcards</span><span className="text-xs text-ink-500">Optional study support · excluded from progress</span></span></span><span className="flex items-center gap-2"><span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-sky-800 shadow-sm">{nodeFlashcards.length} support</span><IoChevronForward className="h-4 w-4 text-ink-400 transition-transform group-open/section:rotate-90" /></span>
                  </summary>
                  <div className="grid gap-3 border-t border-sky-100 p-3 sm:grid-cols-2 sm:p-4">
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
      </section>}

      {!readOnly && !historyReadOnly &&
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
            <div className="flex-1 overflow-y-auto p-5">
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
                    const attempted = us?.hasAttempted || (us?.attemptsCount ?? 0) > 0;
                    const isHistoryOpen = openHistoryFor === quiz.id;
                    const historyEntries = historyByQuiz[quiz.id] ?? [];
                    const isLoadingHistory = loadingHistoryFor === quiz.id;
                    return (
                      <div key={quiz.id} className="rounded-xl border border-ink-200 bg-ink-50 overflow-hidden">
                        <div className="flex items-center justify-between px-4 py-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="text-sm font-semibold text-ink-900">{quiz.title}</p>
                              {isTeacher && <span className="text-xs text-[var(--foreground-muted)]">{quiz.visible ? "Published" : "Draft"}</span>}
                              {us?.isPassed && (
                                <FaCheckCircle className="h-3.5 w-3.5 text-emerald-500 shrink-0" title="Passed" />
                              )}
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
                                    {us?.attemptsCount ?? 0} attempt{(us?.attemptsCount ?? 0) !== 1 ? "s" : ""}
                                  </span>
                                  {us?.highestScore != null && (
                                    <>
                                      <span className="text-ink-300">·</span>
                                      <span className="text-xs text-ink-500">
                                        Best: <span className="font-semibold text-ink-700">{us.highestScore}%</span>
                                      </span>
                                    </>
                                  )}
                                </>
                              )}
                              {quiz.maxAttempts != null && us?.attemptsLeft != null && (
                                <>
                                  <span className="text-ink-300">·</span>
                                  <span className={`text-xs font-medium ${us.attemptsLeft === 0 ? "text-red-500" : "text-amber-600"}`}>
                                    {us.attemptsLeft} left
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 ml-3 shrink-0">
                            {attempted && (
                              <button
                                onClick={() => handleToggleHistory(quiz.id)}
                                className="rounded-lg border border-ink-200 bg-white px-2 py-1.5 text-xs font-medium text-ink-600 hover:bg-ink-100 transition-colors flex items-center gap-1"
                                title="View attempt history"
                              >
                                <FaHistory className="h-3 w-3" />
                                History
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
                                  navigate(`/quizzes/${quiz.id}/attempt?${params.toString()}`);
                                }} className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700">Continue saved attempt</button>
                              ) : <span className="rounded-lg bg-gray-100 px-3 py-1.5 text-xs text-gray-600">No in-progress attempt for this version</span>
                            ) : quiz.statusTakeQuiz !== "EXHAUSTED" && (
                              <button
                                onClick={() => {
                                  setIsQuizListOpen(false);
                                  navigate(`/quizzes/${quiz.id}/attempt${scopeQuery(quiz.logicalActivityId)}`);
                                }}
                                className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 transition-colors"
                              >
                                {quiz.statusTakeQuiz === "CONTINUE" ? "Continue" : "Start"}
                              </button>
                            )}
                            {!isTeacher && quiz.statusTakeQuiz === "EXHAUSTED" && (
                              <span className="rounded-lg bg-ink-100 px-3 py-1.5 text-xs font-medium text-ink-400">
                                Exhausted
                              </span>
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
                                      {entry.submittedAt && (
                                        <span className="text-ink-400 ml-1">
                                          · {new Date(entry.submittedAt).toLocaleDateString()}
                                        </span>
                                      )}
                                    </span>
                                    <div className="flex items-center gap-2">
                                      <span className="font-semibold text-ink-700">{entry.score}%</span>
                                      {entry.isPassed ? (
                                        <FaCheckCircle className="h-3 w-3 text-emerald-500" />
                                      ) : (
                                        <FaTimesCircle className="h-3 w-3 text-red-400" />
                                      )}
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
            </div>
          </div>
        </div>
      )}

      {!readOnly && !historyReadOnly && isCommentPopupOpen && (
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
            aiSource={roadmapId ? { roadmapId, nodeId: id, nodeContent: content ?? "" } : undefined}
        />
      )}
    </div>
  );
}

export default ContentView;
