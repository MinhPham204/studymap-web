import { useEffect, useState } from "react";
import {
  CalendarDays,
  Clock3,
  Globe,
  BookOpen,
  Layers3,
  CircleCheck,
  CircleAlert,
  LoaderCircle,
  HelpCircle,
  FileText,
  AlertTriangle,
  Search,
  Check,
  X,
  Info,
  CalendarCheck,
} from "lucide-react";
import { RoadmapService } from "../../service/roadmap.service";
import { classroomService, classError, type ClassRoadmapAllocation, type AllocationActivity } from "./class.service";

function localInput(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 19);
}

function instant(value: string, original?: string | null) {
  return !value ? null : value === localInput(original) ? original! : new Date(value).toISOString();
}

function formatDisplayDate(val?: string | null) {
  if (!val) return "";
  try {
    const d = new Date(val);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

const inputStyle =
  "w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--foreground)] transition-all duration-150 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:opacity-50";

export default function ClassAllocationSchedule({
  allocation,
  owner,
  onSaved,
}: {
  allocation: ClassRoadmapAllocation;
  owner: boolean;
  onSaved: (value: ClassRoadmapAllocation) => void;
}) {
  const [start, setStart] = useState(() => localInput(allocation.startAt));
  const [deadline, setDeadline] = useState(() => localInput(allocation.deadlineAt));
  const [nodeDates, setNodeDates] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(allocation.nodeDeadlines ?? {}).map(([key, value]) => [key, localInput(value)]))
  );
  const [nodes, setNodes] = useState<Array<{ id: string; label: string }>>([]);
  const [items, setItems] = useState<AllocationActivity[]>([]);
  const [activityDates, setActivityDates] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(allocation.activityDeadlines ?? {}).map(([key, value]) => [key, localInput(value)]))
  );
  const [required, setRequired] = useState<Record<string, boolean>>(() =>
    Object.fromEntries((allocation.requirements ?? []).map((item) => [item.logicalActivityId, item.required]))
  );
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [saved, setSaved] = useState(false);
  const [requirementsSaved, setRequirementsSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(owner);
  const [reload, setReload] = useState(0);
  const [topicSearch, setTopicSearch] = useState("");
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    const publishedTopics = owner
      ? RoadmapService.getCurrentPublishedRoadmap(allocation.roadmapId).then(({ result }) => {
        if (!result) throw new Error("Published topics could not be loaded.");
        return (result.nodes ?? []).map((node) => ({ id: node.nodeId, label: node.label || "Untitled topic" }));
      })
      : Promise.resolve([]);
    Promise.all([
      publishedTopics,
      classroomService.learningItems(allocation.classId, allocation.allocationId),
    ])
      .then(([topics, activities]) => {
        if (active) {
          setNodes(topics);
          setItems(activities);
          setError("");
        }
      })
      .catch((e) => {
        if (active) setLoadError(classError(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [allocation.roadmapId, allocation.classId, allocation.allocationId, owner, reload]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!owner || busy || loading || loadError) return;
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const result = await classroomService.setSchedule(allocation.classId, allocation.allocationId, {
        startAt: instant(start, allocation.startAt),
        deadlineAt: instant(deadline, allocation.deadlineAt),
        nodeDeadlines: Object.fromEntries(
          Object.entries(nodeDates)
            .filter(([, value]) => value)
            .map(([key, value]) => [key, instant(value, allocation.nodeDeadlines?.[key])!])
        ),
        activityDeadlines: Object.fromEntries(
          Object.entries(activityDates)
            .filter(([, value]) => value)
            .map(([key, value]) => [key, instant(value, allocation.activityDeadlines?.[key])!])
        ),
      });
      onSaved(result);
      setSaved(true);
    } catch (e) {
      setError(classError(e));
    } finally {
      setBusy(false);
    }
  }

  async function saveRequirements() {
    if (!owner || busy || loading || loadError) return;
    setBusy(true);
    setError("");
    setSaved(false);
    setRequirementsSaved(false);
    try {
      const result = await classroomService.setRequirements(
        allocation.classId,
        allocation.allocationId,
        items.map((item) => ({
          logicalActivityId: item.logicalActivityId,
          assetType: item.assetType,
          assetId: item.assetId,
          required: required[item.logicalActivityId] ?? item.required,
        }))
      );
      onSaved(result);
      setRequirementsSaved(true);
    } catch (e) {
      setError(classError(e));
    } finally {
      setBusy(false);
    }
  }

  if (!owner) {
    return (
      <><section
        aria-label="Learning schedule"
        className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 text-[var(--foreground)] shadow-xs transition-colors"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-100 text-primary-700 dark:bg-primary-950 dark:text-primary-300">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-[var(--foreground)]">Learning schedule</h3>
              <p className="text-xs text-[var(--foreground-muted)]">Lịch trình và thời hạn học tập</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--foreground-muted)]">
            <Globe className="h-3.5 w-3.5 text-primary-600 dark:text-primary-400" /> Time zone: {zone}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 p-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--foreground-muted)]">
              <Clock3 className="h-4 w-4 text-primary-600" />
              <span>Thời gian bắt đầu</span>
            </div>
            <p className="mt-1.5 text-sm font-semibold text-[var(--foreground)]">
              Start: {allocation.startAt ? new Date(allocation.startAt).toLocaleString() : "Available now"}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 p-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--foreground-muted)]">
              <Clock3 className="h-4 w-4 text-amber-600" />
              <span>Hạn chót tổng thể</span>
            </div>
            <p className="mt-1.5 text-sm font-semibold text-[var(--foreground)]">
              Deadline: {allocation.deadlineAt ? new Date(allocation.deadlineAt).toLocaleString() : "No deadline"}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3.5 text-xs text-[var(--foreground-muted)]">
          <CircleAlert className="h-4 w-4 flex-shrink-0 text-primary-600 dark:text-primary-400 mt-0.5" />
          <p>
            Time zone: {zone}. Topic deadlines override the allocation deadline; activity deadlines override topic deadlines.
          </p>
        </div>
        {loading && <p role="status">Loading learning activities…</p>}
        {loadError && <p role="alert">{loadError} <button type="button" onClick={() => setReload(n => n + 1)} className="underline">Reload topics</button></p>}
        {!loading && !loadError && items.length > 0 && <ul className="divide-y divide-[var(--border)]">
          {items.map(item => <li key={item.logicalActivityId} className="flex flex-wrap justify-between gap-2 py-3">
            <span className="min-w-0 wrap-anywhere font-medium">{item.title || item.assetType}</span>
            <span className="text-[var(--foreground-muted)]">Due: {item.effectiveDeadlineAt ? new Date(item.effectiveDeadlineAt).toLocaleString() : "No deadline"}</span>
          </li>)}
        </ul>}
      </section>
      {!loading && !loadError && items.length > 0 && <details className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <summary className="cursor-pointer font-bold">Learning requirements</summary>
        <ul className="mt-3 space-y-2">{items.map(item => <li key={item.logicalActivityId} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[var(--surface-muted)] p-3">
          <span className="min-w-0 wrap-anywhere">{item.title || item.assetType}</span>
          <span className="rounded-full border border-[var(--border)] px-2 py-1 text-xs">{item.required ? "Required" : "Optional"}</span>
        </li>)}</ul>
      </details>}</>
    );
  }

  const removedNodes = Object.keys(nodeDates).filter((key) => !nodes.some((node) => node.id === key));
  const removedActivities = Object.keys(activityDates).filter((key) => !items.some((item) => item.logicalActivityId === key));

  const visibleNodes = nodes.filter((node) => {
    if (!topicSearch.trim()) return true;
    return node.label.toLowerCase().includes(topicSearch.trim().toLowerCase());
  });

  return (
    <form
      aria-label="Allocation schedule"
      onSubmit={save}
      className="space-y-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 text-[var(--foreground)] shadow-xs transition-colors sm:p-6"
    >
      {/* Header bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--border)] pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-100 text-primary-700 shadow-2xs dark:bg-primary-950 dark:text-primary-300">
            <CalendarDays className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-[var(--foreground)]">Learning schedule</h3>
            <p className="text-xs text-[var(--foreground-muted)]">Cài đặt lịch trình và thời hạn học tập cho lớp học</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--foreground-muted)]">
            <Globe className="h-3.5 w-3.5 text-primary-600 dark:text-primary-400" /> Time zone: {zone}
          </span>
        </div>
      </div>

      {/* Hierarchy tip banner */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-4 transition-colors">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-primary-100 text-primary-700 dark:bg-primary-900/60 dark:text-primary-300 mt-0.5">
              <Info className="h-4 w-4" />
            </div>
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-[var(--foreground)]">
                Quy tắc tính hạn chót & kế thừa thời gian
              </p>
              <p className="text-xs text-[var(--foreground-muted)] leading-relaxed">
                Để trống ô ngày để xóa hạn riêng. Hoạt động ghi đè chủ đề; chủ đề không có hạn riêng sẽ áp dụng hạn chung lộ trình.
              </p>
              <p className="text-[11px] text-[var(--foreground-subtle)]">
                Time zone: {zone}. Leave a date empty to remove it. Activity deadlines override topic deadlines; a topic without its own deadline uses the allocation deadline.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-center pl-10 sm:pl-0 text-xs">
            <span className="inline-flex items-center gap-1 rounded-md border border-purple-200 bg-purple-50 px-2 py-1 text-xs font-semibold text-purple-700 dark:border-purple-800 dark:bg-purple-950/50 dark:text-purple-300">
              1. Hoạt động
            </span>
            <span className="text-[var(--foreground-subtle)] font-bold">→</span>
            <span className="inline-flex items-center gap-1 rounded-md border border-primary-200 bg-primary-50 px-2 py-1 text-xs font-semibold text-primary-700 dark:border-primary-800 dark:bg-primary-950/50 dark:text-primary-300">
              2. Chủ đề
            </span>
            <span className="text-[var(--foreground-subtle)] font-bold">→</span>
            <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-semibold text-[var(--foreground-muted)]">
              3. Lộ trình chung
            </span>
          </div>
        </div>
      </div>

      {loading && (
        <div className="flex items-center gap-2.5 rounded-xl border border-primary-200 bg-primary-50/70 p-3.5 text-sm text-primary-800 dark:border-primary-800 dark:bg-primary-950/40 dark:text-primary-300">
          <LoaderCircle className="h-4 w-4 animate-spin text-primary-600 dark:text-primary-400" aria-hidden="true" />
          <p role="status" className="font-medium">Loading Published topics…</p>
        </div>
      )}

      {/* Main schedule inputs fieldset */}
      <fieldset disabled={busy || loading || !!loadError} className="space-y-6 border-0 p-0 m-0">
        {/* Section 1: General Timeline */}
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/40 p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--foreground)]">
            <Clock3 className="h-4 w-4 text-primary-600" />
            <span>Thời gian chung của lộ trình (General Schedule)</span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {/* Start date */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="allocation-start" className="text-xs font-bold uppercase tracking-wider text-[var(--foreground-muted)] cursor-pointer">
                  Start date
                </label>
                {start && (
                  <button
                    type="button"
                    onClick={() => { setStart(""); setSaved(false); }}
                    className="text-xs text-red-600 hover:text-red-700 hover:underline cursor-pointer"
                  >
                    Bỏ chọn
                  </button>
                )}
              </div>
              <input
                id="allocation-start"
                type="datetime-local"
                step="1"
                value={start}
                onChange={(event) => {
                  setStart(event.target.value);
                  setSaved(false);
                }}
                className={inputStyle}
              />
              <p className="text-[11px] text-[var(--foreground-subtle)]">
                {start ? `Bắt đầu: ${formatDisplayDate(start)}` : "Học sinh có thể bắt đầu ngay lập tức"}
              </p>
            </div>

            {/* Allocation deadline */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="allocation-deadline" className="text-xs font-bold uppercase tracking-wider text-[var(--foreground-muted)] cursor-pointer">
                  Allocation deadline
                </label>
                {deadline && (
                  <button
                    type="button"
                    onClick={() => { setDeadline(""); setSaved(false); }}
                    className="text-xs text-red-600 hover:text-red-700 hover:underline cursor-pointer"
                  >
                    Bỏ chọn
                  </button>
                )}
              </div>
              <input
                id="allocation-deadline"
                type="datetime-local"
                step="1"
                value={deadline}
                min={start || undefined}
                onChange={(event) => {
                  setDeadline(event.target.value);
                  setSaved(false);
                }}
                className={inputStyle}
              />
              <p className="text-[11px] text-[var(--foreground-subtle)]">
                {deadline ? `Hạn chót tổng thể: ${formatDisplayDate(deadline)}` : "Không giới hạn thời gian hoàn thành chung"}
              </p>
            </div>
          </div>
        </div>

        {/* Section 2: Topic Deadlines */}
        <div className="space-y-3 pt-1">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--border)] pb-2.5">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-primary-600" />
              <h4 className="text-sm font-bold text-[var(--foreground)]">Hạn chót theo chủ đề (Topic Deadlines)</h4>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-[var(--surface-muted)] text-[var(--foreground-muted)] border border-[var(--border)] font-semibold">
                {nodes.length} chủ đề
              </span>
            </div>
            {nodes.length > 4 && (
              <div className="relative min-w-48 sm:w-64">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--foreground-subtle)]" />
                <input
                  type="search"
                  placeholder="Tìm kiếm chủ đề..."
                  value={topicSearch}
                  onChange={(e) => setTopicSearch(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] py-1.5 pl-8 pr-3 text-xs text-[var(--foreground)] placeholder:text-[var(--foreground-subtle)] focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                />
              </div>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {visibleNodes.map((node) => {
              const hasCustom = !!nodeDates[node.id];
              return (
                <div
                  key={node.id}
                  className={`rounded-xl border p-3.5 transition-all shadow-2xs ${
                    hasCustom
                      ? "border-primary-300/80 bg-primary-50/20 dark:border-primary-800 dark:bg-primary-950/20"
                      : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="min-w-0 flex-1">
                      <label
                        htmlFor={`deadline-node-${node.id}`}
                        className="block text-sm font-bold text-[var(--foreground)] truncate cursor-pointer"
                        title={`Deadline: ${node.label}`}
                      >
                        Deadline: {node.label}
                      </label>
                    </div>
                    {hasCustom && (
                      <button
                        type="button"
                        onClick={() => {
                          setNodeDates((current) => ({ ...current, [node.id]: "" }));
                          setSaved(false);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-red-600 hover:text-red-700 hover:underline flex-shrink-0 cursor-pointer"
                      >
                        <X className="h-3 w-3" /> Xóa hạn
                      </button>
                    )}
                  </div>

                  <input
                    id={`deadline-node-${node.id}`}
                    type="datetime-local"
                    step="1"
                    min={start || undefined}
                    value={nodeDates[node.id] ?? ""}
                    onChange={(event) => {
                      setNodeDates((current) => ({ ...current, [node.id]: event.target.value }));
                      setSaved(false);
                    }}
                    className={inputStyle}
                  />

                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    {hasCustom ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-primary-700 dark:text-primary-300">
                        <Clock3 className="h-3 w-3" /> Hạn riêng: {formatDisplayDate(nodeDates[node.id])}
                      </span>
                    ) : (
                      <span className="text-[var(--foreground-subtle)] truncate">
                        Mặc định: {deadline ? formatDisplayDate(deadline) : "Không có hạn chót"}
                      </span>
                    )}
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                        hasCustom
                          ? "bg-primary-100 text-primary-800 dark:bg-primary-900/60 dark:text-primary-200"
                          : "bg-[var(--surface-muted)] text-[var(--foreground-muted)]"
                      }`}
                    >
                      {hasCustom ? "Tùy chỉnh" : "Theo lộ trình"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Section 3: Activity Deadlines */}
        {items.length > 0 && (
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5">
              <div className="flex items-center gap-2">
                <Layers3 className="h-4 w-4 text-purple-600" />
                <h4 className="text-sm font-bold text-[var(--foreground)]">Hạn chót theo hoạt động (Activity Deadlines)</h4>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 font-semibold dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800">
                  {items.length} hoạt động
                </span>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {items.map((item, index) => {
                const parentNode = nodes.find((node) => node.id === item.nodeId);
                const parentLabel = parentNode?.label || "Roadmap";
                const hasCustom = !!activityDates[item.logicalActivityId];
                const effectiveFallback = (parentNode && nodeDates[parentNode.id]) || deadline;
                const typeBadge =
                  item.assetType === "QUIZ"
                    ? {
                        bg: "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300",
                        icon: HelpCircle,
                        label: "Quiz",
                      }
                    : item.assetType === "ASSIGNMENT"
                    ? {
                        bg: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300",
                        icon: FileText,
                        label: "Bài tập",
                      }
                    : {
                        bg: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300",
                        icon: Layers3,
                        label: "Flashcard",
                      };
                const IconComp = typeBadge.icon;

                return (
                  <div
                    key={item.logicalActivityId}
                    className={`rounded-xl border p-3.5 transition-all shadow-2xs ${
                      hasCustom
                        ? "border-purple-300 bg-purple-50/20 dark:border-purple-800 dark:bg-purple-950/20"
                        : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 mb-1">
                          <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold border ${typeBadge.bg}`}>
                            <IconComp className="h-3 w-3" /> {typeBadge.label}
                          </span>
                          <span className="text-[11px] text-[var(--foreground-muted)] truncate">
                            {parentLabel}
                          </span>
                        </div>
                        <label
                          htmlFor={`activity-deadline-${item.logicalActivityId}`}
                          className="block text-sm font-bold text-[var(--foreground)] truncate cursor-pointer"
                          title={`Activity deadline: ${item.title || item.assetType} · ${parentLabel} (${index + 1})`}
                        >
                          Activity deadline: {item.title || item.assetType} · {parentLabel} ({index + 1})
                        </label>
                      </div>
                      {hasCustom && (
                        <button
                          type="button"
                          onClick={() => {
                            setActivityDates((current) => ({ ...current, [item.logicalActivityId]: "" }));
                            setSaved(false);
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-red-600 hover:text-red-700 hover:underline flex-shrink-0 cursor-pointer"
                        >
                          <X className="h-3 w-3" /> Xóa hạn
                        </button>
                      )}
                    </div>

                    <input
                      id={`activity-deadline-${item.logicalActivityId}`}
                      type="datetime-local"
                      step="1"
                      min={start || undefined}
                      value={activityDates[item.logicalActivityId] ?? ""}
                      onChange={(event) => {
                        setActivityDates((current) => ({ ...current, [item.logicalActivityId]: event.target.value }));
                        setSaved(false);
                      }}
                      className={inputStyle}
                    />

                    <div className="mt-2 flex items-center justify-between text-[11px]">
                      {hasCustom ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-purple-700 dark:text-purple-300">
                          <Clock3 className="h-3 w-3" /> Hạn riêng: {formatDisplayDate(activityDates[item.logicalActivityId])}
                        </span>
                      ) : (
                        <span className="text-[var(--foreground-subtle)] truncate">
                          Kế thừa: {effectiveFallback ? formatDisplayDate(effectiveFallback) : "Không có hạn chót"}
                        </span>
                      )}
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                          hasCustom
                            ? "bg-purple-100 text-purple-800 dark:bg-purple-900/60 dark:text-purple-200"
                            : "bg-[var(--surface-muted)] text-[var(--foreground-muted)]"
                        }`}
                      >
                        {hasCustom ? "Hạn riêng" : "Kế thừa"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Removed nodes overrides */}
        {removedNodes.map((key) => (
          <div key={key} className="rounded-xl border border-amber-300 bg-amber-50/70 p-3.5 dark:border-amber-900/60 dark:bg-amber-950/30">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="space-y-1.5 flex-1">
                <label htmlFor={`removed-node-${key}`} className="block text-sm font-semibold text-amber-900 dark:text-amber-200 cursor-pointer">
                  Deadline for a removed topic
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id={`removed-node-${key}`}
                    type="datetime-local"
                    step="1"
                    value={nodeDates[key]}
                    onChange={(event) => setNodeDates((current) => ({ ...current, [key]: event.target.value }))}
                    className={inputStyle}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setNodeDates((current) => {
                        const copy = { ...current };
                        delete copy[key];
                        return copy;
                      })
                    }
                    className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:bg-amber-900 dark:text-amber-100 flex-shrink-0 cursor-pointer"
                  >
                    Xóa override
                  </button>
                </div>
                <span className="block text-xs text-amber-700 dark:text-amber-400">
                  Clear this override before saving; the topic is no longer in Published.
                </span>
              </div>
            </div>
          </div>
        ))}

        {/* Removed activities overrides */}
        {removedActivities.map((key) => (
          <div key={key} className="rounded-xl border border-amber-300 bg-amber-50/70 p-3.5 dark:border-amber-900/60 dark:bg-amber-950/30">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="space-y-1.5 flex-1">
                <label htmlFor={`removed-act-${key}`} className="block text-sm font-semibold text-amber-900 dark:text-amber-200 cursor-pointer">
                  Deadline for a removed activity
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id={`removed-act-${key}`}
                    type="datetime-local"
                    step="1"
                    value={activityDates[key]}
                    onChange={(event) => {
                      setActivityDates((current) => ({ ...current, [key]: event.target.value }));
                      setSaved(false);
                    }}
                    className={inputStyle}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setActivityDates((current) => {
                        const copy = { ...current };
                        delete copy[key];
                        return copy;
                      })
                    }
                    className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:bg-amber-900 dark:text-amber-100 flex-shrink-0 cursor-pointer"
                  >
                    Xóa override
                  </button>
                </div>
                <span className="block text-xs text-amber-700 dark:text-amber-400">
                  Clear this override before saving; the activity is no longer in Published.
                </span>
              </div>
            </div>
          </div>
        ))}
      </fieldset>

      {/* Feedback status and errors */}
      {(loadError || error) && (
        <div className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          <CircleAlert className="h-5 w-5 flex-shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
          <p role="alert" className="text-sm font-medium">
            <span>{loadError || error}</span> <button type="button" onClick={() => setReload((value) => value + 1)} className="font-semibold underline hover:text-red-900 dark:hover:text-red-100 cursor-pointer">Reload topics</button>
          </p>
        </div>
      )}

      {saved && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CircleCheck className="h-5 w-5 flex-shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <p role="status" className="font-semibold">Schedule saved.</p>
        </div>
      )}

      {requirementsSaved && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CircleCheck className="h-5 w-5 flex-shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <p role="status" className="font-semibold">Requirements saved.</p>
        </div>
      )}

      {/* Submit button */}
      <div className="flex items-center gap-3 pt-1">
        <button
          type="submit"
          disabled={busy || loading || !!loadError}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-700 px-6 py-2.5 font-semibold text-white shadow-xs transition-colors hover:bg-primary-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {busy ? (
            <>
              <LoaderCircle className="h-4 w-4 animate-spin" />
              <span>Saving…</span>
            </>
          ) : (
            <>
              <CalendarCheck className="h-4 w-4" />
              <span>Save schedule</span>
            </>
          )}
        </button>
      </div>

      {/* Learning requirements section */}
      {items.length > 0 && (
        <fieldset disabled={busy || loading || !!loadError} className="space-y-4 border-t border-[var(--border)] pt-5">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <legend className="text-base font-bold text-[var(--foreground)]">Learning requirements</legend>
              <p className="text-xs text-[var(--foreground-muted)]">
                Đánh dấu các hoạt động bắt buộc học sinh phải hoàn thành trong lộ trình này.
              </p>
            </div>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 border border-primary-200 font-semibold dark:bg-primary-950 dark:text-primary-300 dark:border-primary-800 self-start sm:self-auto">
              {items.filter((item) => required[item.logicalActivityId] ?? item.required).length} / {items.length} bắt buộc
            </span>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {items.map((item, index) => {
              const isReq = required[item.logicalActivityId] ?? item.required;
              const parentNode = nodes.find((node) => node.id === item.nodeId);
              return (
                <label
                  key={item.logicalActivityId}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 text-sm transition-all cursor-pointer ${
                    isReq
                      ? "border-primary-300 bg-primary-50/30 text-[var(--foreground)] dark:border-primary-800 dark:bg-primary-950/20"
                      : "border-[var(--border)] bg-[var(--surface)] text-[var(--foreground-muted)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={isReq}
                      onChange={(event) =>
                        setRequired((current) => ({ ...current, [item.logicalActivityId]: event.target.checked }))
                      }
                      className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500 cursor-pointer"
                    />
                    <div className="min-w-0">
                      <span className="block truncate font-semibold text-[var(--foreground)]">
                        Required: {item.title || item.assetType} ({index + 1})
                      </span>
                      {parentNode && (
                        <span className="block text-[11px] text-[var(--foreground-subtle)] truncate">
                          Chủ đề: {parentNode.label}
                        </span>
                      )}
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-md flex-shrink-0 ${
                      isReq
                        ? "bg-primary-100 text-primary-800 dark:bg-primary-900/70 dark:text-primary-200"
                        : "bg-[var(--surface-muted)] text-[var(--foreground-muted)]"
                    }`}
                  >
                    {isReq ? "Bắt buộc" : "Tùy chọn"}
                  </span>
                </label>
              );
            })}
          </div>

          <div>
            <button
              type="button"
              onClick={() => void saveRequirements()}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--foreground)] shadow-2xs hover:bg-[var(--surface-muted)] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600 disabled:opacity-50 cursor-pointer"
            >
              <Check className="h-4 w-4 text-primary-600" />
              <span>Save requirements</span>
            </button>
          </div>
        </fieldset>
      )}
    </form>
  );
}
