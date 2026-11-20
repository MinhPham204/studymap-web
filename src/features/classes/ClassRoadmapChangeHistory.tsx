import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { classroomService, classError, type ClassRoadmapChange } from "./class.service";

type Props = { classId: string; allocationId: string; roadmapId: string; audience: "teacher" | "student" };

export default function ClassRoadmapChangeHistory({ classId, allocationId, roadmapId, audience }: Props) {
  const [events, setEvents] = useState<ClassRoadmapChange[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    classroomService.changeHistory(classId, allocationId, audience).then((items) => { if (active) setEvents(items); })
      .catch((cause: unknown) => { if (active) setError(classError(cause)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [classId, allocationId, audience, attempt]);

  return <details className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
    <summary className="cursor-pointer text-sm font-semibold">Roadmap change history ({events.length})</summary>
    {loading && <p role="status" className="mt-2 text-sm">Loading roadmap updates…</p>}
    {error && <p role="alert" className="mt-2 text-sm text-red-700">{error} <button type="button" onClick={() => setAttempt(n => n + 1)} className="underline">Retry updates</button></p>}
    {!loading && !error && !events.length && <p className="mt-2 text-sm text-[var(--foreground-muted)]">No Published updates recorded for this class allocation.</p>}
    {events.length > 0 && <ol className="mt-2 space-y-2">{events.map((event) => <li key={event.eventId} className="rounded-lg bg-gray-50 p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2"><time dateTime={event.createdAt} className="text-gray-700">{new Date(event.createdAt).toLocaleString()}</time><span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs">Notification {event.deliveryStatus.toLowerCase()}</span></div>
      <ul className="mt-1 list-inside list-disc">{(event.changes.length ? event.changes : [{ type: "ROADMAP_UPDATED" }]).map((change, index) => <li key={`${event.eventId}-${index}`}>{change.titleAfter ? `${change.type.replaceAll("_", " ")}: ${change.titleAfter}` : change.titleBefore ? `${change.type.replaceAll("_", " ")}: ${change.titleBefore}` : "Roadmap updated; details are unavailable for this older change."}</li>)}</ul>
      <Link className="mt-2 inline-block font-medium text-blue-600 underline" to={`/roadmap/${encodeURIComponent(roadmapId)}?classId=${encodeURIComponent(classId)}&allocationId=${encodeURIComponent(allocationId)}`}>Open current class roadmap</Link>
    </li>)}</ol>}
  </details>;
}
