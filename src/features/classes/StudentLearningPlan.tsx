import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Circle,
  ClipboardCheck,
  Clock3,
  FileText,
  Layers,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import axios from "../../service/axios-instance";
import type { Resource } from "../../types/Node";
import type { RoadmapPublishedResponse } from "../../types/dto/roadmap.dto";
import { classError, classroomService, type AllocationActivity, type AllocationLearningProgress, type ClassRoadmapAllocation } from "./class.service";
import { RoadmapService } from "../../service/roadmap.service";
import ResourceStudyLink from "../roadmap/components/resources/ResourceStudyLink";

type Config = { type: "CONTENT" | "PUBLISHED_RESOURCE" | "CLASS_RESOURCE"; nodeId: string | null; itemId: string | null; deadlineAt: string | null; required: boolean | null };
type Placement = { id: string; scope: "ROADMAP" | "NODE"; nodeId: string | null; resource: Resource };
type OutlineProgress = Omit<AllocationLearningProgress, "allocationId"> & { allocationId: string | null };
type StatusFilter = "ALL" | "TO_LEARN" | "IN_PROGRESS" | "DONE";
type Props = {
  allocation?: ClassRoadmapAllocation;
  classId?: string;
  allocationId?: string;
  roadmapId?: string;
  studentId?: string;
  studentName?: string;
  readOnly?: boolean;
  focusNodeId?: string | null;
  refreshKey?: number;
  onOpenNode?: (nodeId: string, section: "content" | "resources" | "activities") => void;
  onOpenActivity?: (item: AllocationActivity) => void;
  onProgressChange?: () => void;
};

const labelForStatus = (status?: string) => status === "DONE" ? "Done" : status === "IN_PROGRESS" ? "In progress" : status === "SKIP" ? "Skipped" : "To learn";
const normalizeNodeStatus = (status?: string) => status === "DONE" ? "DONE" : status === "IN_PROGRESS" ? "IN_PROGRESS" : status === "SKIP" ? "SKIP" : "TO_LEARN";

const token = (status?: string) =>
  status === "DONE"
    ? "border-success-500/30 bg-success-500/10 text-success-600 dark:text-success-500"
    : status === "IN_PROGRESS"
      ? "border-primary-500/30 bg-primary-500/10 text-primary-700 dark:text-primary-200"
      : "border-[var(--border)] bg-[var(--surface)] text-[var(--foreground-muted)]";

const shortDateFormatter = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });

function getDeadlineMeta(value?: string | null, status?: string) {
  if (!value) {
    return { short: "No deadline", full: "No deadline", tone: "muted" as const, tag: "" };
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return { short: "No deadline", full: "No deadline", tone: "muted" as const, tag: "" };
  }
  const short = shortDateFormatter.format(date);
  const full = date.toLocaleString();
  if (status === "DONE" || status === "SKIP") {
    return { short, full, tone: "muted" as const, tag: "" };
  }
  const diffMs = date.getTime() - Date.now();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (diffMs < 0) {
    return { short, full, tone: "danger" as const, tag: "Overdue" };
  }
  if (diffDays <= 3) {
    return { short, full, tone: "warning" as const, tag: diffDays <= 1 ? "Due soon" : `${diffDays}d left` };
  }
  return { short, full, tone: "muted" as const, tag: "" };
}

function matchesStatusFilter(filter: StatusFilter, status: string) {
  if (filter === "ALL") return true;
  if (filter === "DONE") return status === "DONE";
  if (filter === "IN_PROGRESS") return status === "IN_PROGRESS";
  return status === "TO_LEARN";
}

function activityIcon(assetType: string) {
  if (assetType === "FLASHCARD") return <Layers className="shrink-0 text-[var(--primary)]" size={17} aria-hidden="true" />;
  if (assetType === "QUIZ" || assetType === "ASSIGNMENT") return <ClipboardCheck className="shrink-0 text-[var(--primary)]" size={17} aria-hidden="true" />;
  return <BookOpen className="shrink-0 text-[var(--primary)]" size={17} aria-hidden="true" />;
}

export default function StudentLearningPlan({ allocation, classId: classIdProp, allocationId: allocationIdProp, roadmapId: roadmapIdProp, studentId, studentName, readOnly = false, focusNodeId, refreshKey = 0, onOpenNode, onOpenActivity, onProgressChange }: Props) {
  const classId = allocation?.classId ?? classIdProp ?? "";
  const allocationId = allocation?.allocationId ?? allocationIdProp ?? "";
  const roadmapId = allocation?.roadmapId ?? roadmapIdProp ?? "";
  const personal = !allocation && !(classId && allocationId);
  const [allocationSnapshot, setAllocationSnapshot] = useState<ClassRoadmapAllocation | undefined>(allocation);
  const base = `/roadmap/api/classes/${encodeURIComponent(classId)}/allocations/${encodeURIComponent(allocationId)}`;
  const [published, setPublished] = useState<RoadmapPublishedResponse | null>(null);
  const [activities, setActivities] = useState<AllocationActivity[]>([]);
  const [resources, setResources] = useState<Placement[]>([]);
  const [configs, setConfigs] = useState<Config[]>([]);
  const [progress, setProgress] = useState<OutlineProgress | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("ALL");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const initializedExpansion = useRef(false);
  const topicRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const reduceMotion = useReducedMotion();

  const load = useCallback(async () => {
    try {
      if (personal) {
        const publishedResult = await RoadmapService.getCurrentPublishedRoadmap(roadmapId);
        const current = publishedResult.result;
        if (!current) throw new Error("The current Published roadmap is unavailable.");
        setPublished(current);
        setActivities((current.attachments ?? []).map(item => ({
          logicalActivityId: item.logicalActivityId, assetType: item.assetType, assetId: item.assetId,
          nodeId: item.nodeId ?? null, title: item.assetType === "QUIZ" ? "Quiz" : item.assetType === "ASSIGNMENT" ? "Assignment" : "Flashcard",
          required: false,
        })));
        setResources([]);
        setConfigs([]);
        try {
          const progressResult = await RoadmapService.getLearningProgress(roadmapId);
          setProgress(progressResult.result ?? null);
          const itemProgress = progressResult.result?.items ?? [];
          setActivities(previous => previous.map(item => ({
            ...item,
            required: itemProgress.find(progressItem => progressItem.type === item.assetType
              && progressItem.itemId === item.assetId
              && progressItem.logicalActivityId === item.logicalActivityId)?.required ?? false,
          })));
          setError("");
        } catch (progressError) {
          setProgress(null);
          setError(classError(progressError));
        }
      } else {
        const [p, a, r, c] = await Promise.all([
          classroomService.publishedAllocation(classId, allocationId),
          classroomService.learningItems(classId, allocationId),
          axios.get(`${base}/resources`),
          axios.get(`${base}/item-configs`),
        ]);
        setPublished(p.published);
        setAllocationSnapshot(p.allocation);
        setActivities(a);
        setResources((r as unknown as { result: Placement[] }).result ?? []);
        setConfigs((c as unknown as { result: Config[] }).result ?? []);
        try {
          setProgress(studentId
            ? await classroomService.teacherLearningProgress(classId, allocationId, studentId)
            : await classroomService.learningProgress(classId, allocationId));
          setError("");
        } catch (progressError) {
          setProgress(null);
          setError(classError(progressError));
        }
      }
    } catch (reason) {
      setProgress(null);
      setError(classError(reason));
    } finally {
      setLoading(false);
    }
  }, [allocationId, base, classId, personal, roadmapId, studentId]);

  useEffect(() => { void load(); }, [load, refreshKey]);

  useEffect(() => {
    if (!focusNodeId || !published?.nodes?.some(node => node.nodeId === focusNodeId)) return;
    setExpanded(previous => ({ ...previous, [focusNodeId]: true }));
  }, [focusNodeId, published]);

  useEffect(() => {
    if (!focusNodeId || !expanded[focusNodeId]) return;
    const frame = requestAnimationFrame(() => topicRefs.current[focusNodeId]?.scrollIntoView({ behavior: "smooth", block: "center" }));
    return () => cancelAnimationFrame(frame);
  }, [expanded, focusNodeId]);

  const nodeStatuses = useMemo(() => new Map((progress?.nodes ?? []).map(item => [item.nodeId, normalizeNodeStatus(item.status)])), [progress]);
  const itemStatuses = useMemo(() => new Map((progress?.items ?? []).map(item => [`${item.type}|${item.nodeId ?? ""}|${item.itemId}|${item.logicalActivityId ?? ""}`, item.status])), [progress]);
  const statusOfItem = (type: string, nodeId: string | null, itemId: string, logicalId?: string | null) => progress ? itemStatuses.get(`${type}|${nodeId ?? ""}|${itemId}|${logicalId ?? ""}`) ?? "TO_LEARN" : "UNAVAILABLE";
  const configOf = (type: Config["type"], nodeId: string | null, itemId: string | null) => configs.find(item => item.type === type && item.nodeId === nodeId && item.itemId === itemId);

  const summary = useMemo(() => {
    const publishedNodes = published?.nodes ?? [];
    const nodeRows = personal ? publishedNodes : publishedNodes.filter(node => node.nodeType === "TOPIC_NODE");
    const counts = { total: nodeRows.length, done: 0, inProgress: 0, toLearn: 0 };
    nodeRows.forEach(node => {
      const state = nodeStatuses.get(node.nodeId) ?? "TO_LEARN";
      if (state === "DONE") counts.done += 1;
      else if (state === "IN_PROGRESS") counts.inProgress += 1;
      else counts.toLearn += 1;
    });
    return counts;
  }, [nodeStatuses, personal, published]);

  useEffect(() => {
    if (loading || !published || initializedExpansion.current) return;
    const publishedNodes = published.nodes ?? [];
    const nodes = personal ? publishedNodes : publishedNodes.filter(node => node.nodeType === "TOPIC_NODE");
    if (!progress) return;
    const first = nodes.find(node => nodeStatuses.get(node.nodeId) === "IN_PROGRESS")
      ?? nodes.find(node => !nodeStatuses.get(node.nodeId) || nodeStatuses.get(node.nodeId) === "TO_LEARN");
    setExpanded(Object.fromEntries(nodes.map(node => [node.nodeId, node.nodeId === first?.nodeId])));
    initializedExpansion.current = true;
  }, [loading, nodeStatuses, personal, progress, published]);

  const lowerQuery = query.trim().toLocaleLowerCase();
  const nodeItems = (nodeId: string) => activities.filter(item => (item.nodeId ?? null) === nodeId);

  const matchesNode = (node: NonNullable<RoadmapPublishedResponse["nodes"]>[number]) => {
    const children = [node.content ?? "", ...(node.resources ?? []).map(item => item.title), ...resources.filter(item => item.nodeId === node.nodeId).map(item => item.resource.title), ...nodeItems(node.nodeId).map(item => item.title)];
    const matchesText = !lowerQuery || [node.label ?? "", ...children].some(value => value.toLocaleLowerCase().includes(lowerQuery));
    const nodeStatus = progress ? nodeStatuses.get(node.nodeId) ?? "TO_LEARN" : "UNAVAILABLE";
    const childStatuses = [
      ...(node.content ? [statusOfItem("CONTENT", node.nodeId, "__node_content__")] : []),
      ...(node.resources ?? []).filter(item => item.resourceId).map(item => statusOfItem("PUBLISHED_RESOURCE", node.nodeId, item.resourceId!)),
      ...resources.filter(item => item.nodeId === node.nodeId).map(item => statusOfItem("CLASS_RESOURCE", node.nodeId, item.id)),
      ...nodeItems(node.nodeId).map(item => statusOfItem(item.assetType, node.nodeId, item.assetId, item.logicalActivityId)),
    ];
    const matchesFilter = filter === "ALL" || (filter === "DONE" ? nodeStatus === "DONE" || childStatuses.includes("DONE") : filter === "IN_PROGRESS" ? nodeStatus === "IN_PROGRESS" || childStatuses.includes("IN_PROGRESS") : nodeStatus === "TO_LEARN" || childStatuses.includes("TO_LEARN"));
    return matchesText && matchesFilter;
  };

  const effectiveAllocation = allocation ?? allocationSnapshot;
  const deadlineForNode = (nodeId: string) => effectiveAllocation?.nodeDeadlines?.[nodeId] ?? effectiveAllocation?.deadlineAt ?? null;
  const deadlineForItem = (nodeId: string | null, explicit?: string | null) => explicit ?? (nodeId ? deadlineForNode(nodeId) : effectiveAllocation?.deadlineAt ?? null);

  const statusBadge = (status: string) => (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${token(status)}`}>
      {status === "DONE" ? <CheckCircle2 size={13} aria-hidden="true" /> : status === "IN_PROGRESS" ? <Clock3 size={13} aria-hidden="true" /> : <Circle size={13} aria-hidden="true" />}
      {status === "UNAVAILABLE" ? "Progress unavailable" : labelForStatus(status)}
    </span>
  );

  const renderDeadlineText = (value?: string | null, status?: string) => {
    const info = getDeadlineMeta(value, status);
    const toneClass = info.tone === "danger"
      ? "text-danger-600 dark:text-danger-500 font-semibold"
      : info.tone === "warning"
        ? "text-warning-600 dark:text-warning-500 font-semibold"
        : "text-[var(--foreground-muted)]";
    return (
      <span title={info.full} className={`inline-flex items-center gap-1 ${toneClass}`}>
        {info.tone !== "muted" && <AlertCircle size={12} aria-hidden="true" />}
        <span>Due {info.short}</span>
        {info.tag && <span className="rounded px-1 py-0.5 text-[10px] font-bold uppercase tracking-wide bg-current/10">{info.tag}</span>}
      </span>
    );
  };

  const itemBase = "flex flex-wrap items-center gap-3 px-4 py-3 transition-colors hover:bg-[var(--surface-muted)]/50 sm:px-5";

  const resourceRow = (resource: Resource, type: Config["type"], nodeId: string | null, itemId: string, source: "Published" | "Class only") => {
    const config = configOf(type, nodeId, itemId);
    const required = config?.required ?? resource.required ?? false;
    const deadline = config?.deadlineAt ?? (nodeId ? deadlineForNode(nodeId) : effectiveAllocation?.deadlineAt ?? null);
    const state = statusOfItem(type, nodeId, itemId);
    const trackedResource = { ...resource, resourceId: itemId };
    return (
      <div key={`${type}-${itemId}`} className={itemBase}>
        <FileText className="shrink-0 text-[var(--primary)]" size={17} aria-hidden="true" />
        <div className="min-w-40 flex-1">
          {readOnly
            ? <span className="text-sm font-semibold text-[var(--foreground)]">{resource.title}</span>
            : <ResourceStudyLink resource={trackedResource} target={nodeId ? { roadmapId, nodeId, resourceId: itemId, ...(allocationId ? { allocationId } : {}) } : undefined} label={resource.title} className="text-left text-sm font-semibold text-[var(--foreground)] underline-offset-2 hover:underline" onEvidenceChange={() => onProgressChange?.()} />}
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-[var(--foreground-muted)]">
            <span>{source} resource</span>
            <span aria-hidden="true">·</span>
            <span className={required ? "font-semibold text-[var(--foreground)]" : undefined}>{required ? "Required" : "Optional"}</span>
            <span aria-hidden="true">·</span>
            {renderDeadlineText(deadline, state)}
          </p>
        </div>
        {statusBadge(state)}
      </div>
    );
  };

  const activityRow = (item: AllocationActivity) => {
    const state = statusOfItem(item.assetType, item.nodeId ?? null, item.assetId, item.logicalActivityId);
    const deadline = deadlineForItem(item.nodeId ?? null, item.effectiveDeadlineAt);
    return (
      <div key={item.logicalActivityId} className={itemBase}>
        {activityIcon(item.assetType)}
        <div className="min-w-40 flex-1">
          {readOnly
            ? <span className="text-sm font-semibold text-[var(--foreground)]">{item.title}</span>
            : <button type="button" onClick={() => onOpenActivity?.(item)} className="text-left text-sm font-semibold text-[var(--foreground)] underline-offset-2 hover:underline">{item.title}</button>}
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-[var(--foreground-muted)]">
            <span>{item.placementId ? "Class only" : "Published"} {item.assetType.toLocaleLowerCase()}</span>
            <span aria-hidden="true">·</span>
            <span className={item.required ? "font-semibold text-[var(--foreground)]" : undefined}>{item.required ? "Required" : "Optional"}</span>
            <span aria-hidden="true">·</span>
            {renderDeadlineText(deadline, state)}
          </p>
        </div>
        {statusBadge(state)}
      </div>
    );
  };

  if (loading) return <p role="status" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--foreground-muted)]">Loading your learning plan…</p>;
  if (error && !published) return <p role="alert" className="rounded-2xl border border-danger-500/30 bg-danger-500/10 p-6 text-sm text-danger-600 dark:text-danger-500">{error} <button type="button" className="ml-2 font-semibold underline" onClick={() => { setLoading(true); void load(); }}>Retry</button></p>;

  const nodes = published?.nodes ?? [];
  const visibleNodes = nodes.filter(matchesNode);

  const roadmapResources = resources.filter(item => {
    if (item.scope !== "ROADMAP") return false;
    const state = statusOfItem("CLASS_RESOURCE", null, item.id);
    const matchesText = !lowerQuery || item.resource.title.toLocaleLowerCase().includes(lowerQuery);
    return matchesText && matchesStatusFilter(filter, state);
  });
  const roadmapActivities = activities.filter(item => {
    if (item.nodeId) return false;
    const state = statusOfItem(item.assetType, null, item.assetId, item.logicalActivityId);
    const matchesText = !lowerQuery || item.title.toLocaleLowerCase().includes(lowerQuery);
    return matchesText && matchesStatusFilter(filter, state);
  });

  const overallPercent = progress && summary.total ? Math.round(summary.done / summary.total * 100) : 0;
  const inProgressPercent = progress && summary.total ? Math.round(summary.inProgress / summary.total * 100) : 0;
  const allocationDeadline = getDeadlineMeta(effectiveAllocation?.deadlineAt);
  const learningNodes = personal ? nodes : nodes.filter(node => node.nodeType === "TOPIC_NODE");
  const nextTopic = learningNodes.find(node => nodeStatuses.get(node.nodeId) === "IN_PROGRESS")
    ?? learningNodes.find(node => !nodeStatuses.get(node.nodeId) || nodeStatuses.get(node.nodeId) === "TO_LEARN");

  const filterOptions: Array<{ value: StatusFilter; label: string; count: number }> = [
    { value: "ALL", label: "All topics", count: summary.total },
    { value: "TO_LEARN", label: "To learn", count: summary.toLearn },
    { value: "IN_PROGRESS", label: "In progress", count: summary.inProgress },
    { value: "DONE", label: "Done", count: summary.done },
  ];

  function jumpToNextTopic() {
    if (!nextTopic) return;
    setFilter("ALL");
    setQuery("");
    setExpanded(prev => ({ ...prev, [nextTopic.nodeId]: true }));
    requestAnimationFrame(() => {
      topicRefs.current[nextTopic.nodeId]?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  return (
    <div className="mx-auto w-full max-w-screen-2xl space-y-5 text-[var(--foreground)]">
      {error && (
        <p role="alert" className="rounded-xl border border-danger-500/30 bg-danger-500/10 p-3 text-sm text-danger-600 dark:text-danger-500">
          {error} <button type="button" className="ml-2 font-semibold underline" onClick={() => { setLoading(true); void load(); }}>Retry</button>
        </p>
      )}

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--primary)]/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                <Sparkles size={12} aria-hidden="true" />
                {readOnly ? (studentName ? `Student Outline · ${studentName}` : "Student Outline") : "Roadmap Outline"}
              </span>
              <span className="text-xs font-semibold text-[var(--foreground-muted)]">{published?.name ?? "Roadmap"}</span>
            </div>
            <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-3xl font-extrabold tracking-tight text-[var(--foreground)]">{progress ? `${overallPercent}%` : "—"}</span>
              <span className="text-sm text-[var(--foreground-muted)]">completed across {summary.total} {summary.total === 1 ? "topic" : "topics"}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!personal && <div title={allocationDeadline.full} className={`inline-flex items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs ${allocationDeadline.tone === "danger" ? "border-danger-500/30 bg-danger-500/10 text-danger-600 dark:text-danger-500" : allocationDeadline.tone === "warning" ? "border-warning-500/30 bg-warning-500/10 text-warning-600 dark:text-warning-500" : "border-[var(--border)] bg-[var(--surface-muted)]/60 text-[var(--foreground-muted)]"}`}>
              <CalendarClock size={16} aria-hidden="true" className="shrink-0" />
              <div>
                <p className="font-semibold text-[var(--foreground)]">Roadmap deadline</p>
                <p className="mt-0.5">{allocationDeadline.short}{allocationDeadline.tag ? ` · ${allocationDeadline.tag}` : ""}</p>
              </div>
            </div>}
            {!readOnly && nextTopic && (
              <button
                type="button"
                onClick={jumpToNextTopic}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 py-2.5 text-xs font-bold text-[var(--primary-fg)] shadow-sm transition-colors hover:bg-[var(--primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                Continue learning
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="mt-4">
          <div
            role="progressbar"
            aria-label="Roadmap progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={overallPercent}
            aria-valuetext={progress ? `${overallPercent}% complete` : "Progress unavailable"}
            className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]"
          >
            <div className="h-full bg-success-500 transition-[width] duration-300" style={{ width: `${overallPercent}%` }} />
            <div className="h-full bg-[var(--primary)] transition-[width] duration-300" style={{ width: `${Math.min(100 - overallPercent, inProgressPercent)}%` }} />
          </div>
        </div>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
          <SummaryStat label="Topics completed" value={progress ? `${summary.done} / ${summary.total}` : "—"} dotClass="bg-success-500" icon={<CheckCircle2 size={15} className="text-success-600 dark:text-success-500" aria-hidden="true" />} />
          <SummaryStat label="In progress" value={progress ? String(summary.inProgress) : "—"} dotClass="bg-[var(--primary)]" icon={<Clock3 size={15} className="text-[var(--accent)]" aria-hidden="true" />} />
          <SummaryStat label="To learn" value={progress ? String(summary.toLearn) : "—"} dotClass="bg-[var(--border-strong)]" icon={<Circle size={15} className="text-[var(--foreground-muted)]" aria-hidden="true" />} />
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-sm sm:p-4">
          <label className="relative min-w-56 flex-1">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--foreground-muted)]" aria-hidden="true" />
            <span className="sr-only">Search topics and learning items</span>
            <input
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="Search topics and learning items"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] py-2 pl-10 pr-9 text-sm outline-none transition-colors focus:border-[var(--primary)] focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[var(--foreground-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </label>

          <label className="sr-only" htmlFor="student-plan-status">Filter by progress</label>
          <select
            id="student-plan-status"
            value={filter}
            onChange={event => setFilter(event.target.value as StatusFilter)}
            className="rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm sm:hidden"
          >
            {filterOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
          </select>

          <div role="group" aria-label="Filter topics by status" className="hidden flex-wrap items-center gap-1 rounded-xl bg-[var(--surface-muted)] p-1 sm:inline-flex">
            {filterOptions.map(opt => {
              const active = filter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(opt.value)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${active ? "bg-[var(--surface)] text-[var(--accent)] shadow-xs" : "text-[var(--foreground-muted)] hover:text-[var(--foreground)]"}`}
                >
                  <span>{opt.label}</span>
                  <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${active ? "bg-[var(--primary)]/15 text-[var(--accent)]" : "bg-[var(--border)]/60 text-[var(--foreground-muted)]"}`}>{opt.count}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 border-l border-[var(--border)] pl-2">
            <button type="button" onClick={() => setExpanded(Object.fromEntries(nodes.map(node => [node.nodeId, true])))} className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[var(--accent)] transition-colors hover:bg-[var(--surface-muted)]">Expand all</button>
            <button type="button" onClick={() => setExpanded(Object.fromEntries(nodes.map(node => [node.nodeId, false])))} className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[var(--accent)] transition-colors hover:bg-[var(--surface-muted)]">Collapse all</button>
          </div>
        </div>

        {(roadmapResources.length > 0 || roadmapActivities.length > 0) && (
          <section className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm" aria-label="Roadmap learning items">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-muted)]/60 px-4 py-3 sm:px-5">
              <div>
                <h3 className="text-sm font-bold text-[var(--foreground)]">Roadmap learning items</h3>
                <p className="text-xs text-[var(--foreground-muted)]">Items assigned to the full roadmap</p>
              </div>
              <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--foreground-muted)]">Course-wide</span>
            </header>
            <div className="divide-y divide-[var(--border)]">
              {roadmapResources.map(row => resourceRow(row.resource, "CLASS_RESOURCE", null, row.id, "Class only"))}
              {roadmapActivities.map(activityRow)}
            </div>
          </section>
        )}

        <div className="space-y-3" aria-label="Published roadmap topics">
          {visibleNodes.map((node, visibleIdx) => {
            const publishedIndex = nodes.findIndex(item => item.nodeId === node.nodeId);
            const nodeStatus = progress ? nodeStatuses.get(node.nodeId) ?? "TO_LEARN" : "UNAVAILABLE";
            const inheritedDeadline = deadlineForNode(node.nodeId);
            const contentConfig = configOf("CONTENT", node.nodeId, null);
            const contentStatus = statusOfItem("CONTENT", node.nodeId, "__node_content__");
            const publishedRes = (node.resources ?? []).filter(item => item.resourceId);
            const classRes = resources.filter(item => item.nodeId === node.nodeId);
            const nodeActs = nodeItems(node.nodeId);
            const subItemStatuses = [
              ...(node.content ? [contentStatus] : []),
              ...publishedRes.map(item => statusOfItem("PUBLISHED_RESOURCE", node.nodeId, item.resourceId!)),
              ...classRes.map(item => statusOfItem("CLASS_RESOURCE", node.nodeId, item.id)),
              ...nodeActs.map(item => statusOfItem(item.assetType, node.nodeId, item.assetId, item.logicalActivityId)),
            ];
            const totalItems = subItemStatuses.length;
            const doneItems = subItemStatuses.filter(s => s === "DONE").length;
            const needleMatch = lowerQuery && `${node.label ?? ""} ${(node.content ?? "")} ${(node.resources ?? []).map(item => item.title).join(" ")} ${nodeActs.map(item => item.title).join(" ")}`.toLocaleLowerCase().includes(lowerQuery);
            const open = expanded[node.nodeId] ?? false;
            const isCurrentFocus = nextTopic?.nodeId === node.nodeId;
            const stepCircleClass = nodeStatus === "DONE"
              ? "border-success-500/40 bg-success-500/15 text-success-600 dark:text-success-500"
              : nodeStatus === "IN_PROGRESS" || isCurrentFocus
                ? "border-[var(--primary)] bg-[var(--primary)]/15 text-[var(--accent)] ring-2 ring-[var(--ring)]"
                : "border-[var(--border-strong)] bg-[var(--surface-muted)] text-[var(--foreground-muted)]";

            return (
              <div key={node.nodeId} className="relative flex gap-3">
                {visibleIdx < visibleNodes.length - 1 && (
                  <div aria-hidden="true" className="absolute bottom-[-14px] left-[27px] top-12 hidden w-px bg-[var(--border)] sm:block" />
                )}
                <div
                  ref={el => { topicRefs.current[node.nodeId] = el; }}
                  className={`group flex-1 overflow-hidden rounded-2xl border bg-[var(--surface)] transition-[box-shadow,border-color] hover:border-[var(--accent)] hover:shadow-sm ${isCurrentFocus ? "border-[var(--primary)]/50 shadow-sm" : "border-[var(--border)]"}`}
                >
                  <button type="button" aria-expanded={open || Boolean(needleMatch)} aria-controls={`student-outline-node-${node.nodeId}`}
                    onClick={() => {
                      if (needleMatch) return;
                      setExpanded(previous => ({ ...previous, [node.nodeId]: !open }));
                    }}
                    className="flex w-full cursor-pointer items-center gap-3.5 px-4 py-3.5 text-left outline-none transition-colors hover:bg-[var(--surface-muted)]/60 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ring)] sm:px-5">
                    <span className={`relative z-10 grid size-9 shrink-0 place-items-center rounded-full border text-sm font-bold ${stepCircleClass}`}>
                      {publishedIndex + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-bold text-[var(--foreground)] sm:text-base">{node.label || "Untitled topic"}</span>
                        {isCurrentFocus && nodeStatus !== "DONE" && (
                          <span className="rounded-full bg-[var(--primary)]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--accent)]">Next up</span>
                        )}
                      </span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[var(--foreground-muted)]">
                        {renderDeadlineText(inheritedDeadline, nodeStatus)}
                        {totalItems > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{progress ? `${doneItems}/${totalItems} items done` : `${totalItems} ${totalItems === 1 ? "item" : "items"}`}</span>
                          </>
                        )}
                      </span>
                    </span>
                    {statusBadge(nodeStatus)}
                    <ChevronDown size={17} aria-hidden="true" className="shrink-0 text-[var(--foreground-muted)] transition-transform duration-200 group-open:rotate-180" />
                  </button>

                  <AnimatePresence initial={false}>
                  {(open || Boolean(needleMatch)) && <motion.div id={`student-outline-node-${node.nodeId}`} key={`student-outline-node-${node.nodeId}`}
                    initial={reduceMotion ? false : { height: 0, opacity: 0, y: -6 }}
                    animate={{ height: "auto", opacity: 1, y: 0 }}
                    exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0, y: -6 }}
                    transition={{ duration: reduceMotion ? 0 : 0.2, ease: "easeInOut" }}
                    className="divide-y divide-[var(--border)] overflow-hidden border-t border-[var(--border)] bg-[var(--background)]/50">
                    {node.content && (
                      <div className={itemBase}>
                        <BookOpen className="shrink-0 text-[var(--primary)]" size={17} aria-hidden="true" />
                        <div className="min-w-40 flex-1">
                          <button type="button" onClick={() => onOpenNode?.(node.nodeId, "content")} className="text-left text-sm font-semibold text-[var(--foreground)] underline-offset-2 hover:underline">Learning Content</button>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-[var(--foreground-muted)]">
                            <span>Published</span>
                            <span aria-hidden="true">·</span>
                            <span className={contentConfig?.required === false ? undefined : "font-semibold text-[var(--foreground)]"}>{contentConfig?.required === false ? "Optional" : "Required"}</span>
                            <span aria-hidden="true">·</span>
                            {renderDeadlineText(deadlineForItem(node.nodeId, contentConfig?.deadlineAt), contentStatus)}
                          </p>
                        </div>
                        {statusBadge(contentStatus)}
                      </div>
                    )}
                    {publishedRes.map(item => resourceRow(item, "PUBLISHED_RESOURCE", node.nodeId, item.resourceId!, "Published"))}
                    {classRes.map(item => resourceRow(item.resource, "CLASS_RESOURCE", node.nodeId, item.id, "Class only"))}
                    {nodeActs.map(activityRow)}
                    {totalItems === 0 && (
                      <p className="px-5 py-4 text-xs text-[var(--foreground-muted)]">No learning items attached to this topic yet.</p>
                    )}
                  </motion.div>}
                  </AnimatePresence>
                </div>
              </div>
            );
          })}
          {visibleNodes.length === 0 && (
            <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-8 text-center">
              <p className="text-sm font-medium text-[var(--foreground-muted)]">No topics match this search and filter.</p>
              {(query || filter !== "ALL") && (
                <button
                  type="button"
                  onClick={() => { setQuery(""); setFilter("ALL"); }}
                  className="mt-3 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--surface-muted)]"
                >
                  Reset filters
                </button>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function SummaryStat({ label, value, icon, dotClass }: { label: string; value: string; icon: ReactNode; dotClass: string }) {
  return (
    <article className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--background)]/60 px-3.5 py-2.5">
      <div className="flex items-center gap-2 text-xs font-semibold text-[var(--foreground-muted)]">
        <span aria-hidden="true" className={`size-2 rounded-full ${dotClass}`} />
        {icon}
        <span>{label}</span>
      </div>
      <p className="text-base font-bold text-[var(--foreground)]">{value}</p>
    </article>
  );
}
