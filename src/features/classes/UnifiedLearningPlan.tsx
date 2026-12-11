import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  ChevronDown,
  ClipboardCheck,
  FileText,
  Layers,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import axios from "../../service/axios-instance";
import { storageService } from "../../service/storage.service";
import type { Resource } from "../../types/Node";
import type { RoadmapPublishedResponse } from "../../types/dto/roadmap.dto";
import { classroomService, classError, type AllocationActivity, type ClassRoadmapAllocation } from "./class.service";
import ClassActivityPlacementPanel from "./ClassActivityPlacementPanel";

type Config = { type: "CONTENT" | "PUBLISHED_RESOURCE" | "CLASS_RESOURCE"; nodeId: string | null; itemId: string | null; deadlineAt: string | null; required: boolean | null };
type Placement = { id: string; scope: "ROADMAP" | "NODE"; nodeId: string | null; resource: Resource };
type Props = { allocation: ClassRoadmapAllocation; owner: boolean; onSaved: (value: ClassRoadmapAllocation) => void };

const dateInput = (s?: string | null) => s ? new Date(new Date(s).getTime() - new Date(s).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "";
const dateValue = (s: string) => s ? new Date(s).toISOString() : null;
const shortDateFormatter = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
const formatShortDate = (s?: string | null) => {
  if (!s) return "No deadline";
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? "No deadline" : shortDateFormatter.format(d);
};

function activityIcon(assetType: string) {
  if (assetType === "FLASHCARD") return <Layers className="shrink-0 text-[var(--primary)]" size={16} aria-hidden="true" />;
  if (assetType === "QUIZ" || assetType === "ASSIGNMENT") return <ClipboardCheck className="shrink-0 text-[var(--primary)]" size={16} aria-hidden="true" />;
  return <BookOpen className="shrink-0 text-[var(--primary)]" size={16} aria-hidden="true" />;
}

export default function UnifiedLearningPlan({ allocation, owner, onSaved }: Props) {
  const { classId, allocationId, roadmapId } = allocation;
  const base = `/roadmap/api/classes/${encodeURIComponent(classId)}/allocations/${encodeURIComponent(allocationId)}`;
  const [published, setPublished] = useState<RoadmapPublishedResponse | null>(null);
  const [activities, setActivities] = useState<AllocationActivity[]>([]);
  const [resources, setResources] = useState<Placement[]>([]);
  const [configs, setConfigs] = useState<Config[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState<string | null>(null);
  const [addingActivity, setAddingActivity] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    try {
      const [p, a, r, c] = await Promise.all([
        classroomService.publishedAllocation(classId, allocationId),
        classroomService.learningItems(classId, allocationId),
        axios.get(`${base}/resources`),
        axios.get(`${base}/item-configs`),
      ]);
      setPublished(p.published);
      setActivities(a);
      setResources((r as unknown as { result: Placement[] }).result ?? []);
      setConfigs((c as unknown as { result: Config[] }).result ?? []);
      setError("");
    } catch (e) {
      setError(classError(e));
    } finally {
      setLoading(false);
    }
  }, [classId, allocationId, base]);

  useEffect(() => { void load(); }, [load]);

  const schedule = async (nodeId: string | null, logicalId: string | null, value: string) => {
    const nodes = { ...(allocation.nodeDeadlines ?? {}) };
    const dates = { ...(allocation.activityDeadlines ?? {}) };
    const target = logicalId ? dates : nodes;
    const key = logicalId || nodeId;
    if (key) {
      if (value) target[key] = dateValue(value)!;
      else delete target[key];
    }
    const result = await classroomService.setSchedule(classId, allocationId, {
      startAt: allocation.startAt ?? null,
      deadlineAt: key ? allocation.deadlineAt ?? null : dateValue(value),
      nodeDeadlines: nodes,
      activityDeadlines: dates,
    });
    onSaved(result);
    await load();
  };

  const setConfig = async (config: Config) => {
    await axios.put(`${base}/item-configs`, config);
    await load();
  };

  const change = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(classError(e));
    } finally {
      setBusy(false);
    }
  };

  const input = (value: string | null | undefined, save: (v: string) => Promise<void>, inherited?: string | null) => {
    if (!owner) {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs text-[var(--foreground-muted)]">
          <CalendarClock size={13} aria-hidden="true" />
          {value ? formatShortDate(value) : inherited ? `${formatShortDate(inherited)} · Inherited` : "No deadline"}
        </span>
      );
    }
    const isLater = Boolean(value && inherited && new Date(value) > new Date(inherited));
    const displayedValue = value ?? inherited ?? null;
    return (
      <div className="flex w-full flex-col items-start gap-1">
        <input
          aria-label="Deadline"
          type="datetime-local"
          defaultValue={dateInput(displayedValue)}
          key={`${value ?? "empty"}-${inherited ?? "none"}`}
          disabled={busy}
          onBlur={e => {
            if (e.target.value !== dateInput(displayedValue)) void change(() => save(e.target.value));
          }}
          className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none transition-colors focus:border-[var(--primary)] focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:opacity-50 ${
            !value && inherited
              ? "border-[var(--border)] bg-[var(--surface-muted)]/60 text-[var(--foreground-muted)]"
              : "border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)]"
          }`}
        />
        {!value && (
          <small className="text-[11px] text-[var(--foreground-muted)]">
            {inherited ? `Inherited: ${formatShortDate(inherited)}` : "No deadline"}
          </small>
        )}
        {isLater && (
          <small className="inline-flex items-center gap-1 rounded bg-warning-500/10 px-1.5 py-0.5 text-[11px] font-semibold text-warning-600 dark:text-warning-500">
            <AlertTriangle size={11} aria-hidden="true" />
            Later than parent deadline
          </small>
        )}
      </div>
    );
  };

  const selectClass = (isRequired: boolean) =>
    `rounded-lg border px-2.5 py-1.5 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:opacity-50 ${
      isRequired
        ? "border-[var(--primary)]/40 bg-[var(--primary)]/10 text-[var(--accent)]"
        : "border-[var(--border)] bg-[var(--surface)] text-[var(--foreground-muted)]"
    }`;

  const rowClass = "flex flex-col gap-3 px-4 py-3 transition-colors hover:bg-[var(--surface-muted)]/40 sm:px-5 lg:flex-row lg:items-center lg:justify-between";
  const rightControlsClass = "flex flex-wrap items-center gap-2.5 lg:grid lg:w-[348px] lg:shrink-0 lg:grid-cols-[112px_224px] lg:items-start lg:gap-3";

  const resourceRow = (resource: Resource, type: Config["type"], nodeId: string | null, itemId: string, inherited: string | null) => {
    const config = configOf(type, nodeId, itemId);
    const current: Config = config ?? { type, nodeId, itemId, deadlineAt: null, required: null };
    const isRequired = Boolean(current.required ?? resource.required ?? false);
    return (
      <div key={`${type}-${itemId}`} className={rowClass}>
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <FileText size={16} className="shrink-0 text-[var(--primary)]" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[var(--foreground)]">{resource.title}</p>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--foreground-muted)]">
              <span>{type === "CLASS_RESOURCE" ? "Class only" : "Published"} resource</span>
              {owner && type === "CLASS_RESOURCE" && (
                <button
                  type="button"
                  onClick={() => void change(async () => { await axios.delete(`${base}/resources/${encodeURIComponent(itemId)}`); await load(); })}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold text-danger-600 transition-colors hover:bg-danger-500/10 dark:text-danger-500"
                >
                  <Trash2 size={11} aria-hidden="true" />
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>
        <div className={rightControlsClass}>
          <div>
            {owner ? (
              <select
                aria-label={`Requirement: ${resource.title}`}
                value={String(isRequired)}
                disabled={busy}
                onChange={e => void change(() => setConfig({ ...current, required: e.target.value === "true" }))}
                className={`w-full ${selectClass(isRequired)}`}
              >
                <option value="true" disabled={!nodeId || !resource.fileId}>Required</option>
                <option value="false">Optional</option>
              </select>
            ) : (
              <span className={`inline-flex w-full justify-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${isRequired ? "border-[var(--primary)]/30 bg-[var(--primary)]/10 text-[var(--accent)]" : "border-[var(--border)] bg-[var(--surface)] text-[var(--foreground-muted)]"}`}>
                {isRequired ? "Required" : "Optional"}
              </span>
            )}
          </div>
          <div>{input(current.deadlineAt, v => setConfig({ ...current, deadlineAt: dateValue(v) }), inherited)}</div>
        </div>
      </div>
    );
  };

  const addResource = async () => {
    if (!adding || !title.trim()) return;
    let fileId: string | undefined;
    let kind = "REFERENCE";
    if (file) {
      const uploaded = await storageService.upload(file, title, roadmapId, "NODE_RESOURCE");
      fileId = uploaded.result?.fileId;
      if (!fileId) throw new Error("Upload failed");
      kind = file.type === "application/pdf" ? "PDF" : file.type.startsWith("video/") ? "VIDEO" : file.type.startsWith("image/") ? "IMAGE" : "DOCX";
    }
    await axios.post(`${base}/resources`, {
      scope: adding === "ROADMAP" ? "ROADMAP" : "NODE",
      nodeId: adding === "ROADMAP" ? null : adding,
      resource: { title, url: file ? null : url, fileId, kind, purpose: "REFERENCE", required: false, order: 0 },
    });
    setAdding(null);
    setTitle("");
    setUrl("");
    setFile(null);
    await load();
  };

  const configOf = (type: Config["type"], nodeId: string | null, itemId: string | null) =>
    configs.find(c => c.type === type && c.nodeId === nodeId && c.itemId === itemId);

  const activityRows = (nodeId: string | null) =>
    activities.filter(a => (a.nodeId ?? null) === nodeId).map(a => (
      <div key={a.logicalActivityId} className={rowClass}>
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          {activityIcon(a.assetType)}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[var(--foreground)]">{a.assetType} · {a.title}</p>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--foreground-muted)]">
              <span>{a.placementId ? "Class only" : "Published"}</span>
              {owner && a.placementId && (a.assetType === "QUIZ" || (a.assetType === "FLASHCARD" && !nodeId)) && (
                <button
                  type="button"
                  onClick={() => void change(async () => { await classroomService.removePlacement(classId, allocationId, a.placementId!); await load(); })}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold text-danger-600 transition-colors hover:bg-danger-500/10 dark:text-danger-500"
                >
                  <Trash2 size={11} aria-hidden="true" />
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>
        <div className={rightControlsClass}>
          <div>
            {owner ? (
              <select
                aria-label={`Requirement: ${a.title}`}
                value={String(a.required)}
                disabled={busy}
                onChange={e => void change(async () => {
                  const requirements = activities.map(item => ({
                    logicalActivityId: item.logicalActivityId,
                    assetId: item.assetId,
                    assetType: item.assetType,
                    required: item.logicalActivityId === a.logicalActivityId ? e.target.value === "true" : item.required,
                  }));
                  onSaved(await classroomService.setRequirements(classId, allocationId, requirements));
                  await load();
                })}
                className={`w-full ${selectClass(Boolean(a.required))}`}
              >
                <option value="true">Required</option>
                <option value="false">Optional</option>
              </select>
            ) : (
              <span className={`inline-flex w-full justify-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${a.required ? "border-[var(--primary)]/30 bg-[var(--primary)]/10 text-[var(--accent)]" : "border-[var(--border)] bg-[var(--surface)] text-[var(--foreground-muted)]"}`}>
                {a.required ? "Required" : "Optional"}
              </span>
            )}
          </div>
          <div>
            {input(
              allocation.activityDeadlines?.[a.logicalActivityId],
              v => schedule(nodeId, a.logicalActivityId, v),
              nodeId ? allocation.nodeDeadlines?.[nodeId] || allocation.deadlineAt : allocation.deadlineAt,
            )}
          </div>
        </div>
      </div>
    ));

  const addButton = (scope: string) =>
    owner && (
      <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] bg-[var(--surface-muted)]/30 px-4 py-2.5 sm:px-5">
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--surface-muted)]"
          onClick={() => setAdding(scope)}
        >
          + Add resource
        </button>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--surface-muted)]"
          onClick={() => setAddingActivity(scope)}
        >
          + {scope === "ROADMAP" ? "Add activity" : "Add quiz"}
        </button>
      </div>
    );

  const lowerQuery = query.trim().toLocaleLowerCase();
  const visibleNodes = useMemo(() => {
    const nodes = published?.nodes ?? [];
    if (!lowerQuery) return nodes;
    return nodes.filter(node => {
      const nodeRes = (node.resources ?? []).map(r => r.title);
      const classRes = resources.filter(r => r.nodeId === node.nodeId).map(r => r.resource.title);
      const acts = activities.filter(a => a.nodeId === node.nodeId).map(a => a.title);
      return [node.label ?? "", node.content ?? "", ...nodeRes, ...classRes, ...acts].some(v => v.toLocaleLowerCase().includes(lowerQuery));
    });
  }, [activities, lowerQuery, published?.nodes, resources]);

  if (loading) return <p role="status" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--foreground-muted)]">Loading learning plan…</p>;

  const nodes = published?.nodes ?? [];
  const roadmapResources = resources.filter(r => r.scope === "ROADMAP");
  const roadmapActivities = activities.filter(a => !a.nodeId);

  return (
    <div className="space-y-4 text-[var(--foreground)]">
      {error && (
        <p role="alert" className="rounded-xl border border-danger-500/30 bg-danger-500/10 p-3 text-sm text-danger-600 dark:text-danger-500">
          {error} <button type="button" className="ml-2 font-semibold underline" onClick={() => void load()}>Retry</button>
        </p>
      )}

      {published && (
        <>
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--primary)]/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                    <Sparkles size={12} aria-hidden="true" />
                    Schedule &amp; Requirements
                  </span>
                  <span className="text-xs font-semibold text-[var(--foreground-muted)]">{published.name}</span>
                </div>
                <p className="mt-2 text-sm text-[var(--foreground-muted)]">
                  {nodes.length} {nodes.length === 1 ? "topic" : "topics"} · {activities.length} {activities.length === 1 ? "activity" : "activities"} · {resources.length} class {resources.length === 1 ? "resource" : "resources"}
                </p>
              </div>
              <div className="flex flex-col items-start gap-1 sm:items-end">
                <span className="text-xs font-semibold text-[var(--foreground-muted)]">Roadmap deadline</span>
                {input(allocation.deadlineAt, v => schedule(null, null, v))}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-[var(--border)] pt-3.5">
              <label className="relative min-w-52 flex-1">
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--foreground-muted)]" aria-hidden="true" />
                <span className="sr-only">Search topics and items</span>
                <input
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Search topics, resources, or activities…"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] py-2 pl-9 pr-8 text-xs outline-none transition-colors focus:border-[var(--primary)] focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setQuery("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--foreground-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                )}
              </label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setExpanded(Object.fromEntries(nodes.map(n => [n.nodeId, true])))}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[var(--accent)] transition-colors hover:bg-[var(--surface-muted)]"
                >
                  Expand all
                </button>
                <button
                  type="button"
                  onClick={() => setExpanded(Object.fromEntries(nodes.map(n => [n.nodeId, false])))}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[var(--accent)] transition-colors hover:bg-[var(--surface-muted)]"
                >
                  Collapse all
                </button>
              </div>
            </div>
          </section>

          {(roadmapResources.length > 0 || roadmapActivities.length > 0 || owner) && (
            <section className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-muted)]/60 px-4 py-3 sm:px-5">
                <div>
                  <h3 className="text-sm font-bold text-[var(--foreground)]">Course-wide items</h3>
                  <p className="text-xs text-[var(--foreground-muted)]">Resources and activities assigned to the whole roadmap</p>
                </div>
                <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--foreground-muted)]">Roadmap scope</span>
              </header>
              <div className="divide-y divide-[var(--border)]">
                {roadmapResources.map(r => resourceRow(r.resource, "CLASS_RESOURCE", null, r.id, allocation.deadlineAt ?? null))}
                {activityRows(null)}
              </div>
              {addButton("ROADMAP")}
            </section>
          )}

          <div className="space-y-3">
            {visibleNodes.map(node => {
              const publishedIndex = nodes.findIndex(n => n.nodeId === node.nodeId);
              const due = allocation.nodeDeadlines?.[node.nodeId] || allocation.deadlineAt || null;
              const content = configOf("CONTENT", node.nodeId, null);
              const publishedRes = (node.resources ?? []).filter(r => r.resourceId);
              const classRes = resources.filter(r => r.nodeId === node.nodeId);
              const nodeActs = activities.filter(a => a.nodeId === node.nodeId);
              const itemCount = (node.content ? 1 : 0) + publishedRes.length + classRes.length + nodeActs.length;
              const isOpen = expanded[node.nodeId] ?? true;

              return (
                <details
                  key={node.nodeId}
                  open={isOpen || Boolean(lowerQuery)}
                  onToggle={event => {
                    if (lowerQuery) return;
                    const open = event.currentTarget.open;
                    setExpanded(previous => previous[node.nodeId] === open ? previous : { ...previous, [node.nodeId]: open });
                  }}
                  className="group overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xs transition-colors"
                >
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-4 py-3.5 outline-none transition-colors hover:bg-[var(--surface-muted)]/60 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ring)] sm:px-5">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span className="grid size-8 shrink-0 place-items-center rounded-full border border-[var(--border-strong)] bg-[var(--surface-muted)] text-xs font-bold text-[var(--foreground)]">
                        {publishedIndex + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-[var(--foreground)] sm:text-base">{node.label || "Untitled topic"}</p>
                        <p className="mt-0.5 text-xs text-[var(--foreground-muted)]">
                          {itemCount} {itemCount === 1 ? "item" : "items"} · Due {formatShortDate(due)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3" onClick={e => e.stopPropagation()}>
                      {input(allocation.nodeDeadlines?.[node.nodeId], v => schedule(node.nodeId, null, v), allocation.deadlineAt)}
                      <ChevronDown size={17} aria-hidden="true" className="shrink-0 text-[var(--foreground-muted)] transition-transform duration-200 group-open:rotate-180" />
                    </div>
                  </summary>

                  <div className="border-t border-[var(--border)] bg-[var(--background)]/40">
                    <div className="divide-y divide-[var(--border)]">
                      {node.content && (
                        <div className={rowClass}>
                          <div className="flex min-w-48 flex-1 items-center gap-2.5">
                            <BookOpen size={16} className="shrink-0 text-[var(--primary)]" aria-hidden="true" />
                            <span className="text-sm font-semibold text-[var(--foreground)]">Learning Content · Published</span>
                          </div>
                          <div className={rightControlsClass}>
                            <div>
                              {owner ? (
                                <select
                                  aria-label={`Requirement: ${node.label || "Learning Content"}`}
                                  value={String(content?.required ?? true)}
                                  disabled={busy}
                                  onChange={e => void change(() => setConfig({ type: "CONTENT", nodeId: node.nodeId, itemId: null, deadlineAt: content?.deadlineAt ?? null, required: e.target.value === "true" }))}
                                  className={`w-full ${selectClass(Boolean(content?.required ?? true))}`}
                                >
                                  <option value="true">Required</option>
                                  <option value="false">Optional</option>
                                </select>
                              ) : (
                                <span className={`inline-flex w-full justify-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${(content?.required ?? true) ? "border-[var(--primary)]/30 bg-[var(--primary)]/10 text-[var(--accent)]" : "border-[var(--border)] bg-[var(--surface)] text-[var(--foreground-muted)]"}`}>
                                  {(content?.required ?? true) ? "Required" : "Optional"}
                                </span>
                              )}
                            </div>
                            <div>{input(content?.deadlineAt, v => setConfig({ type: "CONTENT", nodeId: node.nodeId, itemId: null, deadlineAt: dateValue(v), required: content?.required ?? null }), due)}</div>
                          </div>
                        </div>
                      )}
                      {publishedRes.map(r => resourceRow(r, "PUBLISHED_RESOURCE", node.nodeId, r.resourceId!, due))}
                      {classRes.map(r => resourceRow(r.resource, "CLASS_RESOURCE", node.nodeId, r.id, due))}
                      {activityRows(node.nodeId)}
                    </div>
                    {addButton(node.nodeId)}
                  </div>
                </details>
              );
            })}
            {visibleNodes.length === 0 && (
              <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-8 text-center">
                <p className="text-sm text-[var(--foreground-muted)]">No topics match your search.</p>
                {query && (
                  <button type="button" onClick={() => setQuery("")} className="mt-2 text-xs font-semibold text-[var(--accent)] underline">Clear search</button>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {adding && (
        <div role="dialog" aria-modal="true" aria-labelledby="add-resource-title" className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 backdrop-blur-[1px]">
          <div className="class-modal-origin-scale w-full max-w-md space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 id="add-resource-title" className="flex items-center gap-2 text-lg font-bold text-[var(--foreground)]">
                <Plus size={18} className="text-[var(--accent)]" aria-hidden="true" />
                Add resource
              </h3>
              <button type="button" onClick={() => setAdding(null)} aria-label="Close" className="rounded-lg p-1.5 text-[var(--foreground-muted)] hover:bg-[var(--surface-muted)]">
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--foreground-muted)]">Title</label>
                <input
                  placeholder="Title"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm outline-none focus:border-[var(--primary)] focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--foreground-muted)]">External URL</label>
                <input
                  placeholder="External URL"
                  value={url}
                  onChange={e => setUrl(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm outline-none focus:border-[var(--primary)] focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--foreground-muted)]">Or upload a file</label>
                <input
                  type="file"
                  onChange={e => setFile(e.target.files?.[0] ?? null)}
                  className="w-full rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--background)] p-2.5 text-xs text-[var(--foreground-muted)] file:mr-3 file:rounded-lg file:border-0 file:bg-[var(--primary)]/10 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[var(--accent)]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdding(null)}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy || !title || (!file && !url)}
                onClick={() => void change(addResource)}
                className="rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Add
              </button>
            </div>
          </div>
        </div>
      )}

      {addingActivity && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 overflow-auto bg-black/40 p-4 backdrop-blur-[1px] sm:p-6">
          <div className="class-modal-origin-scale mx-auto max-w-5xl rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl">
            <div className="mb-3 flex justify-end">
              <button
                type="button"
                onClick={() => { setAddingActivity(null); void load(); }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
              >
                <X size={14} aria-hidden="true" />
                Close
              </button>
            </div>
            <ClassActivityPlacementPanel
              classId={classId}
              allocationId={allocationId}
              roadmapId={roadmapId}
              allocation={allocation}
              initialNodeId={addingActivity === "ROADMAP" ? null : addingActivity}
              onPlacementChanged={() => void load()}
            />
          </div>
        </div>
      )}
    </div>
  );
}
