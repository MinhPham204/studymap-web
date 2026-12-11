import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FaBookOpen, FaClipboardCheck, FaPlay, FaQuestionCircle } from "react-icons/fa";
import { HiOutlineDocumentText, HiOutlineMagnifyingGlass } from "react-icons/hi2";
import { IoChevronForward, IoCloseSharp } from "react-icons/io5";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { AssignmentService } from "../../../../service/assignment.service";
import { FlashcardService } from "../../../../service/flashcard.service";
import { QuizService } from "../../../../service/quiz.service";
import { RoadmapService } from "../../../../service/roadmap.service";
import { resourceStudyService, type StudyEvidence } from "../../../../service/resource-study.service";
import { classroomService, type AllocationActivity } from "../../../classes/class.service";
import type { AssignmentListItem } from "../../../../types/dto/assignment";
import type { FlashcardSet } from "../../../../types/dto/flashcard";
import type { Quiz } from "../../../../types/dto/quiz";
import type { RoadmapPublishedResponse } from "../../../../types/dto/roadmap.dto";
import { getResourceHref, isResourcePreviewable } from "../nodes/resource-link";
import { buildLearningKitInventory, type LearningKitEntry, type LearningKitFilter, type LearningKitGroup } from "./learning-kit-model";
import ResourceStudyReader from "./ResourceStudyReader";
import TrackedVideoPlayer from "./TrackedVideoPlayer";
import { READING_TRACKING_ENABLED, VIDEO_TRACKING_ENABLED } from "./temporary-reading-mode";
import VideoGateEditor from "./VideoGateEditor";
import type { Resource } from "../../../../types/Node";
import { configuredResource, loadClassResources, loadItemConfigs, type ClassResourcePlacement } from "../../class-resources";
import ResourceStudyLink from "./ResourceStudyLink";

type LearningKitPanelProps = {
  roadmapId: string;
  roadmapName?: string;
  classId?: string;
  allocationId?: string;
  isTeacher: boolean;
  /** Roadmap owner only: allows changing settings stored on the shared Published roadmap. */
  canManagePublished?: boolean;
  publishedSnapshot?: RoadmapPublishedResponse;
  inline?: boolean;
  onClose: () => void;
  onNavigateToNode: (nodeId: string) => void;
};

type ActivityDetails = {
  quizzes: Map<string, Quiz>;
  assignments: Map<string, AssignmentListItem>;
  flashcards: Map<string, FlashcardSet>;
  unavailable: Set<string>;
};

const EMPTY_DETAILS: ActivityDetails = {
  quizzes: new Map(),
  assignments: new Map(),
  flashcards: new Map(),
  unavailable: new Set(),
};

async function loadAllStudentQuizzes(roadmapId: string, allocationId?: string) {
  const first = await QuizService.getAvailableQuizzes({ page: 0, size: 100, roadmapId, allocationId });
  const result = [...(first.result?.data ?? [])];
  for (let page = 1; page < (first.result?.totalPages ?? 1); page += 1) {
    const next = await QuizService.getAvailableQuizzes({ page, size: 100, roadmapId, allocationId });
    result.push(...(next.result?.data ?? []));
  }
  return result;
}

async function loadAllStudentAssignments(roadmapId: string, allocationId?: string) {
  const first = await AssignmentService.getStudentWorkspace({ roadmapId, allocationId, page: 1, size: 100 });
  const result = [...AssignmentService.mapAssignments(first.result?.data ?? [])];
  for (let page = 2; page <= (first.result?.totalPages ?? 1); page += 1) {
    const next = await AssignmentService.getStudentWorkspace({ roadmapId, allocationId, page, size: 100 });
    result.push(...AssignmentService.mapAssignments(next.result?.data ?? []));
  }
  return result;
}

const FILTERS: Array<{ id: LearningKitFilter; label: string }> = [
  { id: "ALL", label: "All content" },
  { id: "RESOURCE", label: "Resources" },
  { id: "QUIZ", label: "Quizzes" },
  { id: "ASSIGNMENT", label: "Assignments" },
  { id: "FLASHCARD", label: "Flashcards" },
];

const titleOf = (entry: LearningKitEntry, details: ActivityDetails) => {
  if (entry.kind === "RESOURCE") return entry.resource.title || "Untitled resource";
  if (entry.kind === "QUIZ") return details.quizzes.get(entry.key)?.title;
  if (entry.kind === "ASSIGNMENT") return details.assignments.get(entry.attachment.assetId)?.title;
  return details.flashcards.get(entry.attachment.assetId)?.title;
};

const activityIcon = (kind: LearningKitEntry["kind"]) => {
  if (kind === "RESOURCE") return <HiOutlineDocumentText className="h-5 w-5" />;
  if (kind === "QUIZ") return <FaQuestionCircle className="h-4 w-4" />;
  if (kind === "ASSIGNMENT") return <FaClipboardCheck className="h-4 w-4" />;
  return <FaBookOpen className="h-4 w-4" />;
};

const activityColor = (kind: LearningKitEntry["kind"]) => {
  if (kind === "RESOURCE") return "bg-sky-50 text-sky-700";
  if (kind === "QUIZ") return "bg-violet-50 text-violet-700";
  if (kind === "ASSIGNMENT") return "bg-emerald-50 text-emerald-700";
  return "bg-primary-50 text-primary-700";
};

export default function LearningKitPanel({
  roadmapId,
  roadmapName,
  classId,
  allocationId,
  isTeacher,
  canManagePublished = false,
  publishedSnapshot,
  inline = false,
  onClose,
  onNavigateToNode,
}: LearningKitPanelProps) {
  const [classResources, setClassResources] = useState<ClassResourcePlacement[]>([]);
  const [learningItems, setLearningItems] = useState<AllocationActivity[]>([]);
  const [published, setPublished] = useState<RoadmapPublishedResponse | null>(null);
  const [details, setDetails] = useState<ActivityDetails>(EMPTY_DETAILS);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<LearningKitFilter>("ALL");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [reading, setReading] = useState<{ resource: Resource; nodeId: string } | null>(null);
  const [completedResources, setCompletedResources] = useState<Set<string>>(new Set());
  const searchRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const location = useLocation();

  const loadLearningKit = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    setPublished(null);
    setLearningItems([]);
    setDetails(EMPTY_DETAILS);
    try {
      const allocationData = classId && allocationId ? await classroomService.publishedAllocation(classId, allocationId) : null;
      if (classId && allocationId) setLearningItems(await classroomService.learningItems(classId, allocationId));
      const snapshot = publishedSnapshot ?? (allocationData
        ? allocationData.published
        : (await RoadmapService.getCurrentPublishedRoadmap(roadmapId)).result);
      if (!snapshot) throw new Error("Published roadmap was empty");
      const [rawResources, configs] = classId && allocationId ? await Promise.all([loadClassResources(classId, allocationId), loadItemConfigs(classId, allocationId)]) : [[], []];
      const allocation = allocationData?.allocation;
      const resources = rawResources.map(item => ({ ...item, resource: configuredResource(item.resource, "CLASS_RESOURCE", item.nodeId ?? null, item.id, configs, (item.nodeId ? allocation?.nodeDeadlines?.[item.nodeId] : null) ?? allocation?.deadlineAt) }));
      setClassResources(resources);
      const placements = classId && allocationId
        ? isTeacher
          ? await classroomService.placements(classId, allocationId)
          : await classroomService.studentPlacements(classId, allocationId)
        : [];
      const activePlacements = placements.filter((placement) => placement.active);
      const overriddenIds = new Set(activePlacements.filter((placement) => placement.overridesSharedActivity).map((placement) => placement.logicalActivityId));
      const attachments = [
        ...(snapshot.attachments ?? []).filter((attachment) => !overriddenIds.has(attachment.logicalActivityId)),
        ...activePlacements,
      ];
      const publishedWithPlacements = { ...snapshot, attachments, nodes: snapshot.nodes?.map(node => ({ ...node, resources: [...(node.resources ?? []).map(resource => configuredResource(resource, "PUBLISHED_RESOURCE", node.nodeId, resource.resourceId ?? "", configs, allocation?.nodeDeadlines?.[node.nodeId] ?? allocation?.deadlineAt)), ...resources.filter(item => item.scope === "NODE" && item.nodeId === node.nodeId).map(item => item.resource)] })) };
      setPublished(publishedWithPlacements);
      const inventory = buildLearningKitInventory(publishedWithPlacements);
      setCompletedResources(new Set());
      if (!isTeacher) {
        const trackedResources = inventory.groups.flatMap((group) => group.nodeId
          ? group.entries.filter((entry) => entry.kind === "RESOURCE"
            && ["PDF", "VIDEO"].includes(entry.resource.kind?.toUpperCase() ?? "")
            && Boolean(entry.resource.fileId && entry.resource.resourceId))
            .map((entry) => ({ nodeId: group.nodeId!, resourceId: entry.kind === "RESOURCE" ? entry.resource.resourceId! : "" }))
          : []);
        const evidenceResults = await Promise.allSettled(trackedResources.map(({ nodeId, resourceId }) =>
          resourceStudyService.evidence({ roadmapId, nodeId, resourceId, allocationId })));
        setCompletedResources(new Set(evidenceResults.flatMap((result, index) =>
          result.status === "fulfilled" && result.value.result?.completedAt ? [trackedResources[index].resourceId] : [])));
      }
      const activities = inventory.groups.flatMap((group) => group.entries).filter((entry) => entry.kind !== "RESOURCE");
      const idsOf = (kind: "QUIZ" | "ASSIGNMENT" | "FLASHCARD") => [...new Set(activities
        .filter((entry) => entry.kind === kind)
        .map((entry) => entry.attachment.assetId))];
      const quizIds = idsOf("QUIZ");
      const assignmentIds = idsOf("ASSIGNMENT");
      const flashcardIds = idsOf("FLASHCARD");
      const next: ActivityDetails = {
        quizzes: new Map(),
        assignments: new Map(),
        flashcards: new Map(),
        unavailable: new Set(),
      };

      if (isTeacher) {
        const [quizzes, assignments, flashcards] = await Promise.all([
          Promise.allSettled(quizIds.map((id) => QuizService.getQuizById(id).then((result) => result.result))),
          Promise.allSettled(assignmentIds.map((id) => AssignmentService.getAssignment(id).then((result) => result.result).then((item) => item ? AssignmentService.mapAssignment(item) : null))),
          Promise.allSettled(flashcardIds.map((id) => FlashcardService.getPublishedSetForRoadmap(id, roadmapId).then((result) => result.result))),
        ]);
        quizzes.forEach((result) => result.status === "fulfilled" && result.value
          ? next.quizzes.set(`QUIZ:${result.value.id}`, result.value)
          : undefined);
        assignments.forEach((result, index) => result.status === "fulfilled" && result.value
          ? next.assignments.set(assignmentIds[index], result.value)
          : next.unavailable.add(`ASSIGNMENT:${assignmentIds[index]}`));
        flashcards.forEach((result, index) => result.status === "fulfilled" && result.value
          ? next.flashcards.set(flashcardIds[index], result.value)
          : next.unavailable.add(`FLASHCARD:${flashcardIds[index]}`));
        quizzes.forEach((result, index) => {
          if (result.status !== "fulfilled" || !result.value) next.unavailable.add(`QUIZ:${quizIds[index]}`);
        });
      } else {
        const [quizResult, assignmentResult, flashcardResult] = await Promise.allSettled([
          quizIds.length ? loadAllStudentQuizzes(roadmapId, allocationId) : Promise.resolve([] as Quiz[]),
          assignmentIds.length ? loadAllStudentAssignments(roadmapId, allocationId) : Promise.resolve([] as AssignmentListItem[]),
          flashcardIds.length ? FlashcardService.getAvailableSets() : Promise.resolve({ result: [] as FlashcardSet[] }),
        ]);
        if (quizResult.status === "fulfilled") {
          const quizEntries = activities.filter((entry) => entry.kind === "QUIZ");
          for (const entry of quizEntries) {
            const quiz = quizResult.value.find((item) => item.id === entry.attachment.assetId);
            if (!quiz) {
              next.unavailable.add(entry.key);
              continue;
            }
            if (!allocationId) {
              next.quizzes.set(entry.key, quiz);
              continue;
            }
            try {
              const [history, active] = await Promise.all([
                QuizService.getStudentAttemptsForQuiz(quiz.id, allocationId, entry.attachment.logicalActivityId),
                QuizService.getActiveQuizAttempt(quiz.id, allocationId, undefined, entry.attachment.logicalActivityId),
              ]);
              if (!Array.isArray(history.result) || !active.result) throw new Error("Quiz progress unavailable");
              const attemptsCount = history.result.length;
              const isPassed = history.result.some((attempt) => attempt.isPassed === true);
              next.quizzes.set(entry.key, {
                ...quiz,
                scopedIsPassed: isPassed,
                scopedAttemptsCount: attemptsCount,
                userStatus: quiz.userStatus ? { ...quiz.userStatus, isPassed } : undefined,
                statusTakeQuiz: active.result.mode === "CONTINUE" ? "CONTINUE"
                  : quiz.maxAttempts && attemptsCount >= quiz.maxAttempts ? "EXHAUSTED" : "START",
              });
            } catch {
              next.unavailable.add(entry.key);
            }
          }
        }
        if (assignmentResult.status === "fulfilled") {
          for (const assignment of assignmentResult.value) {
            if (assignmentIds.includes(assignment.id)) next.assignments.set(assignment.id, assignment);
          }
        }
        if (flashcardResult.status === "fulfilled") {
          for (const set of flashcardResult.value.result ?? []) {
            if (flashcardIds.includes(set.id) && (!allocationId || set.allocationId === allocationId || (!set.allocationId && set.roadmapId === roadmapId))) next.flashcards.set(set.id, set);
          }
        }
        for (const entry of activities) if (entry.kind === "QUIZ" && !next.quizzes.has(entry.key)) next.unavailable.add(entry.key);
        for (const id of assignmentIds) if (!next.assignments.has(id)) next.unavailable.add(`ASSIGNMENT:${id}`);
        for (const id of flashcardIds) if (!next.flashcards.has(id)) next.unavailable.add(`FLASHCARD:${id}`);
        if (quizResult.status === "rejected") activities.filter((entry) => entry.kind === "QUIZ").forEach((entry) => next.unavailable.add(entry.key));
        if (assignmentResult.status === "rejected") assignmentIds.forEach((id) => next.unavailable.add(`ASSIGNMENT:${id}`));
        if (flashcardResult.status === "rejected") flashcardIds.forEach((id) => next.unavailable.add(`FLASHCARD:${id}`));
      }
      setDetails(next);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [allocationId, classId, isTeacher, publishedSnapshot, roadmapId]);

  useEffect(() => { void loadLearningKit(); }, [loadLearningKit]);
  useEffect(() => {
    if (!loading && !loadError) searchRef.current?.focus();
  }, [loadError, loading]);

  const inventory = useMemo(() => published ? buildLearningKitInventory(published) : null, [published]);
  const videoCandidates = useMemo(() => (published?.nodes ?? []).flatMap((node) =>
    (node.resources ?? []).filter((resource) => resource.kind?.toUpperCase() === 'VIDEO')
      .map((resource) => ({ nodeId: node.nodeId, resource }))), [published]);
  const filteredGroups = useMemo(() => {
    if (!inventory) return [];
    const search = query.trim().toLocaleLowerCase();
    return inventory.groups.map((group) => ({
      ...group,
      entries: group.entries.filter((entry) => {
        if (filter !== "ALL" && entry.kind !== filter) return false;
        const searchable = `${titleOf(entry, details) ?? ""} ${group.label} ${entry.kind === "RESOURCE" ? `${entry.resource.kind ?? ""} ${entry.resource.purpose ?? ""}` : ""}`.toLocaleLowerCase();
        return !search || searchable.includes(search);
      }),
    })).filter((group) => group.entries.length > 0);
  }, [details, filter, inventory, query]);
  const visibleCount = filteredGroups.reduce((total, group) => total + group.entries.length, 0);

  const onDialogKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), a[href], summary'));
    if (!focusable.length) return;
    if (event.shiftKey && document.activeElement === focusable[0]) {
      event.preventDefault();
      focusable[focusable.length - 1].focus();
    } else if (!event.shiftKey && document.activeElement === focusable[focusable.length - 1]) {
      event.preventDefault();
      focusable[0].focus();
    }
  };

  const handleOpenFlashcards = async (entry: LearningKitEntry) => {
    if (entry.kind !== "FLASHCARD") return;
    setBusyKey(entry.key);
    try {
      const result = await FlashcardService.startSession(entry.attachment.assetId, allocationId, entry.attachment.logicalActivityId);
      if (result.result) navigate(`/flashcards/study/${result.result.id}`);
      else toast.error("This flashcard set is not available yet.");
    } catch {
      toast.error("This flashcard set is not available yet.");
    } finally {
      setBusyKey(null);
    }
  };

  const renderEntryAction = (entry: LearningKitEntry, group: LearningKitGroup) => {
    if (entry.kind === "RESOURCE") {
      const href = getResourceHref(entry.resource);
      if (!href) return <span className="text-xs font-medium text-amber-700">Link unavailable</span>;
      const resourceKind = entry.resource.kind?.toUpperCase();
      const manualPdf = !READING_TRACKING_ENABLED && resourceKind === "PDF" && Boolean(entry.resource.fileId);
      const trackedVideo = resourceKind === "VIDEO" && VIDEO_TRACKING_ENABLED;
      if (!READING_TRACKING_ENABLED && !manualPdf && !trackedVideo) {
        return <a href={href} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-primary-700 px-4 py-2.5 text-sm font-semibold text-white transition-[transform,background-color,box-shadow] hover:-translate-y-0.5 hover:bg-primary-800 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 motion-reduce:transform-none">Open<IoChevronForward className="h-4 w-4" /></a>;
      }
      if (!isTeacher && group.nodeId && entry.resource.resourceId) {
        return <button type="button" onClick={() => setReading({ resource: entry.resource, nodeId: group.nodeId! })} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-primary-700 px-4 py-2.5 text-sm font-semibold text-white">{entry.resource.kind?.toUpperCase() === 'VIDEO' ? 'Xem video' : 'Mở tài liệu'}<IoChevronForward className="h-4 w-4" /></button>;
      }
      const download = Boolean(entry.resource.fileId && !isResourcePreviewable(entry.resource));
      return <a href={href} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-primary-700 px-4 py-2.5 text-sm font-semibold text-white transition-[transform,background-color,box-shadow] hover:-translate-y-0.5 hover:bg-primary-800 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 motion-reduce:transform-none">{download ? "Download" : "Open"}<IoChevronForward className="h-4 w-4" /></a>;
    }
    if (isTeacher) return <span className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-semibold text-[var(--foreground-muted)]">Published</span>;
    if (details.unavailable.has(entry.key)) return <span role="status" className="text-xs font-medium text-amber-700">Details unavailable</span>;
    const quiz = entry.kind === "QUIZ" ? details.quizzes.get(entry.key) : undefined;
    const assignment = entry.kind === "ASSIGNMENT" ? details.assignments.get(entry.attachment.assetId) : undefined;
    const flashcard = entry.kind === "FLASHCARD" ? details.flashcards.get(entry.attachment.assetId) : undefined;
    if (entry.kind === "QUIZ" && quiz) {
      const exhausted = quiz.statusTakeQuiz === "EXHAUSTED";
      const passed = Boolean(quiz.scopedIsPassed ?? quiz.userStatus?.isPassed);
      const quizParams = new URLSearchParams();
      if (allocationId) quizParams.set("allocationId", allocationId);
      if (entry.attachment.logicalActivityId) quizParams.set("logicalActivityId", entry.attachment.logicalActivityId);
      const quizQuery = quizParams.size ? `?${quizParams.toString()}` : "";
      return <button type="button" disabled={exhausted} onClick={() => navigate(`/quizzes/${quiz.id}/attempt${quizQuery}`)} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white transition-[transform,background-color,box-shadow] hover:-translate-y-0.5 hover:bg-violet-800 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:cursor-not-allowed disabled:bg-ink-300 disabled:text-[var(--foreground-muted)] motion-reduce:transform-none"><FaPlay className="h-3 w-3" />{exhausted ? "No attempts left" : quiz.statusTakeQuiz === "CONTINUE" ? "Continue quiz" : passed ? "Review quiz" : "Start quiz"}</button>;
    }
    if (entry.kind === "ASSIGNMENT" && assignment) {
      return <button type="button" onClick={() => navigate(`/roadmap/${roadmapId}/assignments/${assignment.id}/submit`, { state: { returnTo: `${location.pathname}${location.search}` } })} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-[transform,background-color,box-shadow] hover:-translate-y-0.5 hover:bg-emerald-800 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 motion-reduce:transform-none"> <FaClipboardCheck className="h-4 w-4" />{assignment.submissionId ? "Open submission" : "Submit assignment"}</button>;
    }
    if (entry.kind === "FLASHCARD" && flashcard) {
      return <button type="button" disabled={!flashcard.cardCount || busyKey === entry.key} onClick={() => void handleOpenFlashcards(entry)} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white transition-[transform,background-color,box-shadow] hover:-translate-y-0.5 hover:bg-sky-800 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:cursor-not-allowed disabled:bg-ink-300 disabled:text-[var(--foreground-muted)] motion-reduce:transform-none"> <FaBookOpen className="h-4 w-4" />{busyKey === entry.key ? "Opening…" : flashcard.cardCount ? "Open flashcards" : "No cards available"}</button>;
    }
    return <span role="status" className="text-xs font-medium text-amber-700">Details unavailable</span>;
  };

  const statusOf = (entry: LearningKitEntry) => {
    if (entry.kind === "RESOURCE") {
      if (["PDF", "VIDEO"].includes(entry.resource.kind?.toUpperCase() ?? "") && entry.resource.resourceId
          && completedResources.has(entry.resource.resourceId)) return "Done";
      return entry.resource.required ? "Required" : "Reference";
    }
    if (isTeacher) return "Published";
    if (details.unavailable.has(entry.key)) return "Unavailable";
    if (entry.kind === "QUIZ") {
      const quiz = details.quizzes.get(entry.key);
      if (!quiz) return "Unavailable";
      if (quiz.scopedIsPassed ?? quiz.userStatus?.isPassed) return "Done";
      if (quiz.statusTakeQuiz === "CONTINUE") return "In progress";
      if (quiz.statusTakeQuiz === "EXHAUSTED") return "No attempts left";
      return (quiz.scopedAttemptsCount ?? quiz.userStatus?.attemptsCount ?? 0) > 0 ? "Attempted" : "Not started";
    }
    if (entry.kind === "ASSIGNMENT") {
      const assignment = details.assignments.get(entry.attachment.assetId);
      if (!assignment) return "Unavailable";
      if (!assignment.submissionId) return "Not submitted";
      const status = assignment.submissionStatus?.toUpperCase();
      if (status === "GRADED") return "Graded";
      if (status === "RETURNED" || status === "REJECTED") return "Needs attention";
      return "Submitted";
    }
    const flashcard = details.flashcards.get(entry.attachment.assetId);
    if (!flashcard) return "Unavailable";
    if (flashcard.progress?.completed) return "Reviewed";
    return flashcard.progress?.started ? "In progress" : "Optional support";
  };

  const renderEntry = (entry: LearningKitEntry, group: LearningKitGroup) => {
    const title = titleOf(entry, details) || (entry.kind === "RESOURCE" ? "Untitled resource" : "Published activity");
    const description = entry.kind === "RESOURCE"
      ? entry.resource.purpose || "Supporting material for this node."
      : entry.kind === "QUIZ"
        ? details.quizzes.get(entry.key)?.questionCount
          ? `${details.quizzes.get(entry.key)?.questionCount} questions`
          : "Quiz attached to this node."
        : entry.kind === "ASSIGNMENT"
          ? details.assignments.get(entry.attachment.assetId)?.description || "Assignment attached to this node."
          : details.flashcards.get(entry.attachment.assetId)?.cardCount
            ? `${details.flashcards.get(entry.attachment.assetId)?.cardCount} cards · Optional study support`
            : "Optional study support attached to this node.";
    return <article key={entry.key} className="group flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-primary-300 hover:shadow-md motion-reduce:transform-none sm:flex-row sm:items-center">
      <div className="flex min-w-0 items-start gap-3">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${activityColor(entry.kind)}`}>{activityIcon(entry.kind)}</span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2"><h4 className="break-words font-semibold text-[var(--foreground)]">{title}</h4><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${activityColor(entry.kind)}`}>{entry.kind === "RESOURCE" ? entry.resource.kind || "Resource" : entry.kind.toLowerCase()}</span><span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-semibold text-[var(--foreground-muted)]">{statusOf(entry)}</span></div>
          <p className="mt-1 line-clamp-2 text-sm text-[var(--foreground-muted)]">{description}</p>
          {allocationId && entry.kind !== "RESOURCE" && (() => { const item = learningItems.find(value => value.logicalActivityId === entry.attachment.logicalActivityId); return <p className="mt-2 text-xs text-[var(--foreground-muted)]">{item ? `${item.required ? "Required" : "Optional"} · ${item.effectiveDeadlineAt ? `Due ${new Date(item.effectiveDeadlineAt).toLocaleString()}` : "No deadline"}` : "Schedule unavailable"}</p>; })()}
          {isTeacher && entry.kind === 'QUIZ' && (canManagePublished || Boolean(entry.attachment.id && classId && allocationId))
            && <VideoGateEditor roadmapId={roadmapId} classId={classId} allocationId={allocationId}
            attachment={entry.attachment} candidates={entry.attachment.scope === 'NODE'
              ? videoCandidates.filter((candidate) => candidate.nodeId === entry.attachment.nodeId) : videoCandidates} />}
          {entry.kind === "RESOURCE" && <p className={`mt-2 text-xs font-semibold ${entry.resource.required && statusOf(entry) !== "Done" ? "text-amber-700" : "text-[var(--foreground-muted)]"}`}>{statusOf(entry) === "Done" ? "Completed resource" : entry.resource.required ? "Required resource" : "Optional"}{allocationId ? ` · ${entry.resource.effectiveDeadlineAt ? `Due ${new Date(entry.resource.effectiveDeadlineAt).toLocaleString()}` : "No deadline"}` : ""}{entry.resource.fileId && !isResourcePreviewable(entry.resource) ? " · Opens as a download" : ""}</p>}
          {group.scope === "LEGACY" && <p className="mt-2 text-xs font-medium text-warning-700">Legacy node placement · kept in its original location</p>}
        </div>
      </div>
      <div className="flex shrink-0 items-center sm:justify-end">{renderEntryAction(entry, group)}</div>
    </article>;
  };

  if (reading) {
    const props = { target: { roadmapId, nodeId: reading.nodeId, resourceId: reading.resource.resourceId!, allocationId }, resource: reading.resource, onClose: () => setReading(null) };
    const onEvidenceChange = (evidence: StudyEvidence) => {
      if (!evidence.completedAt) return;
      setCompletedResources((previous) => {
        if (previous.has(reading.resource.resourceId!)) return previous;
        const next = new Set(previous);
        next.add(reading.resource.resourceId!);
        return next;
      });
    };
    return VIDEO_TRACKING_ENABLED && reading.resource.kind?.toUpperCase() === 'VIDEO'
      ? <TrackedVideoPlayer {...props} onEvidenceChange={onEvidenceChange} />
      : <ResourceStudyReader {...props} onEvidenceChange={onEvidenceChange} trackingEnabled={READING_TRACKING_ENABLED} />;
  }

  return <section role={inline ? "region" : "dialog"} aria-modal={inline ? undefined : "true"} aria-labelledby="learning-kit-title" onKeyDown={inline ? undefined : onDialogKeyDown} className={`mx-auto flex w-full flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] ${inline ? "max-h-[38rem]" : "max-h-full max-w-5xl shadow-2xl"}`}>
    <header className="flex shrink-0 items-start justify-between gap-4 border-b border-[var(--border)] bg-[var(--surface-muted)] px-5 py-4 sm:px-7">
      <div className="flex min-w-0 items-start gap-3">
        <span className="rounded-xl bg-primary-100 p-2.5 text-primary-700"><HiOutlineDocumentText className="h-5 w-5" /></span>
        <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 id="learning-kit-title" className="text-xl font-bold text-[var(--foreground)]">Learning Kit</h2><span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">Published</span>{allocationId && <span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-800">Class activities included</span>}</div><p className="mt-1 truncate text-sm text-[var(--foreground-muted)]">{roadmapName || published?.name || "Roadmap content"}</p><p className="mt-2 text-xs text-[var(--foreground-muted)]">Resources and learning activities, organized at roadmap level and by node.</p></div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {!inline && <button type="button" onClick={onClose} aria-label="Close Learning Kit" className="rounded-xl p-2 text-[var(--foreground-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"><IoCloseSharp className="h-5 w-5" /></button>}
      </div>
    </header>

    <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
      {loading ? <div role="status" className="flex min-h-64 items-center justify-center gap-3 text-sm text-[var(--foreground-muted)]"><span className="h-5 w-5 animate-spin rounded-full border-2 border-primary-200 border-t-primary-600" />Loading Published content…</div>
        : loadError || !published || !inventory ? <div role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center"><p className="font-semibold text-amber-900">Learning Kit could not be loaded.</p><p className="mt-1 text-sm text-amber-800">Check your roadmap access and try again later.</p></div>
          : <>
            {classResources.some(item => item.scope === "ROADMAP") && <section aria-label="Class roadmap resources" className="mb-4 rounded-xl border border-[var(--border)] p-4"><h3 className="font-bold">Class resources</h3><ul className="mt-2 space-y-2">{classResources.filter(item => item.scope === "ROADMAP").map(item => <li key={item.id}><ResourceStudyLink resource={item.resource} label={item.resource.title} className="text-[var(--accent)] underline" /> <span className="text-xs text-[var(--foreground-muted)]">Class only · {item.resource.required ? "Required" : "Optional"} · {item.resource.effectiveDeadlineAt ? `Due ${new Date(item.resource.effectiveDeadlineAt).toLocaleString()}` : "No deadline"}</span></li>)}</ul></section>}
            <section aria-label="Learning Kit totals" className="rounded-2xl border border-primary-100 bg-gradient-to-br from-primary-50 via-[var(--surface)] to-sky-50 p-4 shadow-sm sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-primary-700">Roadmap content</p><h3 className="mt-1 text-lg font-bold text-[var(--foreground)]">Everything learners can use</h3><p className="mt-1 text-sm text-[var(--foreground-muted)]">This list reflects the current Published roadmap. Draft changes appear here after publishing.</p></div><span className="rounded-full border border-primary-200 bg-[var(--surface)] px-3 py-1.5 text-sm font-bold text-primary-800">{inventory.total} items · {inventory.groups.length} groups</span></div>
              <div className="mt-4 flex flex-wrap gap-2"><span className="rounded-full bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800">Resources · {inventory.totals.RESOURCE}</span><span className="rounded-full bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-800">Quiz · {inventory.totals.QUIZ}</span><span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">Assignment · {inventory.totals.ASSIGNMENT}</span><span className="rounded-full bg-primary-50 px-3 py-1.5 text-xs font-semibold text-primary-800">Flashcard · {inventory.totals.FLASHCARD} support</span></div>
            </section>

              <div className="mt-5 space-y-3">
              <label className="relative block"><span className="sr-only">Search Learning Kit</span><HiOutlineMagnifyingGlass className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--foreground-subtle)]" /><input ref={searchRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by title, type, purpose, or node…" className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] py-3 pl-12 pr-4 text-sm text-[var(--foreground)] placeholder:text-[var(--foreground-subtle)] transition-colors hover:border-primary-300 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20" /></label>
              <div className="flex flex-wrap gap-2" aria-label="Filter content type">{FILTERS.map((item) => <button key={item.id} type="button" aria-pressed={filter === item.id} onClick={() => setFilter(item.id)} className={`rounded-xl px-3.5 py-2 text-sm font-semibold transition-[transform,box-shadow,background-color,color] duration-200 hover:-translate-y-0.5 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 motion-reduce:transform-none ${filter === item.id ? "bg-primary-700 text-white shadow-sm hover:bg-primary-800" : "bg-[var(--surface-muted)] text-[var(--foreground-muted)] hover:bg-primary-50 hover:text-primary-800"}`}>{item.label}{item.id !== "ALL" && <span className="ml-1.5 opacity-75">{inventory.totals[item.id]}</span>}</button>)}</div>
              <p aria-live="polite" className="text-xs text-[var(--foreground-muted)]">Showing {visibleCount} of {inventory.total} Published items</p>
            </div>

            {inventory.total === 0 ? <div className="mt-4 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-muted)] px-6 py-12 text-center"><FaBookOpen className="mx-auto h-8 w-8 text-[var(--foreground-subtle)]" /><h3 className="mt-3 font-semibold text-[var(--foreground)]">Nothing Published yet</h3><p className="mt-1 text-sm text-[var(--foreground-muted)]">Resources and activities will appear here when they are added to the roadmap and published.</p></div>
              : filteredGroups.length === 0 ? <div className="mt-4 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-muted)] px-6 py-10 text-center"><HiOutlineMagnifyingGlass className="mx-auto h-7 w-7 text-[var(--foreground-subtle)]" /><p className="mt-2 font-semibold text-[var(--foreground)]">No matching content</p><p className="mt-1 text-sm text-[var(--foreground-muted)]">Try another title, node, or content type.</p></div>
                : <div className="mt-4 space-y-3">{filteredGroups.map((group) => <details key={`${group.scope}:${group.nodeId ?? "roadmap"}`} open className="group/kit overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-primary-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500 sm:px-5"><span><span className="block font-bold text-[var(--foreground)]">{group.label}</span><span className="mt-0.5 block text-xs text-[var(--foreground-muted)]">{group.entries.length} {group.entries.length === 1 ? "item" : "items"}</span></span><IoChevronForward className="h-4 w-4 text-[var(--foreground-subtle)] transition-transform group-open/kit:rotate-90" /></summary>
                  {group.nodeId && <div className="flex justify-end border-t border-[var(--border)] px-4 py-2"><button type="button" onClick={() => onNavigateToNode(group.nodeId!)} className="rounded-lg border border-primary-200 bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-primary-800 transition-colors hover:border-primary-400 hover:bg-primary-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">Open node</button></div>}
                  <div className="space-y-3 border-t border-[var(--border)] p-3 sm:p-4">{group.entries.map((entry) => renderEntry(entry, group))}</div>
                </details>)}</div>}
            {details.unavailable.size > 0 && <div role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{details.unavailable.size} Published {details.unavailable.size === 1 ? "activity needs" : "activities need"} details that are unavailable for this account. The Published counts and positions remain visible.</div>}
          </>}
    </div>
  </section>;
}
