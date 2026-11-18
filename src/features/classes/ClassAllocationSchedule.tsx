import { useEffect, useState } from "react";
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
const inputStyle = "mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 text-[var(--foreground)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600 disabled:opacity-50";

export default function ClassAllocationSchedule({ allocation, owner, onSaved }: {
  allocation: ClassRoadmapAllocation; owner: boolean; onSaved: (value: ClassRoadmapAllocation) => void;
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
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(owner);
  const [reload, setReload] = useState(0);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  useEffect(() => {
    if (!owner) return;
    let active = true;
    setLoading(true);
    Promise.all([RoadmapService.getCurrentPublishedRoadmap(allocation.roadmapId), classroomService.learningItems(allocation.classId, allocation.allocationId)]).then(([response, activities]) => {
      if (!response.result) throw new Error("Published topics could not be loaded.");
      if (active) { setNodes((response.result.nodes ?? []).map(node => ({ id: node.nodeId, label: node.label || "Untitled topic" }))); setItems(activities); setError(""); }
    }).catch(e => { if (active) setError(classError(e)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [allocation.roadmapId, allocation.classId, allocation.allocationId, owner, reload]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy || loading) return;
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
    if (busy || loading) return;
    setBusy(true); setError(""); setSaved(false); setRequirementsSaved(false);
    try {
      const result = await classroomService.setRequirements(allocation.classId, allocation.allocationId, items.map(item => ({
        logicalActivityId: item.logicalActivityId, assetType: item.assetType, assetId: item.assetId,
        required: required[item.logicalActivityId] ?? item.required,
      })));
      onSaved(result); setRequirementsSaved(true);
    } catch (e) { setError(classError(e)); }
    finally { setBusy(false); }
  }

  if (!owner) return <section aria-label="Learning schedule" className="space-y-2 text-sm text-[var(--foreground-muted)]">
    <p>Start: {allocation.startAt ? new Date(allocation.startAt).toLocaleString() : "Available now"}</p>
    <p>Deadline: {allocation.deadlineAt ? new Date(allocation.deadlineAt).toLocaleString() : "No deadline"}</p>
    <p>Time zone: {zone}. Topic deadlines override the allocation deadline; activity deadlines override topic deadlines.</p>
  </section>;

  const removedNodes = Object.keys(nodeDates).filter(key => !nodes.some(node => node.id === key));
  const removedActivities = Object.keys(activityDates).filter(key => !items.some(item => item.logicalActivityId === key));
  return <form aria-label="Allocation schedule" onSubmit={save} className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-[var(--foreground)]">
    <h3 className="font-semibold">Learning schedule</h3>
    <p className="text-sm text-[var(--foreground-muted)]">Time zone: {zone}. Leave a date empty to remove it. Activity deadlines override topic deadlines; a topic without its own deadline uses the allocation deadline.</p>
    {loading && <p role="status">Loading Published topics…</p>}
    <fieldset disabled={busy || loading} className="grid gap-3 sm:grid-cols-2">
      <label>Start date<input type="datetime-local" step="1" value={start} onChange={event => { setStart(event.target.value); setSaved(false); }} className={inputStyle}/></label>
      <label>Allocation deadline<input type="datetime-local" step="1" value={deadline} min={start || undefined} onChange={event => { setDeadline(event.target.value); setSaved(false); }} className={inputStyle}/></label>
      {nodes.map(node => <label key={node.id}>Deadline: {node.label}<input type="datetime-local" step="1" min={start || undefined} value={nodeDates[node.id] ?? ""} onChange={event => { setNodeDates(current => ({ ...current, [node.id]: event.target.value })); setSaved(false); }} className={inputStyle}/></label>)}
      {items.map((item, index) => <label key={item.logicalActivityId}>Activity deadline: {item.title || item.assetType} · {nodes.find(node => node.id === item.nodeId)?.label || "Roadmap"} ({index + 1})<input type="datetime-local" step="1" min={start || undefined} value={activityDates[item.logicalActivityId] ?? ""} onChange={event => { setActivityDates(current => ({ ...current, [item.logicalActivityId]: event.target.value })); setSaved(false); }} className={inputStyle}/></label>)}
      {removedNodes.map(key => <label key={key}>Deadline for a removed topic<input type="datetime-local" step="1" value={nodeDates[key]} onChange={event => setNodeDates(current => ({ ...current, [key]: event.target.value }))} className={inputStyle}/><span className="text-sm">Clear this override before saving; the topic is no longer in Published.</span></label>)}
      {removedActivities.map(key => <label key={key}>Deadline for a removed activity<input type="datetime-local" step="1" value={activityDates[key]} onChange={event => { setActivityDates(current => ({ ...current, [key]: event.target.value })); setSaved(false); }} className={inputStyle}/><span className="text-sm">Clear this override before saving; the activity is no longer in Published.</span></label>)}
    </fieldset>
    {error && <p role="alert">{error} <button type="button" onClick={() => setReload(value => value + 1)} className="underline">Reload topics</button></p>}
    {saved && <p role="status">Schedule saved.</p>}
    {requirementsSaved && <p role="status">Requirements saved.</p>}
    <button type="submit" disabled={busy || loading} className="rounded-lg bg-primary-700 px-4 py-2 font-semibold text-white hover:bg-primary-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:opacity-50">{busy ? "Saving…" : "Save schedule"}</button>
    {items.length > 0 && <fieldset disabled={busy || loading} className="space-y-2 border-t border-[var(--border)] pt-3"><legend className="font-semibold">Learning requirements</legend>{items.map((item, index) => <label key={item.logicalActivityId} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={required[item.logicalActivityId] ?? item.required} onChange={event => setRequired(current => ({ ...current, [item.logicalActivityId]: event.target.checked }))}/>Required: {item.title || item.assetType} ({index + 1})</label>)}<button type="button" onClick={() => void saveRequirements()} className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600">Save requirements</button></fieldset>}
  </form>;
}
