import { useEffect, useState } from "react";
import { classError, classroomService, type ActivityResultHistoryItem, type RedoRequirement } from "./class.service";

type Props = { classId: string; allocationId: string; roadmapId: string; audience: "teacher" | "student" };

// Existing requirements remain readable; creation is deliberately absent from this tab.
export default function ClassRedoRequirementsPanel({ classId, allocationId, audience }: Props) {
  const [items, setItems] = useState<RedoRequirement[]>([]);
  const [history, setHistory] = useState<Record<string, ActivityResultHistoryItem[]>>({});
  const [historyErrors, setHistoryErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setHistoryErrors([]);
    classroomService.redoRequirements(classId, allocationId, audience).then(async rows => {
      const failures: string[] = [];
      const pairs = await Promise.all(rows.map(async row => {
        const key = row.logicalActivityId + ":" + row.studentId;
        try { return [key, await classroomService.activityResultHistory(classId, allocationId, row.logicalActivityId, audience, row.studentId)] as const; }
        catch { failures.push(key); return [key, []] as const; }
      }));
      if (active) { setItems(rows); setHistory(Object.fromEntries(pairs)); setHistoryErrors(failures); }
    }).catch(cause => { if (active) setError(classError(cause)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [classId, allocationId, audience, attempt]);
  if (!loading && !error && !items.length) return null;
  return <details className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
    <summary className="cursor-pointer font-semibold">Existing redo requests {items.length > 0 && "(" + items.length + ")"}</summary>
    <p className="mt-3 text-sm text-[var(--foreground-muted)]">Previously issued requests are kept here with their submission history.</p>
    {loading && <p role="status" className="mt-3 text-sm">Loading existing requests…</p>}
    {error && <p role="alert" className="mt-3 text-sm">{error} <button type="button" onClick={() => setAttempt(n => n + 1)} className="underline">Retry requests</button></p>}
    <ul className="mt-3 divide-y divide-[var(--border)]">{items.map(item => {
      const key = item.logicalActivityId + ":" + item.studentId;
      return <li key={item.id} className="space-y-2 py-3 text-sm">
        <p className="font-semibold">{item.assetType} · {item.status === "PENDING" ? "Redo required" : "Redo completed"}</p>
        <p className="wrap-anywhere text-[var(--foreground-muted)]">{item.reason}</p>
        <div className="space-y-1 rounded-lg bg-[var(--surface-muted)] p-3">
          <p className="font-medium">Submission history</p>
          {historyErrors.includes(key) ? <p>Unable to load submission history. <button type="button" onClick={() => setAttempt(n => n + 1)} className="underline">Retry history</button></p>
            : !(history[key] ?? []).length ? <p className="text-[var(--foreground-muted)]">No linked submissions available.</p>
            : history[key].map(result => <p key={result.resultId} className="wrap-anywhere text-[var(--foreground-muted)]">{result.title || result.assetType}{result.round ? " · Attempt " + result.round : ""} · {result.status || "Recorded"}{result.score != null ? " · Score " + result.score : ""}{result.recordedAt ? " · " + new Date(result.recordedAt).toLocaleString() : ""}</p>)}
        </div>
      </li>;
    })}</ul>
  </details>;
}
