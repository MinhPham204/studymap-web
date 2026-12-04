import type { Edge, Node, Viewport } from "@xyflow/react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BsPencilSquare, BsThreeDotsVertical } from "react-icons/bs";
import { FaCommentDots, FaRegEdit } from "react-icons/fa";
import { FaBookOpen } from "react-icons/fa6";
import { FiCopy, FiMousePointer, FiMove, FiSearch } from "react-icons/fi";
import { HiOutlineDocumentText } from "react-icons/hi";
import { HiOutlineArrowDownTray, HiOutlineUserGroup } from "react-icons/hi2";
import { IoMdArrowBack } from "react-icons/io";
import { IoCheckmarkCircle, IoCloseSharp } from "react-icons/io5";
import { LuDot, LuTimer } from "react-icons/lu";
import { MdFullscreen, MdFullscreenExit } from "react-icons/md";
import { RiDeleteBin6Line } from "react-icons/ri";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { createPortal } from "react-dom";
import { Bounce, toast, ToastContainer } from "react-toastify";
import MainHeader from "../components/Header/MainHeader";
import ActionDropdown from "../components/ActionDropdown/ActionDropdown";
import RoadmapCommentPanel from "../components/Comments/RoadmapCommentPanel";
import LoadingScreen from "../components/LoadingPage/LoadingScreen";
import StarButton from "../components/StarButton/StarButton";
import { CustomeNodeTypes } from "../constants/roadmap-config";
import Access from "../features/roadmap/components/access/Access";
import RoadmapResourcesPanel from "../features/roadmap/components/resources/RoadmapResourcesPanel";
import LearningKitPanel from "../features/roadmap/components/resources/LearningKitPanel";
import StudentLearningPlan from "../features/classes/StudentLearningPlan";
import { FlashcardService } from "../service/flashcard.service";
import { configuredResource, loadClassResources, loadItemConfigs } from "../features/roadmap/class-resources";
import { useComments } from "../features/roadmap/hooks/useComments";
import { useIsRoadmapOwner } from "../features/roadmap/hooks/useIsRoadmapOwner";
import {
  useFocusMode,
  type PomodoroPhase,
} from "../features/roadmap/hooks/useFocusMode";
import RoadmapViewer from "../features/roadmap/RoadmapViewer";
import { PomodoroConfigDialog } from "../features/roadmap/components/focus/PomodoroConfigDialog";
import {
  convertToEdges,
  convertToTopics,
} from "../features/roadmap/utils/convert-data";
import { exportRoadmapElementToPdf } from "../features/roadmap/utils/export-roadmap-pdf";
import { RoadmapService } from "../service/roadmap.service";
import { loadRoadmapView, startAllocationLearning } from "../features/roadmap/loadRoadmapView";
import { classroomService } from "../features/classes/class.service";
import { loadAllocationTracking } from "../features/classes/allocationTracking";
import { userService } from "../service/user.service";
import {
  getMockCommunityOwnerById,
} from "../data/mock-community-roadmaps";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { setRoadmapId } from "../store/slices/roadmap/viewSlice";
import {
  type NodeTrackingResponse,
  type RoadmapResponse,
} from "../types/dto/roadmap.dto";
import type { UserEmailResponse } from "../types/dto/user.dto";
import { extractApiError, getErrorMessage } from "../features/learning/utils/error-handler";

type FocusHistoryEntry = {
  id: string;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
  targetWorkDuration: number;
  targetBreakDuration: number;
  exitReason: "manual" | "escape";
  isPomodoro: boolean;
  completedWorkSessions: number;
  completedBreakSessions: number;
  completedNodes: number;
  totalNodes: number;
  progressPercent: number;
};

const formatFocusChartMinutes = (minutes: number) =>
  minutes > 0 && minutes < 1 ? "<1m" : `${Math.round(minutes)}m`;

const OUTLINE_GROUPS = [
  { key: "IN_PROGRESS", label: "In progress" },
  { key: "PENDING", label: "To learn" },
  { key: "DONE", label: "Completed" },
  { key: "SKIP", label: "Skipped" },
] as const;

const OUTLINE_SORT_MODES = [
  { key: "canvas", label: "Canvas order" },
  { key: "learning", label: "Learning order" },
  { key: "progress", label: "Progress order" },
] as const;

type OutlineSortMode = (typeof OUTLINE_SORT_MODES)[number]["key"];

const ROADMAP_VERSION_NOT_FOUND = 1039;

const isOutlineTopicNode = (node: Node) =>
  node.data?.type === "TOPIC_NODE" || node.type === CustomeNodeTypes.RECTANGLE_TOPIC;

function ViewRoadmapPage() {
  const [openAction, setOpenAction] = useState(false);
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const [duplicateName, setDuplicateName] = useState("");
  const [duplicateSource, setDuplicateSource] = useState<"DRAFT" | "PUBLISHED">("PUBLISHED");
  const duplicateRequestId = useRef<string>("");
  const duplicateCheckpoint = useRef<{ checkpointId: string | null; checkpointSequence: number } | null>(null);
  const [isDuplicating, setIsDuplicating] = useState(false);
  const [roadmap, setRoadmap] = useState<RoadmapResponse>();
  const [allocationClassName, setAllocationClassName] = useState("");
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [nodeTracking, setNodeTracking] = useState<NodeTrackingResponse[]>();
  const [ownerInfo, setOwnerInfo] = useState<UserEmailResponse>();
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<"not-published" | "failed" | null>(null);
  const [showContent, setShowContent] = useState(false);
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  const [showFocusSummary, setShowFocusSummary] = useState(false);
  const [showResources, setShowResources] = useState(false);
  const [showLearningKit, setShowLearningKit] = useState(false);
  const [outlineProgressRevision, setOutlineProgressRevision] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [openAccess, setOpenAccess] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [focusHistory, setFocusHistory] = useState<FocusHistoryEntry[]>([]);
  const [hasLoadedNote, setHasLoadedNote] = useState(false);
  const [noteContent, setNoteContent] = useState("");
  const [isNoteSaved, setIsNoteSaved] = useState(true);
  const [noteId, setNoteId] = useState<string | null>(null);
  const [isNoteLoading, setIsNoteLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showZoomGuide, setShowZoomGuide] = useState(() => {
    if (typeof window === "undefined") return true;
    return localStorage.getItem("memap:hide-zoom-guide") !== "true";
  });
  const [interactionMode, setInteractionMode] = useState<"scroll" | "pan">(
    "scroll",
  );
  const [outlineSortMode, setOutlineSortMode] =
    useState<OutlineSortMode>("canvas");
  const [isQuickReviewMode, setIsQuickReviewMode] = useState(false);
  const [collapsedOutlineSections, setCollapsedOutlineSections] = useState<
    Record<string, boolean>
  >({});
  const [outlineSearch, setOutlineSearch] = useState("");
  const [activeOutlineNodeId, setActiveOutlineNodeId] = useState<string>();
  const [savedActiveNodeId, setSavedActiveNodeId] = useState<string>();
  const [savedViewport, setSavedViewport] = useState<Viewport | null>(null);
  const [isOutlineOpen, setIsOutlineOpen] = useState(false);
  const [outlineOrigin, setOutlineOrigin] = useState<{ x: number; y: number } | null>(null);
  const reduceMotion = useReducedMotion();
  const outlineDialogRef = useRef<HTMLDivElement>(null);
  const outlineCloseButtonRef = useRef<HTMLButtonElement>(null);
  const [focusRequest, setFocusRequest] = useState<{
    nodeId: string;
    nonce: number;
  } | null>(null);
  const [showPomodoroConfig, setShowPomodoroConfig] = useState(false);
  const [isViewFullscreen, setIsViewFullscreen] = useState(false);
  const [continueRequest, setContinueRequest] = useState<{
    nodeId: string;
    nonce: number;
    section?: "content" | "resources" | "activities" | "discussion";
  } | null>(null);

  const { id } = useParams();
  const location = useLocation();
  const query = new URLSearchParams(location.search);
  const allocationId = query.get("allocationId") || undefined;
  const classId = query.get("classId") || undefined;
  useEffect(() => {
    if (!isOutlineOpen) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    outlineCloseButtonRef.current?.focus();
    const handleDialogKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        const nestedDialog = event.target instanceof Element
          ? event.target.closest('[role="dialog"][aria-modal="true"]')
          : null;
        if (nestedDialog && nestedDialog !== outlineDialogRef.current) return;
        event.preventDefault();
        setIsOutlineOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = outlineDialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) { event.preventDefault(); outlineDialogRef.current?.focus(); return; }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", handleDialogKeyDown);
    return () => {
      document.removeEventListener("keydown", handleDialogKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [isOutlineOpen]);
  useEffect(() => {
    if (!classId || !allocationId) { setAllocationClassName(""); return; }
    let active = true;
    classroomService.get(classId).then((classroom) => {
      if (active) setAllocationClassName(classroom.name);
    }).catch(() => { if (active) setAllocationClassName(""); });
    return () => { active = false; };
  }, [classId, allocationId]);
  const requestedTopic = query.get("workspaceNodeId")
    || (allocationId && classId ? query.get("nodeId") : null);
  const requestedWorkspaceSection = query.get("workspaceSection");
  const workspaceReturnSection: "content" | "resources" | "activities" | "discussion" = requestedWorkspaceSection === "activities"
    || requestedWorkspaceSection === "resources"
    || requestedWorkspaceSection === "discussion"
    ? requestedWorkspaceSection
    : "content";
  const openedTopic = useRef<string | null>(null);
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const roadmapExportRef = useRef<HTMLDivElement | null>(null);
  const roadmapViewerShellRef = useRef<HTMLDivElement | null>(null);
  const actionMenuRef = useRef<HTMLDivElement | null>(null);
  const activeSessionIdRef = useRef<string | null>(null);
  const prevIsFullscreenRef = useRef(false);
  const hasRestoredActiveNodeRef = useRef(false);
  const isCommunityPreview = location.pathname.startsWith("/community/");

  useEffect(() => {
    if (!openAction) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !actionMenuRef.current?.contains(event.target)) {
        setOpenAction(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenAction(false);
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [openAction]);

  useEffect(() => {
    if (!requestedTopic || !showContent || roadmap?.id !== id || !nodes.some(node => node.id === requestedTopic)) return;
    if (openedTopic.current === location.key) return;
    openedTopic.current = location.key;
    const request = { nodeId: requestedTopic, nonce: Date.now(), section: workspaceReturnSection };
    setFocusRequest(request);
    setContinueRequest(request);
    const returnParams = new URLSearchParams(location.search);
    if (returnParams.has("workspaceNodeId")) {
      returnParams.delete("workspaceNodeId");
      returnParams.delete("workspaceSection");
      returnParams.delete("nodeId");
      const search = returnParams.toString();
      navigate(`${location.pathname}${search ? `?${search}` : ""}${location.hash}`, { replace: true });
    }
  }, [requestedTopic, workspaceReturnSection, showContent, roadmap?.id, id, nodes, location.key, location.pathname, location.search, location.hash, navigate]);

  const userRole = useAppSelector((state) => state.auth.user.profile?.role);
  const loadRoadmapForView = useCallback(async () => {
    if (allocationId || classId) {
      if (!allocationId || !classId) throw new Error("Class and allocation context are both required to open this roadmap.");
      const { published, allocation } = await classroomService.publishedAllocation(classId, allocationId);
      const [classResources, configs] = await Promise.all([loadClassResources(classId, allocationId), loadItemConfigs(classId, allocationId)]);
      const publishedRoadmapId = published.roadmapId || id;
      if (!publishedRoadmapId) throw new Error("The class allocation has no Published roadmap.");
      await startAllocationLearning(publishedRoadmapId, allocationId, userRole);
      return { result: {
        id: publishedRoadmapId,
        name: published.name,
        description: published.description,
        nodes: published.nodes?.map(node => ({ ...node, resources: [...(node.resources ?? []).map(resource => configuredResource(resource, "PUBLISHED_RESOURCE", node.nodeId, resource.resourceId ?? "", configs, allocation.nodeDeadlines?.[node.nodeId] ?? allocation.deadlineAt)), ...classResources.filter(item => item.scope === "NODE" && item.nodeId === node.nodeId).map(item => configuredResource(item.resource, "CLASS_RESOURCE", node.nodeId, item.id, configs, allocation.nodeDeadlines?.[node.nodeId] ?? allocation.deadlineAt))] })),
        edges: published.edges,
        scope: "GROUP",
        category: published.category,
        ownerId: published.publishedBy ?? "",
        permission: "VIEW",
        totalStar: 0,
        starred: false,
      } satisfies RoadmapResponse };
    }
    if (isCommunityPreview) {
      return RoadmapService.getPublicRoadmapById(id || "");
    }

    const cloneFlow = new URLSearchParams(location.search).get("clone") === "published" && userRole === "TEACHER";
    return loadRoadmapView(id || "", { startLearning: !cloneFlow });
  }, [allocationId, classId, id, isCommunityPreview, location.search, userRole]);

  const {
    isFullscreen,
    focusElapsed,
    finalFocusTime,
    lastSessionSummary,
    pauseFocus,
    resumeFocus,
    stopFocus,
    isPomodoroMode,
    pomodoroPhase,
    countdownTime,
    completedWorkSessions,
    completedBreakSessions,
    showPomodoroPrompt,
    setPomodoroConfig,
    startPomodoro,
    continuePomodoro,
    stopPomodoro,
  } = useFocusMode();

  const comments = useComments(id || "");
  const learnerId = useAppSelector((state) => state.auth.user.profile?.id);
  const focusHistoryStorageKey = id && learnerId
    ? `memap:roadmap-focus-history:${learnerId}:${id}`
    : null;
  const viewportStorageKey = id ? `memap:roadmap-viewport:${id}` : null;
  const activeNodeStorageKey = id ? `memap:roadmap-active-node:${id}` : null;

  useEffect(() => {
    if (!focusHistoryStorageKey) {
      setFocusHistory([]);
      return;
    }

    try {
      const savedHistory = localStorage.getItem(focusHistoryStorageKey);
      if (!savedHistory) {
        setFocusHistory([]);
        return;
      }

      const parsedHistory = JSON.parse(savedHistory) as FocusHistoryEntry[];
      setFocusHistory(Array.isArray(parsedHistory) ? parsedHistory : []);
    } catch {
      setFocusHistory([]);
    }
  }, [focusHistoryStorageKey]);

  useEffect(() => {
    hasRestoredActiveNodeRef.current = false;

    if (!viewportStorageKey || !activeNodeStorageKey) {
      setSavedViewport(null);
      setSavedActiveNodeId(undefined);
      return;
    }

    try {
      const rawViewport = localStorage.getItem(viewportStorageKey);
      const rawActiveNodeId = localStorage.getItem(activeNodeStorageKey);

      if (rawViewport) {
        setSavedViewport(JSON.parse(rawViewport) as Viewport);
      } else {
        setSavedViewport(null);
      }

      setSavedActiveNodeId(rawActiveNodeId ?? undefined);
    } catch {
      setSavedViewport(null);
      setSavedActiveNodeId(undefined);
    }
  }, [activeNodeStorageKey, viewportStorageKey]);

  useEffect(() => {
    if (
      !focusHistoryStorageKey ||
      !lastSessionSummary ||
      lastSessionSummary.durationSeconds <= 0
    ) {
      return;
    }

    const sessionId = activeSessionIdRef.current;
    if (sessionId) {
      activeSessionIdRef.current = null;
      RoadmapService.updateFocusedMinutes(sessionId, {
        focusedMinutes: Math.round(lastSessionSummary.durationSeconds / 60),
      }).catch(() => {});
    }

    const completedNodes =
      nodeTracking?.filter((node) => node.trackingStatus === "DONE").length ||
      0;
    const totalNodes = nodeTracking?.length || 0;
    const progressPercent =
      totalNodes > 0 ? Math.round((completedNodes / totalNodes) * 100) : 0;

    setFocusHistory((prev) => {
      const nextEntry: FocusHistoryEntry = {
        id: lastSessionSummary.endedAt,
        startedAt: lastSessionSummary.startedAt,
        endedAt: lastSessionSummary.endedAt,
        durationSeconds: lastSessionSummary.durationSeconds,
        targetWorkDuration: lastSessionSummary.targetWorkDuration,
        targetBreakDuration: lastSessionSummary.targetBreakDuration,
        exitReason: lastSessionSummary.exitReason,
        isPomodoro: lastSessionSummary.isPomodoro,
        completedWorkSessions: lastSessionSummary.completedWorkSessions,
        completedBreakSessions: lastSessionSummary.completedBreakSessions,
        completedNodes,
        totalNodes,
        progressPercent,
      };

      if (prev.some((entry) => entry.id === nextEntry.id)) {
        return prev;
      }

      const nextHistory = [nextEntry, ...prev].slice(0, 12);
      localStorage.setItem(focusHistoryStorageKey, JSON.stringify(nextHistory));
      return nextHistory;
    });
  }, [focusHistoryStorageKey, lastSessionSummary, nodeTracking]);

  useEffect(() => {
    setHasLoadedNote(false);
    setNoteContent("");
    setNoteId(null);
    setIsNoteSaved(true);
    setIsNoteLoading(false);
  }, [id]);

  const handleOpenNotes = async () => {
    setShowNotes(true);

    if (!id || hasLoadedNote) return;

    setIsNoteLoading(true);
    try {
      const res = await RoadmapService.getNote(id);
      const note = res.result;
      if (note) {
        setNoteContent(note.content ?? "");
        setNoteId(note.id);
      } else {
        setNoteContent("");
        setNoteId(null);
      }
      setIsNoteSaved(true);
      setHasLoadedNote(true);
    } catch {
      setNoteContent("");
      setNoteId(null);
      setIsNoteSaved(true);
      setHasLoadedNote(true);
    } finally {
      setIsNoteLoading(false);
    }
  };

  const handleSaveNote = async () => {
    if (!id) return;
    setIsSaving(true);
    try {
      if (noteId) {
        // Update existing note
        const res = await RoadmapService.updateNote(id, noteId, {
          content: noteContent,
        });
        if (res.result) setNoteId(res.result.id);
      } else {
        // Create new note
        const res = await RoadmapService.createNote(id, {
          content: noteContent,
        });
        if (res.result) setNoteId(res.result.id);
      }
      setIsNoteSaved(true);
    } catch {
      toast.error("Failed to save note. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleClearNote = async () => {
    if (!id) return;
    if (noteId) {
      try {
        await RoadmapService.deleteNote(id, noteId);
      } catch {
        toast.error("Failed to delete note. Please try again.");
      }
    }
    setNoteContent("");
    setNoteId(null);
    setIsNoteSaved(true);
  };

  const isRoadmapOwner = useIsRoadmapOwner(roadmap?.ownerId);
  const resourcesAction = {
    icon: <HiOutlineDocumentText className="w-[14px] h-[14px]" />,
    label: "Resources",
    onClick: () => {
      setOpenAction(false);
      setShowResources(true);
    },
  };
  // Fetch quizzes for this roadmap


  // Handle delete roadmap
  const handleDeleteRoadmap = async () => {
    if (!id) return;

    setIsDeleting(true);
    try {
      await RoadmapService.deleteRoadmap(id);
      toast.success("Roadmap deleted successfully.");
      setShowDeleteModal(false);
      navigate("/dashboard");
    } catch (error) {
      console.error("Error deleting roadmap:", error);
      toast.error("Failed to delete roadmap. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDuplicateRoadmap = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!id || duplicateName.trim().length < 3 || isDuplicating) return;
    setIsDuplicating(true);
    try {
      if (!duplicateRequestId.current) duplicateRequestId.current = crypto.randomUUID();
      if (duplicateSource === "DRAFT" && !duplicateCheckpoint.current) {
        const savedDraft = (await RoadmapService.getRoadmapDraft(id)).result;
        if (!savedDraft) throw new Error("The current Draft checkpoint could not be loaded.");
        duplicateCheckpoint.current = {
          checkpointId: savedDraft.checkpointId ?? null,
          checkpointSequence: savedDraft.checkpointSequence ?? 0,
        };
      }
      await RoadmapService.duplicateRoadmap(id, duplicateName.trim(), duplicateSource, duplicateRequestId.current,
        duplicateSource === "DRAFT" ? duplicateCheckpoint.current ?? undefined : undefined);
      duplicateRequestId.current = "";
      duplicateCheckpoint.current = null;
      setShowDuplicateModal(false);
      toast.success("Roadmap copy created as a separate Draft.");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsDuplicating(false);
    }
  };

  const handleExportRoadmapPdf = async () => {
    const exportElement = roadmapExportRef.current;

    if (!exportElement || !roadmap) {
      toast.error("Roadmap content is not ready to export yet.");
      return;
    }

    const toastId = toast.loading("Preparing roadmap PDF...");

    try {
      await exportRoadmapElementToPdf(exportElement, roadmap.name);
      toast.update(toastId, {
        render: "Roadmap PDF download started.",
        type: "success",
        isLoading: false,
        autoClose: 3000,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to export roadmap PDF. Please try again.";

      toast.update(toastId, {
        render: message,
        type: "error",
        isLoading: false,
        autoClose: 3000,
      });
    }
  };

  const exportPdfAction = {
    icon: <HiOutlineArrowDownTray className="w-[14px] h-[14px]" />,
    label: "Export PDF",
    onClick: () => {
      setOpenAction(false);
      void handleExportRoadmapPdf();
    },
  };

  const duplicateRoadmapAction = {
    icon: <FiCopy className="w-[14px] h-[14px]" />,
    label: "Duplicate Roadmap",
    onClick: () => {
      setOpenAction(false);
      setDuplicateName(`${roadmap?.name ?? "Roadmap"} copy`);
      setDuplicateSource("PUBLISHED");
      setShowDuplicateModal(true);
    },
  };

  // ds các action trong dropdown for owner
  const dropdownOwnerItems = [
    ...(allocationId ? [resourcesAction] : []),
    exportPdfAction,
    duplicateRoadmapAction,
    {
      icon: <HiOutlineUserGroup className="w-[14px] h-[14px]" />,
      label: "Manage Access",
      onClick: () => {
        setOpenAction(false);
        setOpenAccess(true);
      },
    },
    {
      icon: <FaRegEdit className="w-[14px] h-[14px]" />,
      label: "Edit Draft",
      to: id ? `/roadmap/edt/${id}` : undefined,
      onClick: () => setOpenAction(false),
    },
    {
      icon: <RiDeleteBin6Line className="w-[14px] h-[14px]" />,
      label: "Delete",
      onClick: () => {
        setOpenAction(false);
        setShowDeleteModal(true);
      },
    },
  ];

  // ds các action trong dropdown for user has edit role
  const dropdownEditSharingItems = [
    ...(allocationId ? [resourcesAction] : []),
    exportPdfAction,
    duplicateRoadmapAction,
    {
      icon: <FaRegEdit className="w-[14px] h-[14px]" />,
      label: "Edit Draft",
      to: id ? `/roadmap/edt/${id}` : undefined,
      onClick: () => setOpenAction(false),
    },
  ];
  // ds các action trong dropdown for user hasn't edit role
  const dropdownViewSharingItems = [
    ...(allocationId ? [resourcesAction] : []),
    exportPdfAction,
  ];
  const formatFocusTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, "0")}:${secs
        .toString()
        .padStart(2, "0")}`;
    }
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const formatCountdownTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const getPhaseDisplay = (phase: PomodoroPhase) => {
    switch (phase) {
      case "work":
        return {
          label: "Working",
          color: "bg-primary-100 text-primary-700",
          borderColor: "border-primary-200",
        };
      case "break":
        return {
          label: "Break",
          color: "bg-amber-100 text-amber-700",
          borderColor: "border-amber-200",
        };
      default:
        return {
          label: "Focus",
          color: "bg-ink-100 text-ink-700",
          borderColor: "border-ink-200",
        };
    }
  };

  const handleStartPomodoro = async (workDuration: number, breakDuration: number) => {
    setPomodoroConfig({ workDuration, breakDuration });
    startPomodoro();
    if (id) {
      try {
        const res = await RoadmapService.createFocusSession(id, {
          claimTargetMinutes: Math.round(workDuration / 60),
        });
        activeSessionIdRef.current = res.result?.id ?? null;
      } catch {
        activeSessionIdRef.current = null;
      }
    }
  };

  const handlePomodoroContinue = () => {
    continuePomodoro();
    setShowFocusSummary(false);
  };

  const handlePomodoroStop = () => {
    stopPomodoro();
    setShowFocusSummary(false);
  };

  const formatHistoryDateTime = (value: string) =>
    new Date(value).toLocaleString([], {
      dateStyle: "medium",
      timeStyle: "short",
    });

  const mapRoadmapNodeTracking = (
    roadmapNodes: RoadmapResponse["nodes"] = [],
  ): NodeTrackingResponse[] =>
    roadmapNodes.map((node) => ({
      nodeId: node.nodeId,
      trackingStatus:
        (node.trackingStatus as NodeTrackingResponse["trackingStatus"]) ??
        "PENDING",
    }));

  const handleClearHistory = () => {
    setFocusHistory([]);
    if (focusHistoryStorageKey) {
      localStorage.removeItem(focusHistoryStorageKey);
    }
  };

  const isStudent = roadmap?.permission === "VIEW";

  useEffect(() => {
    if (!roadmap || userRole == null) return;
    const params = new URLSearchParams(location.search);
    if (params.get("clone") !== "published") return;
    if (userRole === "TEACHER" && (roadmap.permission === "OWNER" || roadmap.permission === "EDIT")) {
      setDuplicateName(`${roadmap.name} copy`);
      setDuplicateSource("PUBLISHED");
      setShowDuplicateModal(true);
    }
    params.delete("clone");
    const query = params.toString();
    navigate(`${location.pathname}${query ? `?${query}` : ""}${location.hash}`, { replace: true });
  }, [location.hash, location.pathname, location.search, navigate, roadmap, userRole]);

  const totalCompletedNodes =
    nodeTracking?.filter((node) => node.trackingStatus === "DONE").length || 0;
  const totalTrackedNodes = nodeTracking?.length || 0;
  const overallProgressPercent =
    totalTrackedNodes > 0
      ? Math.round((totalCompletedNodes / totalTrackedNodes) * 100)
      : 0;
  const totalFocusHistoryTime = focusHistory.reduce(
    (sum, entry) => sum + entry.durationSeconds,
    0,
  );
  const averageFocusHistoryTime =
    focusHistory.length > 0
      ? Math.round(totalFocusHistoryTime / focusHistory.length)
      : 0;
  const latestFocusSession = focusHistory[0];

  const topicGraph = useMemo(() => {
    const candidates = nodes.filter(
      (node) =>
        isOutlineTopicNode(node) &&
        typeof node.data?.label === "string" &&
        String(node.data.label).trim().length > 0,
    );

    const compareNodesByCanvasOrder = (a: Node, b: Node) => {
      const deltaY = (a.position?.y ?? 0) - (b.position?.y ?? 0);

      if (Math.abs(deltaY) > 24) {
        return deltaY;
      }

      return (a.position?.x ?? 0) - (b.position?.x ?? 0);
    };

    const sortedCandidates = [...candidates].sort(compareNodesByCanvasOrder);
    const candidateIds = new Set(sortedCandidates.map((node) => node.id));
    const nodeMap = new Map(sortedCandidates.map((node) => [node.id, node]));
    const incomingTargets = new Set(
      edges
        .filter(
          (edge) => candidateIds.has(edge.source) && candidateIds.has(edge.target),
        )
        .map((edge) => edge.target),
    );
    const childMap = new Map<string, string[]>();

    edges.forEach((edge) => {
      if (!candidateIds.has(edge.source) || !candidateIds.has(edge.target)) {
        return;
      }

      const nextChildren = childMap.get(edge.source) ?? [];
      nextChildren.push(edge.target);
      childMap.set(edge.source, nextChildren);

    });

    childMap.forEach((childIds, sourceId) => {
      childIds.sort((leftId, rightId) => {
        const leftNode = nodeMap.get(leftId);
        const rightNode = nodeMap.get(rightId);

        if (!leftNode || !rightNode) {
          return 0;
        }

        return compareNodesByCanvasOrder(leftNode, rightNode);
      });
      childMap.set(sourceId, childIds);
    });

    const orderedRoots = sortedCandidates.filter((node) => !incomingTargets.has(node.id));
    const branchRootByNodeId = new Map<string, string>();
    const canvasOrderedNodes: Node[] = [];
    const visited = new Set<string>();

    const walkTopicTree = (nodeId: string, branchRootId: string) => {
      if (visited.has(nodeId)) {
        return;
      }

      visited.add(nodeId);
      branchRootByNodeId.set(nodeId, branchRootId);

      const node = nodeMap.get(nodeId);
      if (node) {
        canvasOrderedNodes.push(node);
      }

      (childMap.get(nodeId) ?? []).forEach((childId) =>
        walkTopicTree(childId, branchRootId),
      );
    };

    orderedRoots.forEach((node) => walkTopicTree(node.id, node.id));
    sortedCandidates.forEach((node) => walkTopicTree(node.id, node.id));

    const branchProgress = orderedRoots.map((rootNode) => {
      const branchNodes = canvasOrderedNodes.filter(
        (node) => branchRootByNodeId.get(node.id) === rootNode.id,
      );
      const completedCount = branchNodes.filter(
        (node) => node.data?.trackingStatus === "DONE",
      ).length;

      return {
        id: rootNode.id,
        label: String(rootNode.data?.label ?? "Untitled branch"),
        totalCount: branchNodes.length,
        completedCount,
        progressPercent:
          branchNodes.length > 0
            ? Math.round((completedCount / branchNodes.length) * 100)
            : 0,
      };
    });

    return {
      branchProgress,
      branchRootByNodeId,
      canvasOrderedNodes,
      childMap,
      compareNodesByCanvasOrder,
      nodeMap,
      orderedRoots,
    };
  }, [edges, nodes]);

  const outlineNodes = useMemo(() => {
    const canvasOrderIndexMap = new Map(
      topicGraph.canvasOrderedNodes.map((node, index) => [node.id, index]),
    );
    const statusWeight = (node: Node) => {
      const trackingStatus = (node.data?.trackingStatus as string | undefined) ?? "PENDING";

      if (outlineSortMode === "learning") {
        switch (trackingStatus) {
          case "IN_PROGRESS":
            return 0;
          case "PENDING":
            return 1;
          case "SKIP":
            return 2;
          case "DONE":
            return 3;
          default:
            return 4;
        }
      }

      if (outlineSortMode === "progress") {
        switch (trackingStatus) {
          case "DONE":
            return 0;
          case "IN_PROGRESS":
            return 1;
          case "PENDING":
            return 2;
          case "SKIP":
            return 3;
          default:
            return 4;
        }
      }

      return 0;
    };

    const baseNodes = [...topicGraph.canvasOrderedNodes];

    if (outlineSortMode === "canvas") {
      return baseNodes;
    }

    return baseNodes.sort((leftNode, rightNode) => {
      const weightDifference = statusWeight(leftNode) - statusWeight(rightNode);

      if (weightDifference !== 0) {
        return weightDifference;
      }

      return (
        topicGraph.compareNodesByCanvasOrder(leftNode, rightNode) ||
        (canvasOrderIndexMap.get(leftNode.id) ?? 0) -
          (canvasOrderIndexMap.get(rightNode.id) ?? 0)
      );
    });
  }, [outlineSortMode, topicGraph]);

  const outlineStepMap = useMemo(
    () =>
      Object.fromEntries(
        outlineNodes.map((node, index) => [node.id, index + 1]),
      ) as Record<string, number>,
    [outlineNodes],
  );

  const nextLearningNode = useMemo(
    () =>
      outlineNodes.find((n) => n.data?.trackingStatus === "IN_PROGRESS") ??
      outlineNodes.find(
        (n) => (n.data?.trackingStatus ?? "PENDING") === "PENDING",
      ),
    [outlineNodes],
  );

  const visibleTopicNodes = useMemo(
    () =>
      isQuickReviewMode
        ? outlineNodes.filter((node) => node.data?.trackingStatus !== "DONE")
        : outlineNodes,
    [isQuickReviewMode, outlineNodes],
  );

  const displayNodes = useMemo(() => {
    if (!isQuickReviewMode) {
      return nodes;
    }

    const visibleTopicNodeIds = new Set(visibleTopicNodes.map((node) => node.id));

    return nodes.filter((node) => {
      if (isOutlineTopicNode(node)) {
        return visibleTopicNodeIds.has(node.id);
      }

      return true;
    });
  }, [isQuickReviewMode, nodes, visibleTopicNodes]);

  const displayEdges = useMemo(() => {
    if (!isQuickReviewMode) {
      return edges;
    }

    const visibleNodeIds = new Set(displayNodes.map((node) => node.id));
    return edges.filter(
      (edge) => visibleNodeIds.has(edge.source) && visibleNodeIds.has(edge.target),
    );
  }, [displayNodes, edges, isQuickReviewMode]);

  const filteredOutlineNodes = useMemo(() => {
    const keyword = outlineSearch.trim().toLowerCase();

    if (!keyword) {
      return visibleTopicNodes;
    }

    return visibleTopicNodes.filter((node) =>
      String(node.data?.label ?? "").toLowerCase().includes(keyword),
    );
  }, [outlineSearch, visibleTopicNodes]);

  const groupedOutlineNodes = useMemo(
    () =>
      OUTLINE_GROUPS.map((group) => ({
        ...group,
        nodes: filteredOutlineNodes.filter((node) => {
          const status =
            (node.data?.trackingStatus as string | undefined) ?? "PENDING";

          return status === group.key;
        }),
      })).filter((group) => group.nodes.length > 0),
    [filteredOutlineNodes],
  );

  const { branchProgress, branchRootByNodeId } = topicGraph;
  const branchProgressCards = useMemo(
    () => {
      const cards: Array<(typeof branchProgress)[number] & { focusNodeId: string }> = [];

      branchProgress.forEach((branch) => {
        const firstVisibleNode = visibleTopicNodes.find(
          (node) => branchRootByNodeId.get(node.id) === branch.id,
        );

        if (!firstVisibleNode) {
          return;
        }

        cards.push({
          ...branch,
          focusNodeId: firstVisibleNode.id,
        });
      });

      return cards;
    },
    [branchProgress, branchRootByNodeId, visibleTopicNodes],
  );

  useEffect(() => {
    if (
      activeOutlineNodeId &&
      !visibleTopicNodes.some((node) => node.id === activeOutlineNodeId)
    ) {
      setActiveOutlineNodeId(undefined);
    }
  }, [activeOutlineNodeId, visibleTopicNodes]);

  const getOutlineStatusStyles = (
    trackingStatus?: string,
    isActive = false,
  ) => {
    switch (trackingStatus) {
      case "DONE":
        return {
          container: isActive
            ? "border-green-500 bg-white ring-2 ring-green-100 shadow-sm"
            : "border-l-4 border-l-green-500 border-ink-200 bg-green-50/60 hover:border-green-300 hover:bg-green-50",
          section: "border-green-200 bg-green-50 text-green-700",
          step: "text-green-700",
          dot: "border-green-500 bg-green-500",
          badge: "bg-green-100 text-green-700",
        };
      case "IN_PROGRESS":
        return {
          container: isActive
            ? "border-amber-500 bg-white ring-2 ring-amber-100 shadow-sm"
            : "border-l-4 border-l-amber-500 border-ink-200 bg-amber-50/70 hover:border-amber-300 hover:bg-amber-50",
          section: "border-amber-200 bg-amber-50 text-amber-700",
          step: "text-amber-700",
          dot: "border-amber-500 bg-amber-500",
          badge: "bg-amber-100 text-amber-700",
        };
      case "SKIP":
        return {
          container: isActive
            ? "border-ink-500 bg-white ring-2 ring-ink-100 shadow-sm"
            : "border-l-4 border-l-ink-500 border-ink-200 bg-ink-50 hover:border-ink-300 hover:bg-ink-50",
          section: "border-ink-200 bg-ink-50 text-ink-700",
          step: "text-ink-700",
          dot: "border-ink-500 bg-ink-500",
          badge: "bg-ink-100 text-ink-700",
        };
      default:
        return {
          container: isActive
            ? "border-primary-500 bg-white ring-2 ring-primary-100 shadow-sm"
            : "border-l-4 border-l-primary-400 border-ink-200 bg-white hover:border-primary-300 hover:bg-primary-50/40",
          section: "border-primary-200 bg-primary-50 text-primary-700",
          step: "text-primary-700",
          dot: "border-primary-400 bg-primary-400",
          badge: "bg-primary-50 text-primary-700",
        };
    }
  };

  const fetchOwnerInfo = async (roadmap: RoadmapResponse) => {
    const mockOwner = getMockCommunityOwnerById(roadmap.ownerId);
    if (mockOwner) {
      setOwnerInfo(mockOwner);
      return;
    }

    try {
      const res = await userService.getEmailsOfUser(undefined, roadmap.ownerId);
      setOwnerInfo(res.result?.data.at(0));
    } catch (err) {
      console.error(err);
    }
  };

  // Refresh node statuses from the roadmap detail response
  const refreshTracking = async () => {
    try {
      if (isCommunityPreview) return;

      const result = (await loadRoadmapForView()).result;
      if (!result) return;

      const tracking = allocationId && classId ? await loadAllocationTracking(classId, allocationId, id || "") : undefined;
      const trackingByNode = new Map((tracking || []).map(item => [item.nodeId, item.trackingStatus]));
      const mappedNodes = convertToTopics(result.nodes || []).map(node => ({
        ...node,
        data: { ...node.data, trackingStatus: trackingByNode.get(node.id) ?? node.data.trackingStatus },
      }));

      setRoadmap(result);
      setNodeTracking(tracking || mapRoadmapNodeTracking(result.nodes || []));
      setNodes(mappedNodes);
      setOutlineProgressRevision(value => value + 1);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    // get data roadmap
    setIsLoading(true);
    setLoadError(null);
    setShowContent(false);
    const roadmapPromise = loadRoadmapForView();

    roadmapPromise
      .then(async (res) => {
        if (!res?.result) return;

        const tracking = allocationId && classId ? await loadAllocationTracking(classId, allocationId, id || "") : undefined;
        const trackingByNode = new Map((tracking || []).map(item => [item.nodeId, item.trackingStatus]));
        const mappedNodes = convertToTopics(res?.result?.nodes || []).map(node => ({
          ...node,
          data: { ...node.data, trackingStatus: trackingByNode.get(node.id) ?? node.data.trackingStatus },
        }));

        setRoadmap(res?.result);
        setNodes(mappedNodes);
        setEdges(convertToEdges(res?.result?.edges || []));
        setNodeTracking(tracking || mapRoadmapNodeTracking(res?.result?.nodes || []));
        setActiveOutlineNodeId(undefined);
        setFocusRequest(null);
        dispatch(setRoadmapId(id));

        fetchOwnerInfo(res?.result);

        // Delay để hiển thị animation
        setTimeout(() => {
          setIsLoading(false);
          setTimeout(() => setShowContent(true), 100);
        }, 800);
      })
      .catch((err) => {
        console.log(err);
        // Check for 403 Forbidden error
        if (err?.response?.status === 403) {
          navigate("/forbidden");
          return;
        }
        setLoadError(
          extractApiError(err)?.code === ROADMAP_VERSION_NOT_FOUND
            ? "not-published"
            : "failed",
        );
        setIsLoading(false);
      });
  }, [allocationId, classId, dispatch, id, isCommunityPreview, loadRoadmapForView, navigate, location.search]);

  // Sync tracking status into nodes when nodeTracking changes
  useEffect(() => {
    if (nodeTracking && nodeTracking.length > 0 && nodes.length > 0) {
      setNodes((prevNodes) =>
        prevNodes.map((node) => {
          const tracking = nodeTracking.find((t) => t.nodeId === node.id);
          if (
            tracking &&
            node.data?.trackingStatus !== tracking.trackingStatus
          ) {
            return {
              ...node,
              data: {
                ...node.data,
                trackingStatus: tracking.trackingStatus,
              },
            };
          }
          return node;
        }),
      );
    }
  }, [nodeTracking, nodes.length]);

  const handleOutlineSelect = (nodeId: string) => {
    setActiveOutlineNodeId(nodeId);
    setFocusRequest({ nodeId, nonce: Date.now() });
    setIsOutlineOpen(false);
  };

  const focusLastNodeStorageKey = id ? `memap:focus-last-node:${id}` : null;

  useEffect(() => {
    if (!isFullscreen) {
      prevIsFullscreenRef.current = false;
      return;
    }
    if (!prevIsFullscreenRef.current && focusLastNodeStorageKey) {
      const savedId = localStorage.getItem(focusLastNodeStorageKey);
      if (savedId) {
        const savedNode = outlineNodes.find((n) => n.id === savedId);
        if (savedNode) {
          toast.info(
            <span>
              Resume from: <strong>{String(savedNode.data?.label)}</strong>?{" "}
              <button
                style={{ textDecoration: "underline", color: "inherit" }}
                onClick={() =>
                  setFocusRequest({ nodeId: savedId, nonce: Date.now() })
                }
              >
                Resume
              </button>
            </span>,
            { autoClose: 8000 },
          );
        }
      }
    }
    prevIsFullscreenRef.current = true;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFullscreen]);

  useEffect(() => {
    if (isFullscreen && activeOutlineNodeId && focusLastNodeStorageKey) {
      localStorage.setItem(focusLastNodeStorageKey, activeOutlineNodeId);
    }
  }, [isFullscreen, activeOutlineNodeId, focusLastNodeStorageKey]);

  useEffect(() => {
    if (!activeNodeStorageKey || !activeOutlineNodeId) {
      return;
    }

    localStorage.setItem(activeNodeStorageKey, activeOutlineNodeId);
  }, [activeNodeStorageKey, activeOutlineNodeId]);

  useEffect(() => {
    if (
      hasRestoredActiveNodeRef.current ||
      !savedActiveNodeId ||
      outlineNodes.length === 0
    ) {
      return;
    }

    const savedNode = outlineNodes.find((node) => node.id === savedActiveNodeId);

    if (!savedNode) {
      hasRestoredActiveNodeRef.current = true;
      return;
    }

    hasRestoredActiveNodeRef.current = true;
    setActiveOutlineNodeId(savedNode.id);
    setFocusRequest({ nodeId: savedNode.id, nonce: Date.now() });
  }, [outlineNodes, savedActiveNodeId]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsViewFullscreen(document.fullscreenElement === roadmapViewerShellRef.current);
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  const handleCloseZoomGuide = () => {
    setShowZoomGuide(false);
    if (typeof window !== "undefined") {
      localStorage.setItem("memap:hide-zoom-guide", "true");
    }
  };

  const handleViewportChange = (viewport: Viewport) => {
    setSavedViewport(viewport);

    if (!viewportStorageKey) {
      return;
    }

    localStorage.setItem(viewportStorageKey, JSON.stringify(viewport));
  };

  const handleToggleOutlineSection = (sectionKey: string) => {
    setCollapsedOutlineSections((prev) => ({
      ...prev,
      [sectionKey]: !prev[sectionKey],
    }));
  };

  const enterViewFullscreen = async () => {
    const target = roadmapViewerShellRef.current;

    if (!target) {
      setIsViewFullscreen(true);
      return;
    }

    if (document.fullscreenElement === target) {
      setIsViewFullscreen(true);
      return;
    }

    if (target.requestFullscreen) {
      try {
        await target.requestFullscreen();
        setIsViewFullscreen(true);
        return;
      } catch {
        setIsViewFullscreen(true);
        return;
      }
    }

    setIsViewFullscreen(true);
  };

  const exitViewFullscreen = async () => {
    if (document.fullscreenElement === roadmapViewerShellRef.current) {
      try {
        await document.exitFullscreen();
      } catch {
        setIsViewFullscreen(false);
      }
      return;
    }

    setIsViewFullscreen(false);
  };

  // Loading Screen
  if (isLoading) {
    return <LoadingScreen loadingContext="Preparing your learning path..." />;
  }

  if (loadError) {
    const notPublished = loadError === "not-published";
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
        <section className="w-full max-w-xl rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-semibold text-gray-900">
            {notPublished ? "Roadmap has not been published yet" : "Unable to load this roadmap"}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-gray-600">
            {notPublished
              ? "There is no Published version available to view. Ask the roadmap owner to publish it first."
              : "Something went wrong while loading the Published roadmap. Please try again."}
          </p>
          <button
            type="button"
            className="mt-6 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            onClick={() => navigate(-1)}
          >
            Back
          </button>
        </section>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      {!isCommunityPreview && !isFullscreen && !isViewFullscreen && <MainHeader />}
      <ToastContainer
        position="top-right"
        autoClose={2000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick={false}
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
        transition={Bounce}
      />
      {showResources && (
        <div
          className="fixed inset-0 z-[110] bg-black/50"
          onClick={() => setShowResources(false)}
        ></div>
      )}
      {showResources && roadmap && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center px-4 py-8">
          <div className="relative max-h-full w-full max-w-4xl overflow-y-auto rounded-2xl">
            <button
              type="button"
              onClick={() => setShowResources(false)}
              className="absolute right-4 top-4 z-10 rounded-full bg-white p-2 text-ink-500 shadow-md transition-colors hover:text-ink-700"
              title="Close resources"
            >
              <IoCloseSharp className="h-5 w-5" />
            </button>
            <RoadmapResourcesPanel
              nodes={roadmap.nodes || []}
              onClose={() => setShowResources(false)}
              onNavigateToNode={(nodeId) => {
                setShowResources(false);
                setFocusRequest({ nodeId, nonce: Date.now() });
                setContinueRequest({ nodeId, nonce: Date.now() });
              }}
              className="mx-auto"
            />
          </div>
        </div>
      )}
      {showLearningKit && id && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-2 sm:p-5" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setShowLearningKit(false);
        }}>
          <LearningKitPanel
            roadmapId={id}
            roadmapName={roadmap?.name}
            classId={classId}
            allocationId={allocationId}
            isTeacher={userRole === "TEACHER"}
            // In a class view `ownerId` is rebuilt from the last publisher, so it cannot prove ownership.
            canManagePublished={!(classId && allocationId) && isRoadmapOwner}
            onClose={() => setShowLearningKit(false)}
            onNavigateToNode={(nodeId) => {
              setShowLearningKit(false);
              setFocusRequest({ nodeId, nonce: Date.now() });
              setContinueRequest({ nodeId, nonce: Date.now() });
            }}
          />
        </div>
      )}

      {/* Header Section */}
      <div
        className={`bg-gray-50 relative border-b border-ink-200 shadow-xs transition-all duration-700 relative z-40 ${
          showContent ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-4"
        } ${isViewFullscreen ? "hidden" : ""}`}
      >
        <div className="max-w-4xl mx-auto px-6 pt-5 pb-4 flex flex-col gap-2 mb-6">
          <p className="text-sm text-ink-600 flex items-center gap-1">
            <img
              src={ownerInfo?.avatar || "/images/avatar.jpg"}
              alt="Author"
              className="w-6 h-6 rounded-full mr-2"
              onError={(e) => { (e.target as HTMLImageElement).src = "/images/avatar.jpg"; }}
            />
            Created by{" "}
            <span className="font-medium text-ink-600">{ownerInfo?.name}</span>
          </p>

          <h1 className="text-2xl font-bold text-ink-900 leading-tight">
            {roadmap?.name}
          </h1>

          {allocationId && classId && (
            <div className="flex flex-wrap items-center gap-2 text-xs"><span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 font-semibold text-blue-700">Roadmap for {allocationClassName || "this class"}</span><button type="button" onClick={() => navigate(`/classes/${encodeURIComponent(classId)}/roadmaps/${encodeURIComponent(allocationId)}?tab=learning-plan`)} className="font-semibold text-[var(--accent)] underline">Back to Learning Plan</button></div>
          )}

          {roadmap?.description && (
            <div>
              <p
                className={`text-ink-500 text-md leading-relaxed max-w-3xl ${
                  !isDescriptionExpanded ? "line-clamp-2" : ""
                }`}
              >
                {roadmap?.description}
              </p>
              {roadmap?.description.length > 150 && (
                <button
                  onClick={() =>
                    setIsDescriptionExpanded(!isDescriptionExpanded)
                  }
                  className="text-ink-400 hover:text-ink-600 text-xs mt-1 transition-colors"
                >
                  {isDescriptionExpanded ? "Collapse" : "Show more"}
                </button>
              )}
            </div>
          )}

          <div className="flex flex-row justify-between items-center pt-1">
            <div className="flex flex-row gap-2">
              <button
                onClick={() => navigate("/dashboard")}
                className="flex cursor-pointer items-center gap-2 px-3 py-1.5 border border-ink-200 bg-white text-ink-700 text-xs font-medium rounded-lg hover:border-ink-400 hover:bg-ink-50 hover:text-ink-900 transition-colors shadow-sm"
              >
                <IoMdArrowBack className="w-3.5 h-3.5" />
                Back
              </button>
              <button
                onClick={() => {
                  setShowComments(true);
                  comments.openComments();
                }}
                className="group cursor-pointer flex items-center gap-2 px-3 py-1.5 border border-ink-200 bg-white text-ink-700 text-xs font-medium rounded-lg hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 transition-colors shadow-sm"
              >
                <FaCommentDots className="w-3.5 h-3.5 text-sky-500 transition-colors" />
                Comments
              </button>
              <button
                onClick={() => setShowLearningKit(true)}
                className="group flex cursor-pointer items-center gap-2 px-3 py-1.5 border border-ink-200 bg-white text-ink-700 text-xs font-medium rounded-lg hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 transition-colors shadow-sm"
              >
                <HiOutlineDocumentText className="w-3.5 h-3.5 text-primary-500 transition-colors" />
                Learning Kit
              </button>
              <button
                onClick={handleOpenNotes}
                className="flex group cursor-pointer items-center gap-2 px-3 py-1.5 border border-ink-200 bg-white text-ink-700 text-xs font-medium rounded-lg hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700 transition-colors shadow-sm"
              >
                <BsPencilSquare className="w-3.5 h-3.5 text-amber-500 transition-colors" />
                Notes
              </button>
              <button
                onClick={() => navigate(`/roadmap/${id}/glossary`)}
                className="group flex cursor-pointer items-center gap-2 px-3 py-1.5 border border-ink-200 bg-white text-ink-700 text-xs font-medium rounded-lg hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 transition-colors shadow-sm"
              >
                <FaBookOpen className="w-3.5 h-3.5 text-primary-500 transition-colors" />
                Glossary
              </button>
              {isStudent && nextLearningNode && (
                <button
                  onClick={() => {
                    const req = { nodeId: nextLearningNode.id, nonce: Date.now() };
                    setFocusRequest(req);
                    setContinueRequest(req);
                  }}
                  className="flex cursor-pointer items-center gap-2 px-3 py-1.5 bg-primary-600 text-white text-xs font-semibold rounded-lg hover:bg-primary-700 transition-colors shadow-sm"
                >
                  <IoCheckmarkCircle className="w-4 h-4" />
                  Continue Learning
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <StarButton
                roadmapId={id || ""}
                size="md"
                showCount
                totalStar={roadmap?.totalStar}
                isStarred={roadmap?.starred}
              />
              <div className="relative z-50" ref={actionMenuRef}>
                <button
                  type="button"
                  aria-expanded={openAction}
                  aria-haspopup="menu"
                  onClick={() => setOpenAction((prev) => !prev)}
                  className="flex cursor-pointer items-center gap-1 px-3 py-1.5 border border-ink-200 bg-white text-ink-700 text-xs font-medium rounded-lg hover:border-ink-400 hover:bg-ink-50 hover:text-ink-900 transition-colors shadow-sm"
                >
                  <BsThreeDotsVertical className="w-3.5 h-3.5" />
                  Action
                </button>
                <ActionDropdown
                  isOpen={openAction}
                  items={roadmap?.permission === "OWNER"
                    ? dropdownOwnerItems
                    : roadmap?.permission === "EDIT"
                      ? dropdownEditSharingItems
                      : dropdownViewSharingItems}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="absolute inset-x-0 bottom-0 translate-y-1/2 flex items-center justify-center gap-3 px-6 py-3">
          <div className="flex items-center justify-between gap-4 border border-ink-200 rounded-xl px-3 py-1.5 bg-white">
            <div className="flex items-center gap-2 text-sm text-ink-500">
              <span className="bg-green-300 text-ink-700 text-xs font-semibold rounded-lg px-2.5 py-1">
                {Math.round(
                  ((nodeTracking?.filter((n) => n.trackingStatus === "DONE")
                    .length || 0) /
                    (nodeTracking?.length || 1)) *
                    10000,
                ) / 100}
                % DONE
              </span>
              <LuDot className="text-ink-300" />
              <span>
                <span className="font-medium text-ink-700 ">
                  {
                    nodeTracking?.filter((n) => n.trackingStatus === "DONE")
                      .length
                  }
                </span>{" "}
                Completed
              </span>
              <LuDot className="text-ink-300 hidden sm:block" />
              <span className="hidden sm:block">
                <span className="font-medium text-ink-700">
                  {
                    nodeTracking?.filter(
                      (n) => n.trackingStatus === "IN_PROGRESS",
                    ).length
                  }
                </span>{" "}
                In progress
              </span>
              <LuDot className="text-ink-300 hidden md:block" />
              <span className="hidden md:block">
                <span className="font-medium text-ink-700">
                  {
                    nodeTracking?.filter((n) => n.trackingStatus === "SKIP")
                      .length
                  }
                </span>{" "}
                Skip
              </span>
              <LuDot className="text-ink-300 hidden lg:block" />
              <span className="hidden lg:block">
                <span className="font-medium text-ink-700">
                  {nodeTracking?.length}
                </span>{" "}
                Total
              </span>
            </div>
          </div>
        </div>
      </div>

      {roadmap && !isViewFullscreen && (
        <div className="mx-auto max-w-7xl px-6 pb-6">
          <div
            className={`transition-all duration-500 delay-500 ${
              showContent
                ? "opacity-100 translate-y-0"
                : "opacity-0 translate-y-4"
            }`}
          >
            {isStudent && <div className="mt-8 grid gap-4 lg:grid-cols-[1.4fr_0.8fr]">
              <div className="rounded-2xl border border-ink-200 bg-white p-4 shadow-sm">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-500">
                      Focus Session History
                    </p>
                    <h3 className="mt-1 text-lg font-semibold text-ink-900">
                      Your focus sessions on this roadmap
                    </h3>
                    <p className="text-sm text-ink-500">
                      Every finished focus session is saved here so learners can
                    review recent focus time saved on this device.
                    </p>
                  </div>
                  <button
                    onClick={() => setShowHistory(true)}
                    className="rounded-xl border border-ink-300 px-3 py-2 text-sm font-medium text-ink-700 transition-colors hover:border-ink-900 hover:text-ink-900"
                  >
                    View full history
                  </button>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-ink-200 bg-ink-50 p-3">
                    <p className="text-xs text-ink-500">Sessions saved</p>
                    <p className="mt-1 text-xl font-semibold text-ink-900">
                      {focusHistory.length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-ink-200 bg-ink-50 p-3">
                    <p className="text-xs text-ink-500">Total focus time</p>
                    <p className="mt-1 text-xl font-semibold text-ink-900">
                      {formatFocusTime(totalFocusHistoryTime)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-ink-200 bg-ink-50 p-3">
                    <p className="text-xs text-ink-500">Average session</p>
                    <p className="mt-1 text-xl font-semibold text-ink-900">
                      {formatFocusTime(averageFocusHistoryTime)}
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  {focusHistory.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-ink-200 bg-ink-50 px-4 py-6 text-sm text-ink-500">
                      No focus sessions saved yet. Start <strong>Focus Mode</strong>{" "}
                      to record the first session for this roadmap.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {(() => {
                        const groupedByDay = focusHistory.reduce(
                          (acc, entry) => {
                            const day = new Date(
                              entry.startedAt,
                            ).toLocaleDateString();
                            if (!acc[day]) acc[day] = [];
                            acc[day].push(entry);
                            return acc;
                          },
                          {} as Record<string, typeof focusHistory>,
                        );

                        const daysToDisplay = Object.entries(groupedByDay).slice(0, 3);
                        const chartMaxMinutes = Math.max(
                          1,
                          ...daysToDisplay.flatMap(([, entries]) => [
                            entries.reduce((sum, entry) => sum + entry.durationSeconds / 60, 0),
                            entries.reduce((sum, entry) => sum + (entry.isPomodoro
                              ? entry.completedWorkSessions * (entry.targetWorkDuration / 60)
                              : entry.durationSeconds / 60), 0),
                            entries.reduce((sum, entry) => sum + (entry.isPomodoro
                              ? entry.completedBreakSessions * (entry.targetBreakDuration / 60)
                              : 0), 0),
                          ]),
                        ) * 1.2;

                        return daysToDisplay.map(([day, entries]) => {

                            return (
                              <div
                                key={day}
                                className="flex items-end gap-2"
                              >
                                <div className="w-16 text-sm text-ink-600 shrink-0">
                                  {new Date(day).toLocaleDateString([], {
                                    month: "short",
                                    day: "numeric",
                                  })}
                                </div>
                                <div className="flex-1 flex items-end gap-2 h-24 border-b border-ink-200">
                                  {entries.map((entry, idx) => {
                                    const totalDuration =
                                      entry.durationSeconds / 60;
                                    const completedWork = entry.isPomodoro
                                      ? entry.completedWorkSessions *
                                        (entry.targetWorkDuration / 60)
                                      : totalDuration;
                                    const targetWork = entry.isPomodoro
                                      ? entry.completedWorkSessions *
                                        (entry.targetWorkDuration / 60)
                                      : 0;
                                    const breakTime = entry.isPomodoro
                                      ? entry.completedBreakSessions *
                                        (entry.targetBreakDuration / 60)
                                      : 0;

                                    return (
                                      <div
                                        key={idx}
                                        className="flex items-end gap-1"
                                      >
                                        {entry.isPomodoro ? (
                                          <>
                                            <div className="flex flex-col items-center">
                                              <div
                                                className="w-6 bg-green-500 rounded-t-md"
                                                style={{
                                                  height:
                                                    totalDuration > 0
                                                      ? `${(totalDuration / chartMaxMinutes) * 84}px`
                                                      : "2px",
                                                }}
                                              />
                                              {totalDuration > 0 && (
                                                <span className="text-[10px] font-medium text-green-700">
                                                  {formatFocusChartMinutes(totalDuration)}
                                                </span>
                                              )}
                                            </div>
                                            <div className="flex flex-col items-center">
                                              <div
                                                className="w-6 bg-primary-600 rounded-t-md"
                                                style={{
                                                  height:
                                                    completedWork > 0
                                                      ? `${(completedWork / chartMaxMinutes) * 84}px`
                                                      : "2px",
                                                }}
                                              />
                                              {completedWork > 0 && (
                                                <span className="text-[10px] font-medium text-primary-700">
                                                  {formatFocusChartMinutes(completedWork)}
                                                </span>
                                              )}
                                            </div>
                                            <div className="flex flex-col items-center">
                                              <div
                                                className="w-6 bg-primary-100 rounded-t-md"
                                                style={{
                                                  height:
                                                    targetWork > 0
                                                      ? `${(targetWork / chartMaxMinutes) * 84}px`
                                                      : "2px",
                                                }}
                                              />
                                              {targetWork > 0 && (
                                                <span className="text-[10px] font-medium text-primary-500">
                                                  {Math.round(targetWork)}m
                                                </span>
                                              )}
                                            </div>
                                            {breakTime > 0 && (
                                              <div className="flex flex-col items-center">
                                                <div
                                                  className="w-6 bg-amber-400 rounded-t-md"
                                                  style={{
                                                    height: `${(breakTime / chartMaxMinutes) * 84}px`,
                                                  }}
                                                />
                                                <span className="text-[10px] font-medium text-amber-600">
                                                  {formatFocusChartMinutes(breakTime)}
                                                </span>
                                              </div>
                                            )}
                                          </>
                                        ) : (
                                          <div className="flex flex-col items-center">
                                            <div
                                              className="w-6 bg-ink-400 rounded-t-md"
                                              style={{
                                                height: `${(totalDuration / chartMaxMinutes) * 84}px`,
                                              }}
                                            />
                                            <span className="text-[10px] font-medium text-ink-600">
                                              {formatFocusChartMinutes(totalDuration)}
                                            </span>
                                          </div>
                                        )}
                                        {idx < entries.length - 1 && (
                                          <div className="w-1" />
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          });
                      })()}
                      <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-ink-600 pt-3">
                        <span className="flex items-center gap-1">
                          <span className="w-3 h-3 bg-green-500 rounded-sm" />{" "}
                          Total
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="w-3 h-3 bg-primary-600 rounded-sm" />{" "}
                          Work Done
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="w-3 h-3 bg-primary-100 rounded-sm" />{" "}
                          Target
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="w-3 h-3 bg-amber-400 rounded-sm" />{" "}
                          Break
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-ink-200 bg-ink-50 p-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-500">
                  Study Overview
                </p>
                <div className="mt-3 space-y-3">
                  <div className="rounded-xl border border-ink-200 bg-white p-3">
                    <p className="text-xs text-ink-500">
                      Current progress
                    </p>
                    <p className="mt-1 text-2xl font-semibold text-ink-900">
                      {overallProgressPercent}%
                    </p>
                    <p className="text-xs text-ink-500">
                      {totalCompletedNodes}/{totalTrackedNodes} nodes completed
                    </p>
                  </div>

                  <div className="rounded-xl border border-ink-200 bg-white p-3">
                    <p className="text-xs text-ink-500">Latest focus session</p>
                    {latestFocusSession ? (
                      <>
                        <p className="mt-1 text-lg font-semibold text-ink-900">
                          {formatFocusTime(latestFocusSession.durationSeconds)}
                        </p>
                        <p className="text-xs text-ink-500">
                          {formatHistoryDateTime(latestFocusSession.endedAt)}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="mt-1 text-lg font-semibold text-ink-900">
                          No sessions yet
                        </p>
                        <p className="text-xs text-ink-500">
                          The first completed focus session will show up here.
                        </p>
                      </>
                    )}
                  </div>

                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                    <p className="text-sm font-medium text-amber-700">Tip</p>
                    <p className="mt-1 text-xs text-amber-700">
                      Keep using focus mode during study time to build a simple,
                      Focus session history is stored locally on this device for your account and this roadmap.
                    </p>
                  </div>
                </div>
              </div>
            </div>}
          </div>
        </div>
      )}

      {/* Roadmap Viewer */}
      <div
        ref={roadmapViewerShellRef}
        className={`${
          isFullscreen || isViewFullscreen ? "fixed inset-0 z-[100] bg-white" : "relative bg-white"
        } transition-all duration-300 ${
          !isFullscreen && !isViewFullscreen && showContent
            ? "opacity-100 scale-100"
            : !isFullscreen && !isViewFullscreen
              ? "opacity-0 scale-95"
              : ""
        }`}
      >
        {/* Fullscreen Header for View Fullscreen */}
        {isViewFullscreen && !isFullscreen && (
          <div className="absolute top-0 left-0 right-0 z-10 p-4 border-b border-ink-200 bg-white">
            <div className="max-w-7xl mx-auto flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-ink-900 flex items-center justify-center">
                  <svg
                    className="w-5 h-5 text-white"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"
                    />
                  </svg>
                </div>
                <div>
                  <h2 className="text-ink-800 font-semibold text-lg">
                    {roadmap?.name}
                  </h2>
                  <p className="text-ink-500 text-sm">Fullscreen View</p>
                </div>
              </div>
              <button
                onClick={exitViewFullscreen}
                className="flex items-center gap-2 px-4 py-2.5 border border-ink-900 text-ink-900 text-sm font-medium rounded-xl hover:bg-ink-900 hover:text-white transition-all duration-200"
              >
                <MdFullscreenExit className="w-5 h-5" />
                <span className="hidden sm:inline">Exit</span>
              </button>
            </div>
          </div>
        )}

        {/* Fullscreen Header for Focus Mode */}
        {isStudent && isFullscreen && (
          <div
            className={`absolute top-0 left-0 right-0 z-10 p-4 border-b transition-colors duration-300 ${
              pomodoroPhase === "work"
                ? "bg-primary-50 border-primary-200"
                : pomodoroPhase === "break"
                  ? "bg-amber-50 border-amber-200"
                  : "bg-white border-ink-100"
            }`}
          >
            <div className="max-w-7xl mx-auto flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-ink-900 flex items-center justify-center">
                  <svg
                    className="w-5 h-5 text-white"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"
                    />
                  </svg>
                </div>
                <div>
                  <h2 className="text-ink-800 font-semibold text-lg">
                    {roadmap?.name}
                  </h2>
                  <p className="text-ink-500 text-sm">
                    Focus Mode - Press ESC to exit
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {/* Phase indicator for Pomodoro */}
                {isPomodoroMode && pomodoroPhase !== "idle" && (
                  <div
                    className={`flex items-center gap-2 rounded-xl px-3 py-2 border ${getPhaseDisplay(pomodoroPhase).borderColor}`}
                  >
                    <span
                      className={`text-xs font-medium px-2 py-0.5 rounded-full ${getPhaseDisplay(pomodoroPhase).color}`}
                    >
                      {getPhaseDisplay(pomodoroPhase).label}
                    </span>
                  </div>
                )}
                {/* Focus Timer */}
                <div
                  className={`flex items-center gap-2 rounded-xl px-4 py-2 border ${
                    pomodoroPhase === "work"
                      ? "border-primary-200 bg-primary-50"
                      : pomodoroPhase === "break"
                        ? "border-amber-200 bg-amber-50"
                        : "border-ink-200"
                  }`}
                >
                  <div
                    className={`w-2 h-2 rounded-full animate-pulse ${
                      pomodoroPhase === "work"
                        ? "bg-primary-600"
                        : pomodoroPhase === "break"
                          ? "bg-amber-500"
                          : "bg-ink-900"
                    }`}
                  ></div>
                  <span
                    className={`text-ink-900 text-sm font-mono font-semibold ${
                      pomodoroPhase === "work"
                        ? "text-primary-700"
                        : pomodoroPhase === "break"
                          ? "text-amber-700"
                          : ""
                    }`}
                  >
                    {isPomodoroMode &&
                    (pomodoroPhase === "work" || pomodoroPhase === "break")
                      ? formatCountdownTime(countdownTime)
                      : formatFocusTime(focusElapsed)}
                  </span>
                  <span className="text-ink-500 text-xs hidden sm:inline">
                    {isPomodoroMode &&
                    (pomodoroPhase === "work" || pomodoroPhase === "break")
                      ? pomodoroPhase === "work"
                        ? "work"
                        : "break"
                      : "focused"}
                  </span>
                </div>
                {/* Progress indicator */}
                <div className="hidden md:flex items-center gap-2 rounded-xl px-4 py-2 border border-ink-200">
                  <div className="w-2 h-2 rounded-full bg-ink-900"></div>
                  <span className="text-ink-700 text-sm font-medium">
                    {Math.round(
                      ((nodeTracking?.filter((n) => n.trackingStatus === "DONE")
                        .length || 0) /
                        (nodeTracking?.length || 1)) *
                        100,
                    )}
                    % Complete
                  </span>
                </div>
                <button
                  onClick={() => {
                    pauseFocus();
                    setShowFocusSummary(true);
                  }}
                  className="flex items-center gap-2 px-4 py-2.5 border border-ink-900 text-ink-900 text-sm font-medium rounded-xl hover:bg-ink-900 hover:text-white transition-all duration-200"
                >
                  <MdFullscreenExit className="w-5 h-5" />
                  <span className="hidden sm:inline">Exit</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {createPortal(
        <AnimatePresence initial={false}>
        {isOutlineOpen && <>
        <motion.div key="outline-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.18 }}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/40 p-3 sm:p-6" onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsOutlineOpen(false);
          }} />
        <motion.div key="outline-dialog" ref={outlineDialogRef} role="dialog" aria-modal="true" aria-labelledby="outline-dialog-title" tabIndex={-1}
          initial={reduceMotion ? false : { opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
          transition={{ duration: reduceMotion ? 0 : 0.24, ease: [0.2, 0.8, 0.2, 1] }}
          style={{ transformOrigin: `${outlineOrigin?.x ?? 50}% ${outlineOrigin?.y ?? 50}%` }}
          className="fixed inset-0 z-[121] m-auto flex h-[min(92dvh,900px)] w-[min(96vw,1100px)] flex-col overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-2xl">
          {userRole === "STUDENT" && id ? (
            <>
            <div className="flex shrink-0 items-center justify-between border-b border-ink-200 px-5 py-3">
              <h2 id="outline-dialog-title" className="text-base font-semibold text-ink-900">Learning Plan</h2>
              <button ref={outlineCloseButtonRef} type="button" onClick={() => setIsOutlineOpen(false)} aria-label="Close Learning Plan" className="rounded-lg p-2 text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
                <IoCloseSharp className="h-5 w-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              <StudentLearningPlan
                roadmapId={roadmap?.id ?? id}
                classId={classId}
                allocationId={allocationId}
                refreshKey={outlineProgressRevision}
                onProgressChange={() => { void refreshTracking(); }}
                onOpenNode={(nodeId, section) => {
                  setIsOutlineOpen(false);
                  const nonce = Date.now();
                  setFocusRequest({ nodeId, nonce });
                  setContinueRequest({ nodeId, nonce, section });
                }}
                onOpenActivity={async item => {
                  const params = new URLSearchParams();
                  if (allocationId) params.set("allocationId", allocationId);
                  params.set("logicalActivityId", item.logicalActivityId);
                  if (item.assetType === "QUIZ") navigate(`/quizzes/${encodeURIComponent(item.assetId)}/attempt?${params.toString()}`);
                  else if (item.assetType === "ASSIGNMENT") navigate(`/roadmap/${encodeURIComponent(roadmap?.id ?? id)}/assignments/${encodeURIComponent(item.assetId)}/submit?${params.toString()}`, { state: { returnTo: `${location.pathname}${location.search}` } });
                  else {
                    try {
                      const result = allocationId
                        ? await FlashcardService.startSession(item.assetId, allocationId, item.logicalActivityId)
                        : await FlashcardService.startPublishedSession(roadmap?.id ?? id, item.assetId);
                      if (result.result) navigate(`/flashcards/study/${encodeURIComponent(result.result.id)}`);
                      else toast.error("This flashcard set is unavailable.");
                    } catch { toast.error("This flashcard set is unavailable."); }
                  }
                }}
              />
            </div>
            </>
          ) : <>
          {/* Panel header */}
          <div className="shrink-0 px-5 pt-5 pb-4 bg-gray-50 border-b border-ink-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.3em] text-ink-400">
                  Navigator
                </p>
                <h3 id="outline-dialog-title" className="mt-0.5 text-sm font-semibold text-ink-900">
                  Roadmap Outline
                </h3>
              </div>
              <button
                ref={outlineCloseButtonRef}
                type="button"
                onClick={() => setIsOutlineOpen(false)}
                aria-label="Close Roadmap Outline"
                className="rounded-lg p-1.5 text-ink-400 transition-colors hover:bg-ink-100 hover:text-ink-700"
              >
                <IoCloseSharp className="h-5 w-5" />
              </button>
            </div>

            {/* Status counts */}
            <div className="mt-4 grid grid-cols-2 gap-2">
              {OUTLINE_GROUPS.map((group) => {
                const count = visibleTopicNodes.filter((node) => {
                  const status = (node.data?.trackingStatus as string | undefined) ?? "PENDING";
                  return status === group.key;
                }).length;
                const colorMap: Record<string, { bg: string; text: string; border: string }> = {
                  IN_PROGRESS: { bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200" },
                  PENDING: { bg: "bg-primary-50", text: "text-primary-700", border: "border-primary-200" },
                  DONE: { bg: "bg-green-50", text: "text-green-700", border: "border-green-200" },
                  SKIP: { bg: "bg-ink-50", text: "text-ink-500", border: "border-ink-200" },
                };
                const clr = colorMap[group.key] ?? colorMap.SKIP;
                return (
                  <div key={group.key} className={`min-w-0 rounded-lg border px-3 py-3 text-center ${clr.bg} ${clr.border}`}>
                    <p className={`text-base font-bold leading-none ${clr.text}`}>{count}</p>
                    <p className={`mt-1 break-words text-xs font-semibold uppercase tracking-wide opacity-75 ${clr.text}`}>
                      {group.label}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Sort mode tabs */}
            <div className="mt-3 flex rounded-lg bg-ink-100 p-0.5">
              {OUTLINE_SORT_MODES.map((mode) => (
                <button
                  key={mode.key}
                  type="button"
                  onClick={() => setOutlineSortMode(mode.key)}
                  className={`flex-1 rounded-md py-1.5 text-sm font-medium transition-all duration-150 ${
                    outlineSortMode === mode.key
                      ? "bg-white text-ink-900 shadow-sm"
                      : "text-ink-500 hover:text-ink-700"
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            {/* Quick review toggle */}
            <button
              type="button"
              onClick={() => setIsQuickReviewMode((prev) => !prev)}
              className={`mt-2.5 flex w-full items-center justify-between rounded-lg border px-3 py-2 transition-all ${
                isQuickReviewMode
                  ? "border-primary-300 bg-primary-50"
                  : "border-ink-200 bg-white hover:border-ink-300"
              }`}
            >
              <span className={`text-sm font-semibold uppercase tracking-wider ${
                isQuickReviewMode ? "text-primary-700" : "text-ink-500"
              }`}>
                Quick Review
              </span>
              <div className={`relative h-4 w-8 rounded-full transition-colors ${
                isQuickReviewMode ? "bg-primary-500" : "bg-ink-200"
              }`}>
                <div
                  className="absolute top-0 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200"
                  style={{ transform: isQuickReviewMode ? "translateX(16px)" : "translateX(0px)" }}
                />
              </div>
            </button>

            {/* Search */}
            <div className="mt-3 relative">
              <FiSearch className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400" />
              <input
                type="text"
                value={outlineSearch}
                onChange={(event) => setOutlineSearch(event.target.value)}
                placeholder="Search topics…"
                className="w-full rounded-lg border border-ink-200 bg-white py-2 pl-8 pr-3 text-sm text-ink-700 outline-none transition-colors placeholder:text-ink-400 focus:border-ink-400"
              />
            </div>
          </div>

          {/* Branch progress */}
          {branchProgressCards.length > 0 && (
            <div className="shrink-0 px-5 py-3 border-b border-ink-100">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-[0.25em] text-ink-400">
                  Branches
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const rootNodeId = visibleTopicNodes[0]?.id;
                    if (rootNodeId) {
                      handleOutlineSelect(rootNodeId);
                    }
                  }}
                  className="text-xs font-medium text-primary-600 transition-colors hover:text-primary-800"
                >
                  Jump to root
                </button>
              </div>
              <div className="space-y-1">
                {branchProgressCards.map((branch) => (
                  <button
                    key={branch.id}
                    type="button"
                    onClick={() => handleOutlineSelect(branch.focusNodeId)}
                    className="group w-full rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-ink-50"
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <p className="truncate text-[12px] font-medium text-ink-700">
                        {branch.label}
                      </p>
                      <span className="shrink-0 text-xs text-ink-400">
                        {branch.completedCount}/{branch.totalCount}
                      </span>
                    </div>
                    <div className="h-[3px] rounded-full bg-ink-100">
                      <div
                        className="h-full rounded-full bg-green-500 transition-all duration-500"
                        style={{ width: `${branch.progressPercent}%` }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Node list */}
          <div className="flex-1 overflow-y-auto px-4 py-3">
            {groupedOutlineNodes.length === 0 ? (
              <div className="mt-8 rounded-xl border border-dashed border-ink-200 bg-ink-50 px-4 py-8 text-center">
                <p className="text-sm text-ink-400">
                  No topics match your search.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {groupedOutlineNodes.map((group) => {
                  const isCollapsed = collapsedOutlineSections[group.key] ?? false;
                  const sectionColorMap: Record<string, { dot: string; label: string; pillBg: string; pillText: string }> = {
                    IN_PROGRESS: { dot: "bg-amber-500", label: "text-amber-700", pillBg: "bg-amber-100", pillText: "text-amber-700" },
                    PENDING: { dot: "bg-primary-400", label: "text-primary-700", pillBg: "bg-primary-50", pillText: "text-primary-700" },
                    DONE: { dot: "bg-green-500", label: "text-green-700", pillBg: "bg-green-100", pillText: "text-green-700" },
                    SKIP: { dot: "bg-ink-300", label: "text-ink-500", pillBg: "bg-ink-100", pillText: "text-ink-500" },
                  };
                  const sc = sectionColorMap[group.key] ?? sectionColorMap.SKIP;

                  return (
                    <section key={group.key}>
                      <button
                        type="button"
                        aria-expanded={!isCollapsed}
                        aria-controls={`outline-group-${group.key}`}
                        onClick={() => handleToggleOutlineSection(group.key)}
                        className="mb-2 flex w-full items-center gap-2"
                      >
                        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${sc.dot}`} />
                        <span className={`text-xs font-bold uppercase tracking-[0.22em] ${sc.label}`}>
                          {group.label}
                        </span>
                        <span className={`rounded-full px-1.5 py-0.5 text-xs font-bold ${sc.pillBg} ${sc.pillText}`}>
                          {group.nodes.length}
                        </span>
                        <span className="ml-auto text-xs text-ink-400">
                          {isCollapsed ? "▶" : "▼"}
                        </span>
                      </button>

                      <AnimatePresence initial={false}>
                      {!isCollapsed && (
                        <motion.div id={`outline-group-${group.key}`} key={`outline-group-${group.key}`}
                          initial={reduceMotion ? false : { height: 0, opacity: 0, y: -6 }}
                          animate={{ height: "auto", opacity: 1, y: 0 }}
                          exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0, y: -6 }}
                          transition={{ duration: reduceMotion ? 0 : 0.2, ease: "easeInOut" }}
                          className="ml-2.5 space-y-1 overflow-hidden border-l border-ink-200 pl-3">
                          {group.nodes.map((node) => {
                            const isActive = node.id === activeOutlineNodeId;
                            const trackingStatus = node.data?.trackingStatus as string | undefined;
                            const isDone = trackingStatus === "DONE";
                            const styles = getOutlineStatusStyles(trackingStatus, isActive);

                            return (
                              <div
                                key={node.id}
                                className={`relative flex min-w-0 items-stretch rounded-r-lg transition-all ${styles.container}`}
                              >
                                <span
                                  className={`absolute -left-[6px] top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full ${styles.dot}`}
                                  style={{ boxShadow: "0 0 0 2px white" }}
                                />
                                <button
                                  type="button"
                                  onClick={() => handleOutlineSelect(node.id)}
                                  className="min-w-0 flex-1 px-3 py-3 text-left"
                                >
                                  <p className={`text-xs font-bold uppercase tracking-[0.18em] ${styles.step}`}>
                                    Step {outlineStepMap[node.id] ?? 0}
                                  </p>
                                  <p className={`mt-0.5 break-words text-base font-medium leading-snug text-ink-800 ${isDone ? "line-through text-ink-400" : ""}`}>
                                    {String(node.data?.label ?? "Untitled node")}
                                  </p>
                                  <p className="mt-0.5 truncate text-xs text-ink-400">
                                    {String(
                                      topicGraph.nodeMap.get(
                                        topicGraph.branchRootByNodeId.get(node.id) ?? node.id,
                                      )?.data?.label ?? "Unknown",
                                    )}
                                  </p>
                                </button>
                                <span
                                  role="img"
                                  aria-label={isDone ? "Completed" : "Not completed"}
                                  title="Completion is calculated from learning requirements."
                                  className={`flex w-9 shrink-0 items-center justify-center ${
                                    isDone ? "text-green-500" : "text-ink-300"
                                  }`}
                                >
                                  <IoCheckmarkCircle className="h-5 w-5" />
                                </span>
                              </div>
                            );
                          })}
                        </motion.div>
                      )}
                      </AnimatePresence>
                    </section>
                  );
                })}
              </div>
            )}
          </div>
          </>}
        </motion.div>
        </>}
        </AnimatePresence>,
        document.body,
        )}

        {/* Roadmap Content */}
        <div
          className={`${
            isFullscreen || isViewFullscreen
              ? "flex h-full min-h-0 flex-col pt-20"
              : "min-h-screen"
          }`}
        >
          <div
            className={`mx-auto max-w-7xl px-4 pb-4 ${
              isFullscreen || isViewFullscreen
                ? "flex h-full min-h-0 w-full flex-col"
                : ""
            }`}
          >
            <div className={`mb-4 ${isViewFullscreen ? "hidden" : ""}`}>
              <div className="rounded-2xl border border-ink-200 bg-white/95 p-3 shadow-sm backdrop-blur">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={(event) => {
                        const rect = event.currentTarget.getBoundingClientRect();
                        setOutlineOrigin({
                          x: Math.round(((rect.left + rect.width / 2) / window.innerWidth) * 100),
                          y: Math.round(((rect.top + rect.height / 2) / window.innerHeight) * 100),
                        });
                        setIsOutlineOpen(true);
                      }}
                      className="flex items-center gap-2 rounded-xl border border-ink-300 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition-all duration-200 hover:border-ink-900 hover:text-ink-900"
                    >
                      <HiOutlineDocumentText className="h-4 w-4" />
                      <span>Outline</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowZoomGuide((prev) => !prev)}
                      className="flex items-center gap-2 rounded-xl border border-ink-300 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition-all duration-200 hover:border-ink-900 hover:text-ink-900"
                    >
                      <span>❓</span>
                      <span>Help</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setInteractionMode((prev) =>
                          prev === "scroll" ? "pan" : "scroll",
                        )
                      }
                      title={
                        interactionMode === "scroll"
                          ? "Switch to Pan mode — drag and zoom the canvas"
                          : "Switch to Scroll mode — scroll the page through the roadmap"
                      }
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition-all duration-200 ${
                        interactionMode === "pan"
                          ? "border-primary-500 bg-primary-50 text-primary-700 hover:border-primary-600"
                          : "border-ink-300 bg-white text-ink-700 hover:border-ink-900 hover:text-ink-900"
                      }`}
                    >
                      {interactionMode === "scroll" ? (
                        <FiMousePointer className="h-4 w-4" />
                      ) : (
                        <FiMove className="h-4 w-4" />
                      )}
                      <span>
                        {interactionMode === "scroll" ? "Scroll mode" : "Pan mode"}
                      </span>
                    </button>
                    {nextLearningNode && (
                      <button
                        type="button"
                        onClick={() => handleOutlineSelect(nextLearningNode.id)}
                        className="flex items-center gap-2 rounded-xl border border-primary-300 bg-primary-50 px-3 py-2 text-sm font-medium text-primary-700 transition-all duration-200 hover:border-primary-500 hover:text-primary-900"
                      >
                        <span>Next topic</span>
                      </button>
                    )}
                    {!isFullscreen && (
                      <>
                        <button
                          type="button"
                          onClick={enterViewFullscreen}
                          className="group flex items-center gap-2 rounded-xl border border-ink-400 px-3 py-2 text-sm font-medium text-ink-900 transition-all duration-200 hover:bg-ink-900 hover:text-white"
                        >
                          <MdFullscreen className="h-5 w-5 transition-transform group-hover:scale-110" />
                          <span className="hidden sm:inline">Fullscreen</span>
                        </button>
                        {isStudent && (
                          <button
                            type="button"
                            onClick={() => setShowPomodoroConfig(true)}
                            className="group flex items-center gap-2 rounded-xl border border-primary-400 bg-primary-50 px-3 py-2 text-sm font-medium text-primary-700 transition-all duration-200 hover:bg-primary-600 hover:text-white hover:border-primary-600"
                          >
                            <LuTimer className="h-4 w-4" />
                            <span className="hidden sm:inline">Focus mode</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>

                </div>

                {showZoomGuide && (
                  <div className="mt-3 flex flex-col gap-2 rounded-xl border border-primary-200 bg-primary-50/80 px-3 py-3 text-sm text-primary-900 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-semibold">Quick hint</span>
                      <span>
                        <strong>Scroll mode:</strong> scroll the page through the
                        roadmap
                      </span>
                      <span className="hidden text-primary-300 sm:inline">•</span>
                      <span>
                        <strong>Pan mode:</strong> drag the canvas, scroll to zoom
                      </span>
                      <span className="hidden text-primary-300 sm:inline">•</span>
                      <span>Switch with the mode button above</span>
                    </div>

                    <button
                      type="button"
                      onClick={handleCloseZoomGuide}
                      className="self-start rounded-lg border border-primary-200 bg-white px-3 py-1.5 text-xs font-medium text-primary-700 transition-colors hover:border-primary-400 hover:text-primary-900 sm:self-auto"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div
              ref={roadmapExportRef}
              className={`overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-sm ${
                isFullscreen || isViewFullscreen ? "min-h-0 flex-1" : ""
              }`}
            >
              <RoadmapViewer
                nodes={displayNodes}
                edges={displayEdges}
                focusRequest={focusRequest}
                autoOpenRequest={continueRequest}
                outlineNodes={visibleTopicNodes}
                onActiveNodeChange={setActiveOutlineNodeId}
                onTrackingChange={refreshTracking}
                contentReadOnly={Boolean(allocationId)}
                learningMode={!isCommunityPreview}
                allowWheelPan={
                  isFullscreen || isViewFullscreen || interactionMode === "pan"
                }
                pageScroll={
                  interactionMode === "scroll" &&
                  !isFullscreen &&
                  !isViewFullscreen
                }
                initialViewport={savedViewport}
                onViewportChange={handleViewportChange}
                heightClassName={
                  isFullscreen || isViewFullscreen
                    ? "h-full"
                    : "h-[calc(100vh-14rem)]"
                }
              />
            </div>
          </div>
        </div>
      </div>

      {/* Focus Session History Modal */}
      {isStudent && showHistory && (
        <div className="fixed inset-0 z-[205] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-ink-100 px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-ink-900">
                  Focus Session History
                </h2>
                <p className="text-sm text-ink-500">
                  Review recent focus sessions saved on this device for this roadmap.
                </p>
              </div>
              <button
                onClick={() => setShowHistory(false)}
                className="rounded-lg p-2 text-ink-400 transition-colors hover:bg-ink-100 hover:text-ink-700"
              >
                <IoCloseSharp className="w-5 h-5" />
              </button>
            </div>

            <div className="max-h-[65vh] overflow-y-auto px-6 py-4">
              {focusHistory.length === 0 ? (
                <div className="rounded-xl border border-dashed border-ink-200 bg-ink-50 px-4 py-8 text-center text-sm text-ink-500">
                  No focus sessions saved yet. Finish a focus session to save it
                  here.
                </div>
              ) : (
                <div className="space-y-3">
                  {focusHistory.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-xl border border-ink-200 p-4"
                    >
                      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <div>
                          <p className="text-sm font-semibold text-ink-900">
                            {formatHistoryDateTime(entry.startedAt)}
                          </p>
                          <p className="text-xs text-ink-500">
                            {entry.isPomodoro
                              ? `${entry.completedWorkSessions} work + ${entry.completedBreakSessions} break cycles`
                              : `Ended ${formatHistoryDateTime(entry.endedAt)} · ${
                                  entry.exitReason === "escape"
                                    ? "Exited with ESC"
                                    : "Closed from summary"
                                }`}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2 text-xs">
                          {entry.isPomodoro ? (
                            <>
                              <span className="rounded-full bg-primary-50 px-2.5 py-1 font-medium text-primary-700">
                                {Math.floor(entry.targetWorkDuration / 60)}m
                                work
                              </span>
                              <span className="rounded-full bg-amber-50 px-2.5 py-1 font-medium text-amber-700">
                                {Math.floor(entry.targetBreakDuration / 60)}m
                                break
                              </span>
                              <span className="rounded-full bg-green-50 px-2.5 py-1 font-medium text-green-700">
                                {entry.completedWorkSessions} cycles
                              </span>
                            </>
                          ) : (
                            <>
                              <span className="rounded-full bg-ink-100 px-2.5 py-1 font-medium text-ink-700">
                                {formatFocusTime(entry.durationSeconds)}
                              </span>
                              <span className="rounded-full bg-green-50 px-2.5 py-1 font-medium text-green-700">
                                {entry.progressPercent}% progress
                              </span>
                              <span className="rounded-full bg-primary-50 px-2.5 py-1 font-medium text-primary-600">
                                {entry.completedNodes}/{entry.totalNodes} done
                              </span>
                            </>
                          )}
                          <span className="rounded-full bg-ink-100 px-2.5 py-1 font-medium text-ink-700">
                            {formatFocusTime(entry.durationSeconds)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-3 border-t border-ink-100 bg-ink-50 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-ink-500">
                      Stored on this device for this account and roadmap (up to 12 sessions).
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleClearHistory}
                  disabled={focusHistory.length === 0}
                  className="rounded-xl border border-ink-300 px-4 py-2 text-sm text-ink-600 transition-colors hover:border-ink-900 hover:text-ink-900 disabled:cursor-default disabled:opacity-40"
                >
                  Clear history
                </button>
                <button
                  onClick={() => setShowHistory(false)}
                  className="rounded-xl border border-ink-900 px-4 py-2 text-sm font-medium text-ink-900 transition-colors hover:bg-ink-900 hover:text-white"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Focus Summary Modal - Used for both pause and Pomodoro completion */}
      {isStudent && (showFocusSummary || showPomodoroPrompt) && (
        <div className="fixed inset-0 bg-black/40 z-[200] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-lg w-full max-w-md overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 border-b border-ink-100 flex items-center gap-3">
              {showPomodoroPrompt ? (
                <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                  <svg
                    className="w-5 h-5 text-green-600"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                </div>
              ) : (
                <svg
                  className="w-5 h-5 text-primary-500 flex-shrink-0"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              )}
              <div>
                <h2 className="font-semibold text-ink-900 text-base">
                  {showPomodoroPrompt
                    ? "Work Session Complete!"
                    : "Pause Focus Session"}
                </h2>
                <p className="text-ink-400 text-xs">
                  {showPomodoroPrompt
                    ? "Great job! Would you like to take a break or end the session?"
                    : "Would you like to continue or end the session?"}
                </p>
              </div>
            </div>

            {/* Content */}
            <div className="px-6 py-6">
              <div className="text-center mb-6">
                <p className="text-ink-500 text-sm">
                  {showPomodoroPrompt
                    ? "Work time completed"
                    : "Focus time elapsed"}
                </p>
                <p className="text-4xl font-bold text-ink-900">
                  {showPomodoroPrompt
                    ? formatCountdownTime(0)
                    : formatFocusTime(finalFocusTime || 0)}
                </p>
                {showPomodoroPrompt ? (
                  <p className="mt-2 text-xs text-ink-400">
                    You completed {completedWorkSessions} work session
                    {completedWorkSessions !== 1 ? "s" : ""} so far.
                  </p>
                ) : (
                  <p className="mt-2 text-xs text-ink-400">
                    {isPomodoroMode && completedWorkSessions > 0
                      ? "Your progress will be saved when you leave."
                      : "This session will be saved to Focus Session History when you leave focus mode."}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 mb-6">
                <div className="rounded-xl p-3 text-center border border-ink-200">
                  <p className="text-2xl font-bold text-ink-900">
                    {completedWorkSessions}
                  </p>
                  <p className="text-xs text-ink-500">Work Sessions</p>
                </div>
                <div className="rounded-xl p-3 text-center border border-ink-200">
                  <p className="text-2xl font-bold text-ink-900">
                    {completedBreakSessions}
                  </p>
                  <p className="text-xs text-ink-500">Break Sessions</p>
                </div>
              </div>

              {focusElapsed >= 1500 && !showPomodoroPrompt && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-4 text-center">
                  <span className="text-lg">🎉</span>
                  <p className="text-amber-700 text-sm font-medium">
                    Excellent! You have been focused for over 25 minutes!
                  </p>
                </div>
              )}

              {showPomodoroPrompt && (
                <div className="bg-green-50 border border-green-200 rounded-xl p-3 mb-4 text-center">
                  <span className="text-lg">💪</span>
                  <p className="text-green-700 text-sm font-medium">
                    Great work! Time for a break to recharge.
                  </p>
                </div>
              )}
            </div>

            {/* Footer - Two buttons */}
            <div className="px-6 pb-6 flex flex-col gap-3">
              {showPomodoroPrompt ? (
                <>
                  <button
                    onClick={handlePomodoroContinue}
                    className="w-full py-3 border border-green-600 text-green-600 font-medium rounded-xl hover:bg-green-600 hover:text-white transition-all duration-200"
                  >
                    Take Break
                  </button>
                  <button
                    onClick={handlePomodoroStop}
                    className="w-full py-3 border border-ink-300 text-ink-600 font-medium rounded-xl hover:border-ink-900 hover:text-ink-900 transition-all duration-200"
                  >
                    End Session
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => {
                      setShowFocusSummary(false);
                      resumeFocus();
                    }}
                    className="w-full py-3 border border-ink-900 text-ink-900 font-medium rounded-xl hover:bg-ink-900 hover:text-white transition-all duration-200"
                  >
                    Continue Focusing
                  </button>
                  <button
                    onClick={() => {
                      setShowFocusSummary(false);
                      stopFocus();
                    }}
                    className="w-full py-3 border border-ink-300 text-ink-600 font-medium rounded-xl hover:border-ink-900 hover:text-ink-900 transition-all duration-200"
                  >
                    Leave
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {showDuplicateModal && (
        <div
          className="fixed inset-0 z-[190] flex items-center justify-center bg-ink-950/55 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isDuplicating) setShowDuplicateModal(false);
          }}
        >
          <form
            onSubmit={handleDuplicateRoadmap}
            className="w-full max-w-xl rounded-3xl border border-ink-200 bg-white p-6 shadow-2xl sm:p-8"
            role="dialog"
            aria-modal="true"
            aria-labelledby="view-duplicate-roadmap-title"
          >
            <div className="flex items-start gap-4">
              <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-50 text-primary-700 ring-1 ring-primary-100"> <FiCopy size={21} /> </span>
              <div>
                <h2 id="view-duplicate-roadmap-title" className="text-2xl font-bold tracking-tight text-ink-900">Duplicate roadmap</h2>
                <p className="mt-1 text-sm leading-6 text-ink-600">Create an independent copy. Its Draft starts from the content you choose, while Published starts empty.</p>
              </div>
            </div>
            <label htmlFor="view-duplicate-roadmap-name" className="mt-5 block text-sm font-semibold text-ink-800">New roadmap name</label>
            <input
              id="view-duplicate-roadmap-name"
              autoFocus
              required
              minLength={3}
              maxLength={100}
              value={duplicateName}
              onChange={(event) => { setDuplicateName(event.target.value); duplicateRequestId.current = ""; duplicateCheckpoint.current = null; }}
              placeholder="e.g. Biology — revised course"
              className="mt-2 w-full rounded-xl border border-ink-300 px-4 py-3 text-ink-900 transition-shadow placeholder:text-ink-400 hover:border-ink-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
            />
            <label htmlFor="view-duplicate-roadmap-source" className="mt-4 block text-sm font-semibold text-ink-800">Copy content from</label>
            <select
              id="view-duplicate-roadmap-source"
              value={duplicateSource}
              onChange={(event) => { setDuplicateSource(event.target.value as "DRAFT" | "PUBLISHED"); duplicateRequestId.current = ""; duplicateCheckpoint.current = null; }}
              className="mt-2 w-full rounded-xl border border-ink-300 bg-white px-4 py-3 text-ink-900 transition-colors hover:border-ink-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
            >
              <option value="PUBLISHED">Current Published</option>
              <option value="DRAFT">Saved Draft</option>
            </select>
            <div className="mt-4 rounded-2xl border border-primary-100 bg-primary-50/70 p-4 text-sm leading-6 text-ink-700">
              <p className="font-semibold text-ink-900">What carries over</p>
              <p className="mt-1">Roadmap structure and reusable learning content are copied into a new Draft. Class allocations, placements, learner progress, attempts, and submissions stay with the original.</p>
              <p className="mt-2 font-semibold text-primary-800">Publish the new roadmap when you are ready to use it.</p>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={isDuplicating}
                onClick={() => setShowDuplicateModal(false)}
                className="rounded-xl border border-ink-300 px-4 py-2.5 text-sm font-semibold text-ink-700 transition-colors hover:bg-ink-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:opacity-50"
              >Cancel</button>
              <button
                type="submit"
                disabled={isDuplicating || duplicateName.trim().length < 3}
                className="rounded-xl bg-primary-700 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-primary-800 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
              >{isDuplicating ? "Creating…" : "Create Draft copy"}</button>
            </div>
          </form>
        </div>
      )}
      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => !isDeleting && setShowDeleteModal(false)}
          />

          {/* Modal */}
          <div className="relative bg-white rounded-xl shadow-lg w-full max-w-md mx-4 overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 border-b border-ink-100 flex items-center gap-3">
              <RiDeleteBin6Line className="w-5 h-5 text-red-500 flex-shrink-0" />
              <div>
                <h2 className="font-semibold text-ink-900 text-base">
                  Delete Roadmap
                </h2>
                <p className="text-ink-400 text-xs">
                  This action cannot be undone
                </p>
              </div>
            </div>

            {/* Content */}
            <div className="p-6">
              <div className="flex items-start gap-4 p-4 bg-red-50 rounded-xl border border-red-100">
                <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
                  <IoCloseSharp className="w-5 h-5 text-red-600" />
                </div>
                <div>
                  <p className="text-ink-800 font-medium mb-1">
                    Are you sure you want to delete this roadmap?
                  </p>
                  <p className="text-ink-600 text-sm">
                    Roadmap{" "}
                    <span className="font-semibold text-ink-800">
                      "{roadmap?.name}"
                    </span>{" "}
                    will be permanently deleted along with all its content and
                    learning progress.
                  </p>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-ink-50 border-t border-ink-100 flex items-center justify-end gap-3">
              <button
                onClick={() => setShowDeleteModal(false)}
                disabled={isDeleting}
                className="px-5 py-2.5 rounded-xl text-ink-600 hover:bg-ink-200 transition-colors font-medium disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteRoadmap}
                disabled={isDeleting}
                className="px-6 py-2.5 rounded-xl bg-red-600 text-white font-semibold hover:bg-red-700 transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isDeleting ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <RiDeleteBin6Line className="w-4 h-4" />
                    <span>Delete Roadmap</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Comment Panel */}
      <RoadmapCommentPanel
        isOpen={showComments}
        onClose={() => setShowComments(false)}
        comments={comments.roadmapComments}
        isLoading={comments.isLoading}
        onAddComment={(content) => comments.addRoadmapComment(content)}
        onReply={(parentId, content) =>
          comments.addRoadmapComment(content, parentId)
        }
        onReact={(commentId, reaction) =>
          comments.toggleRoadmapReaction(commentId, reaction)
        }
      />

      {/* Centered sticky note modal */}
      {showNotes && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 sm:p-6">
          <div
            className="absolute inset-0 bg-black/25 backdrop-blur-md transition-opacity duration-300"
            onClick={() => setShowNotes(false)}
          />

          <div
            className={`relative w-full max-w-2xl transition-all duration-500 ease-out ${
              showNotes
                ? "translate-y-0 scale-100 opacity-100"
                : "translate-y-6 scale-95 opacity-0"
            }`}
          >
            <div className="pointer-events-none absolute left-10 top-3 h-3 w-16 rotate-[-8deg] rounded-full bg-white/80 shadow-sm" />
            <div className="pointer-events-none absolute right-16 top-5 h-3 w-20 rotate-[10deg] rounded-full bg-amber-100/90 shadow-sm" />

            <div className="relative flex min-h-[70vh] flex-col overflow-hidden rounded-[30px] border border-amber-200 bg-gradient-to-br from-amber-50 via-yellow-50 to-orange-50 shadow-2xl">
              <div className="flex items-center justify-between border-b border-amber-200/80 px-6 py-4">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-amber-100 p-2 text-amber-700 shadow-sm">
                    <BsPencilSquare className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-ink-900">
                      Sticky Notes
                    </h2>
                    <p className="text-xs text-ink-500">
                      Capture quick ideas while learning
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowNotes(false)}
                  className="rounded-lg p-2 text-ink-400 transition-colors hover:bg-white/70 hover:text-ink-700"
                >
                  <IoCloseSharp className="w-5 h-5" />
                </button>
              </div>

              <div className="border-b border-amber-100 px-6 py-3">
                <p className="text-[11px] uppercase tracking-[0.2em] text-ink-400">
                  Roadmap
                </p>
                <p className="mt-1 text-sm font-medium text-ink-700">
                  {roadmap?.name}
                </p>
              </div>

              <div className="flex-1 overflow-y-auto p-5">
                <div className="relative flex h-full min-h-[480px] flex-col rounded-[28px] border border-amber-200 bg-yellow-100/90 p-4 shadow-xl">
                  <div className="pointer-events-none absolute inset-x-6 top-0 h-1 rounded-b-full bg-amber-200/70" />

                  <div className="mb-3 flex items-center justify-between gap-3">
                    <span className="rounded-full bg-white/70 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-700">
                      My note
                    </span>
                    <div className="flex items-center gap-2">
                      {isSaving ? (
                        <span className="text-xs text-amber-700">
                          Saving...
                        </span>
                      ) : isNoteSaved ? (
                        <IoCheckmarkCircle className="w-5 h-5 text-green-500" />
                      ) : (
                        <span className="h-2 w-2 rounded-full bg-amber-400" />
                      )}
                    </div>
                  </div>

                  {isNoteLoading ? (
                    <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-amber-200 bg-white/40 px-4 text-sm text-amber-700">
                      <div className="mb-4 h-10 w-10 animate-spin rounded-full border-[3px] border-ink-200 border-t-ink-600" />
                      <p className="font-medium text-amber-800">
                        Loading sticky note...
                      </p>
                      <div className="mt-4 w-full space-y-2">
                        <div className="h-4 animate-pulse rounded bg-amber-100/80" />
                        <div className="h-4 animate-pulse rounded bg-amber-100/80" />
                        <div className="h-4 w-2/3 animate-pulse rounded bg-amber-100/80" />
                      </div>
                    </div>
                  ) : (
                    <textarea
                      value={noteContent}
                      onChange={(e) => {
                        setNoteContent(e.target.value);
                        setIsNoteSaved(false);
                      }}
                      placeholder="Write your ideas, reminders, or quick summaries here..."
                      className="h-full min-h-[380px] w-full flex-1 resize-none rounded-2xl border border-amber-200 bg-white/45 p-4 font-serif text-[15px] leading-8 text-ink-800 shadow-inner outline-none transition-colors placeholder:text-amber-700/60 focus:border-amber-400"
                    />
                  )}

                  <div className="mt-4 flex items-center justify-between gap-3">
                    <button
                      onClick={handleClearNote}
                      className="rounded-xl border border-amber-300 bg-white/70 px-4 py-2 text-sm font-medium text-amber-800 transition-colors hover:border-amber-500 hover:bg-white"
                    >
                      Clear
                    </button>
                    <button
                      onClick={handleSaveNote}
                      disabled={isNoteSaved || isSaving}
                      className="rounded-xl bg-amber-500 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-amber-600 disabled:cursor-default disabled:bg-amber-200"
                    >
                      {isSaving ? "Saving..." : "Save Note"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Access Management Modal */}
      {openAccess && id && (
        <>
          <div
            className="fixed inset-0 bg-black/50 z-[199]"
            onClick={() => setOpenAccess(false)}
          ></div>
          <div className="fixed z-[200] inset-0 flex items-center justify-center">
            <Access
              roadmapId={id}
              setOpen={setOpenAccess}
              currentScope={roadmap?.scope as "GROUP" | "PUBLIC" | undefined}
              onScopeUpdated={(scope) =>
                setRoadmap((prev) => (prev ? { ...prev, scope } : prev))
              }
            />
          </div>
        </>
      )}

      {/* Pomodoro Config Dialog */}
      {isStudent && (
        <PomodoroConfigDialog
          isOpen={showPomodoroConfig}
          onClose={() => setShowPomodoroConfig(false)}
          onStart={handleStartPomodoro}
        />
      )}
    </div>
  );
}

export default ViewRoadmapPage;
