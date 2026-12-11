import { useEffect, useState } from "react";
import { CalendarDays, CheckCircle2, ChevronDown } from "lucide-react";
import { classroomService, classError, type ClassRoadmapAllocation, type AllocationActivity } from "./class.service";

function localInput(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 19);
}
function instant(value: string, original?: string | null) {
  return !value ? null : value === localInput(original) ? original! : new Date(value).toISOString();
}
function laterThan(child?: string | null, parent?: string | null) {
  return Boolean(child && parent && new Date(child).getTime() > new Date(parent).getTime());
}
const inputStyle = "mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 text-[var(--foreground)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600 disabled:opacity-50";

export default function ClassAllocationSchedule({ allocation, owner, onSaved, inventoryRevision = 0 }: {
  allocation: ClassRoadmapAllocation; owner: boolean; onSaved: (value: ClassRoadmapAllocation) => void; inventoryRevision?: number;
}) {
  const [start, setStart] = useState(() => localInput(allocation.startAt));
  const [deadline, setDeadline] = useState(() => localInput(allocation.deadlineAt));
  const [nodeDates, setNodeDates] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(allocation.nodeDeadlines ?? {}).map(([key, value]) => [key, localInput(value)])));
  const [nodes, setNodes] = useState<Array<{ id: string; label: string }>>([]);
  const [items, setItems] = useState<AllocationActivity[]>([]);
  const [activityDates, setActivityDates] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(allocation.activityDeadlines ?? {}).map(([key, value]) => [key, localInput(value)])));
  const [required, setRequired] = useState<Record<string, boolean>>(() => Object.fromEntries((allocation.requirements ?? []).map(item => [item.logicalActivityId, item.required])));
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [requirementsSaved, setRequirementsSaved] = useState(false);
  const [requirementsError, setRequirementsError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  useEffect(() => {
    let active = true;
    setLoading(true); setLoadError("");
    const publishedTopics = owner
      ? classroomService.publishedAllocation(allocation.classId, allocation.allocationId).then(response => {
        if (!response.published) throw new Error("Published topics could not be loaded for this class.");
        return (response.published.nodes ?? []).map(node => ({ id: node.nodeId, label: node.label || "Untitled topic" }));
      })
      : Promise.resolve([] as Array<{ id: string; label: string }>);
    Promise.all([publishedTopics, classroomService.learningItems(allocation.classId, allocation.allocationId)]).then(([topics, activities]) => {
      if (active) { setNodes(topics); setItems(activities); setError(""); }
    }).catch(e => { if (active) setLoadError(classError(e)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [allocation.roadmapId, allocation.classId, allocation.allocationId, owner, reload, inventoryRevision]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!owner || busy || loading || loadError) return;
    setBusy(true); setError(""); setSaved(false);
    try {
      const result = await classroomService.setSchedule(allocation.classId, allocation.allocationId, {
        startAt: instant(start, allocation.startAt), deadlineAt: instant(deadline, allocation.deadlineAt),
        nodeDeadlines: Object.fromEntries(Object.entries(nodeDates).filter(([, value]) => value).map(([key, value]) => [key, instant(value, allocation.nodeDeadlines?.[key])!])),
        activityDeadlines: Object.fromEntries(Object.entries(activityDates).filter(([, value]) => value).map(([key, value]) => [key, instant(value, allocation.activityDeadlines?.[key])!])),
      });
      onSaved(result); setSaved(true);
    } catch (e) { setError(classError(e)); }
    finally { setBusy(false); }
  }

  async function saveRequirements() {
    if (!owner || busy || loading || loadError) return;
    setBusy(true); setRequirementsError(""); setRequirementsSaved(false);
    try {
      const result = await classroomService.setRequirements(allocation.classId, allocation.allocationId, items.map(item => ({
        logicalActivityId: item.logicalActivityId, assetType: item.assetType, assetId: item.assetId,
        required: required[item.logicalActivityId] ?? item.required,
      })));
      onSaved(result); setRequirementsSaved(true);
    } catch (e) { setRequirementsError(classError(e)); }
    finally { setBusy(false); }
  }

  if (!owner) return <div className="space-y-4"><section aria-label="Learning schedule" className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm">
    <h3 className="flex items-center gap-2 font-bold"><CalendarDays size={20} aria-hidden="true" className="text-[var(--accent)]" />Schedule &amp; deadlines</h3>
    <p>Start: {allocation.startAt ? new Date(allocation.startAt).toLocaleString() : "Available now"}</p>
    <p>Deadline: {allocation.deadlineAt ? new Date(allocation.deadlineAt).toLocaleString() : "No deadline"}</p>
    <p>Time zone: {zone}. Nodes inherit the allocation deadline; activities inherit their node deadline or the allocation deadline.</p>
    {loading && <p role="status">Loading learning activities…</p>}
    {loadError && <p role="alert">{loadError} <button type="button" onClick={() => setReload(n => n + 1)} className="underline">Reload topics</button></p>}
    {!loading && !loadError && <ul className="divide-y divide-[var(--border)]">{items.map(item => <li key={item.logicalActivityId} className="flex flex-wrap justify-between gap-2 py-3"><span className="min-w-0 wrap-anywhere font-medium">{item.title || item.assetType}</span><span className="text-[var(--foreground-muted)]">Due: {item.effectiveDeadlineAt ? new Date(item.effectiveDeadlineAt).toLocaleString() : "No deadline"}</span></li>)}</ul>}
  </section><details className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
    <summary className="cursor-pointer font-bold">Learning requirements</summary>
    {loading ? <p role="status">Loading requirements…</p> : loadError ? <p>Requirements could not be loaded. Retry above.</p> : !items.length ? <p className="mt-3 text-[var(--foreground-muted)]">No learning activities yet.</p> : <ul className="mt-3 space-y-2">{items.map(item => <li key={item.logicalActivityId} className="flex items-center justify-between gap-3 rounded-lg bg-[var(--surface-muted)] p-3"><span className="min-w-0 wrap-anywhere">{item.title || item.assetType}</span><span className="rounded-full border border-[var(--border)] px-2 py-1 text-xs">{item.required ? "Required" : "Optional"}</span></li>)}</ul>}
  </details></div>;

  const removedNodes = Object.keys(nodeDates).filter(key => !nodes.some(node => node.id === key));
  const removedActivities = Object.keys(activityDates).filter(key => !items.some(item => item.logicalActivityId === key));
  return <div className="space-y-4"><details id="allocation-deadlines" open className="group rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)]">
    <summary className="flex cursor-pointer list-none items-center gap-2 p-4 font-bold"><CalendarDays size={20} aria-hidden="true" className="text-[var(--accent)]"/><span className="flex-1">Schedule &amp; deadlines</span><ChevronDown size={18} aria-hidden="true" className="group-open:rotate-180" /></summary>
    <form aria-label="Allocation schedule" onSubmit={save} className="space-y-4 border-t border-[var(--border)] p-4">
    <p className="text-sm text-[var(--foreground-muted)]">Time zone: {zone}. Leave a date empty to inherit. Nodes inherit the allocation deadline; activities inherit their node deadline or the allocation deadline.</p>
    {loading && <p role="status">Loading Published topics…</p>}
    {loadError && <p role="alert">{loadError} <button type="button" onClick={() => setReload(n => n + 1)} className="underline">Reload topics</button></p>}
    <fieldset disabled={busy || loading || !!loadError} className="grid min-w-0 gap-4 sm:grid-cols-2 [&>label]:min-w-0 [&>label]:text-sm [&>label]:font-medium">
      <label>Start date<input type="datetime-local" step="1" value={start} onChange={event => { setStart(event.target.value); setSaved(false); }} className={inputStyle}/></label>
      <label>Allocation deadline<input type="datetime-local" step="1" value={deadline} min={start || undefined} onChange={event => { setDeadline(event.target.value); setSaved(false); }} className={inputStyle}/></label>
      <p className="mt-2 text-sm font-bold sm:col-span-2">Topic deadlines ({nodes.length})</p>
      {nodes.map(node => { const parent = deadline; const current = nodeDates[node.id]; return <label key={node.id} className="grid items-center gap-2 border-b border-[var(--border)] pb-3 sm:col-span-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]"><span className="wrap-anywhere"><span className="block">{node.label}</span><span className="mt-1 block text-xs font-normal text-[var(--foreground-muted)]">{current ? "Custom deadline" : deadline ? "Inherited from roadmap" : "No deadline"}</span>{laterThan(current, parent) && <span className="mt-1 block text-xs font-medium text-amber-700">This node deadline is later than the allocation deadline.</span>}</span><input aria-label={`Deadline: ${node.label}`} type="datetime-local" step="1" min={start || undefined} value={current ?? ""} onChange={event => { setNodeDates(value => ({ ...value, [node.id]: event.target.value })); setSaved(false); }} className={inputStyle}/></label>; })}
      <details className="rounded-xl border border-[var(--border)] p-3 sm:col-span-2"><summary className="cursor-pointer text-sm font-semibold">Activity deadlines ({items.length})</summary><div className="mt-3 grid min-w-0 gap-3 sm:grid-cols-2">
      {items.map((item, index) => { const nodeDeadline = item.nodeId ? (nodeDates[item.nodeId] !== undefined ? nodeDates[item.nodeId] : localInput(allocation.nodeDeadlines?.[item.nodeId])) : ""; const parent = item.nodeId ? nodeDeadline || deadline : deadline; const current = activityDates[item.logicalActivityId]; return <label key={item.logicalActivityId} className="min-w-0 text-sm">{item.title || item.assetType} · {nodes.find(node => node.id === item.nodeId)?.label || "Roadmap"} ({index + 1})<span className="mt-1 block text-xs font-normal text-[var(--foreground-muted)]">{current ? "Custom deadline" : item.nodeId && nodeDeadline ? "Inherited from node" : deadline ? "Inherited from roadmap" : "No deadline"}</span>{laterThan(current, parent) && <span className="mt-1 block text-xs font-medium text-amber-700">This activity deadline is later than its parent deadline.</span>}<input aria-label={`Deadline: ${item.title || item.assetType}`} type="datetime-local" step="1" min={start || undefined} value={current ?? ""} onChange={event => { setActivityDates(value => ({ ...value, [item.logicalActivityId]: event.target.value })); setSaved(false); }} className={inputStyle}/></label>; })}
      {!items.length && <p className="text-sm text-[var(--foreground-muted)]">No activities to schedule.</p>}
      </div></details>
      {removedNodes.map(key => <label key={key}>Deadline for a removed topic<input type="datetime-local" step="1" value={nodeDates[key]} onChange={event => setNodeDates(current => ({ ...current, [key]: event.target.value }))} className={inputStyle}/><span className="text-sm">Clear this override before saving; the topic is no longer in Published.</span></label>)}
      {removedActivities.map(key => <label key={key}>Deadline for a removed activity<input type="datetime-local" step="1" value={activityDates[key]} onChange={event => { setActivityDates(current => ({ ...current, [key]: event.target.value })); setSaved(false); }} className={inputStyle}/><span className="text-sm">Clear this override before saving; the activity is no longer in Published.</span></label>)}
    </fieldset>
    {error && <p role="alert">{error} <button type="button" onClick={() => setReload(value => value + 1)} className="underline">Reload topics</button></p>}
    {saved && <p role="status">Schedule saved.</p>}
    <button type="submit" disabled={busy || loading || !!loadError} className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:opacity-50">{busy ? "Saving…" : "Save schedule"}</button>
  </form></details>
  <details className="group rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
    <summary className="flex cursor-pointer list-none items-center gap-2 font-bold"><CheckCircle2 size={20} aria-hidden="true" className="text-[var(--accent)]"/><span className="flex-1">Learning requirements</span><ChevronDown size={18} aria-hidden="true" className="group-open:rotate-180"/></summary>
    <p className="my-3 text-sm text-[var(--foreground-muted)]">Choose which activities are required for this allocation.</p>
    {requirementsError && <p role="alert">{requirementsError}</p>}
    {requirementsSaved && <p role="status">Requirements saved.</p>}
    {items.length > 0 ? <fieldset disabled={busy || loading || !!loadError} className="space-y-2">{items.map((item, index) => <label key={item.logicalActivityId} className="flex items-center gap-3 rounded-xl bg-[var(--surface-muted)] p-3 text-sm"><input type="checkbox" checked={required[item.logicalActivityId] ?? item.required} onChange={event => { setRequired(current => ({ ...current, [item.logicalActivityId]: event.target.checked })); setRequirementsSaved(false); }}/><span className="min-w-0 flex-1 wrap-anywhere">Required: {item.title || item.assetType} ({index + 1})</span><span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs">{(required[item.logicalActivityId] ?? item.required) ? "Required" : "Optional"}</span></label>)}<button type="button" onClick={() => void saveRequirements()} className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-[var(--accent)]">Save requirements</button></fieldset> : <p className="text-sm text-[var(--foreground-muted)]">{loading ? "Loading requirements…" : loadError ? "Requirements could not be loaded. Retry in Schedule & deadlines." : "No learning activities yet."}</p>}
  </details></div>;
}
