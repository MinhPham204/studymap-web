import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import DirectionalTabPanel from "../../components/Transitions/DirectionalTabPanel";
import { ArrowLeft, CheckCircle2, Circle, ClipboardList, History, LayoutDashboard, BookOpen } from "lucide-react";
import { classError, classroomService, type StudentLearningDetail as StudentDetailData } from "../../features/classes/class.service";

export default function StudentLearningDetail({ classId, studentId, allocationId }: { classId: string; studentId: string; allocationId?: string }) {
  const [detail, setDetail] = useState<StudentDetailData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState<"overview" | "roadmaps" | "submissions" | "activity">("overview");
  const [activityType, setActivityType] = useState("ALL");
  const [submissionStatus, setSubmissionStatus] = useState("ALL");
  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    (allocationId ? classroomService.studentLearning(classId, studentId, allocationId) : classroomService.studentLearning(classId, studentId))
      .then(value => { if (active) setDetail(value); })
      .catch(reason => { if (active) setError(classError(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [allocationId, classId, studentId]);

  const activityRows = useMemo(() => detail?.activityHistory.filter(row => activityType === "ALL" || row.type === activityType) ?? [], [detail, activityType]);
  const submissionRows = useMemo(() => detail?.submissions.filter(row => submissionStatus === "ALL"
    || (submissionStatus === "LATE" && row.late)
    || (submissionStatus === "MISSING" && row.missing)
    || (submissionStatus === "PENDING" && ["PENDING", "SUBMITTED"].includes(row.status))
    || (submissionStatus === "GRADED" && row.status === "GRADED")) ?? [], [detail, submissionStatus]);

  return <section className="space-y-5" aria-labelledby="student-detail-title">
    <Link to={`?section=students`} className="inline-flex items-center gap-2 rounded-lg text-sm font-semibold text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><ArrowLeft size={16} aria-hidden="true"/>All students</Link>
    {loading ? <p role="status" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">Loading student learning detail…</p>
      : error ? <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-800">{error}</div>
      : detail && <>
        <header className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"><p className="text-xs font-semibold uppercase tracking-wide text-[var(--foreground-muted)]">Student profile · class only</p><h2 id="student-detail-title" className="mt-1 text-2xl font-bold">{detail.studentName}</h2><p className="mt-1 text-sm text-[var(--foreground-muted)]">{allocationId ? "Progress and assignment history from this allocation." : "Progress and assignment history from the current class allocations."}</p></header>
        <nav aria-label="Student detail sections" className="flex gap-2 overflow-x-auto border-b border-[var(--border)]">
          {([
            ["overview", "Overview", LayoutDashboard], ["roadmaps", "Roadmaps", BookOpen],
            ["submissions", "Submissions", ClipboardList], ["activity", "Activity History", History],
          ] as const).map(([id, label, Icon]) => <button key={id} type="button" aria-current={section === id ? "page" : undefined} onClick={() => setSection(id)} className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ring)] ${section === id ? "border-primary-700 text-[var(--foreground)]" : "border-transparent text-[var(--foreground-muted)] hover:text-[var(--foreground)]"}`}><Icon size={17}/>{label}</button>)}
        </nav>
        <DirectionalTabPanel activeIndex={["overview", "roadmaps", "submissions", "activity"].indexOf(section)}>
        {section === "overview" && <div className="grid gap-3 sm:grid-cols-3">
          {[["Roadmaps", detail.roadmaps.length], ["Required nodes complete", detail.roadmaps.reduce((sum, roadmap) => sum + roadmap.completed, 0)], ["Recorded activities", detail.activityHistory.length + detail.submissions.length]].map(([label, value]) => <article key={label} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"><p className="text-sm text-[var(--foreground-muted)]">{label}</p><p className="mt-2 text-2xl font-bold">{value}</p></article>)}
        </div>}
        {(section === "overview" || section === "roadmaps") && <>
        <div className="grid gap-4 sm:grid-cols-2">
          {detail.roadmaps.map(roadmap => <article key={roadmap.allocationId} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="break-words font-bold">{roadmap.title}</h3><p className="mt-1 text-sm text-[var(--foreground-muted)]">{roadmap.completed} of {roadmap.total} required nodes complete</p></div><span className="shrink-0 rounded-full bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-semibold">{roadmap.total ? Math.round(roadmap.completed / roadmap.total * 100) : "—"}{roadmap.total ? "%" : ""}</span></div><ul className="mt-4 space-y-2 border-t border-[var(--border)] pt-3">{roadmap.nodes.map(node => <li key={node.nodeId} className="flex items-center gap-2 text-sm">{node.completed ? <CheckCircle2 size={16} className="text-emerald-600" aria-label="Complete"/> : <Circle size={16} className="text-[var(--foreground-muted)]" aria-label="Not complete"/>}<span>{node.label || "Untitled topic"}</span></li>)}</ul><Link to={`/classes/${encodeURIComponent(classId)}/roadmaps/${encodeURIComponent(roadmap.allocationId)}`} className="mt-4 inline-flex text-sm font-semibold text-[var(--accent)]">Open allocation</Link></article>)}
          {!detail.roadmaps.length && <p role="status" className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-sm text-[var(--foreground-muted)]">No current Published roadmaps are assigned to this student.</p>}
        </div>
        </>}
        {(section === "overview" || section === "submissions") && <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><ClipboardList size={18} className="text-[var(--accent)]" aria-hidden="true"/><h3 className="text-lg font-bold">Submissions</h3></div>{section === "submissions" && <label className="text-sm">Filter <select aria-label="Filter submissions" value={submissionStatus} onChange={event => setSubmissionStatus(event.target.value)} className="ml-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2"><option value="ALL">All</option><option value="PENDING">Awaiting review</option><option value="GRADED">Graded</option><option value="LATE">Late</option><option value="MISSING">Missing</option></select></label>}</div>{submissionRows.length ? <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead className="text-xs text-[var(--foreground-muted)]"><tr><th className="p-3">Assignment</th><th className="p-3">Round</th><th className="p-3">Submitted</th><th className="p-3">Deadline</th><th className="p-3">Status</th><th className="p-3">Grade</th></tr></thead><tbody>{submissionRows.map((row, index) => <tr key={row.submissionId ?? `${row.logicalActivityId}-${index}`} className="border-t border-[var(--border)]"><td className="p-3">{row.title}</td><td className="p-3">{row.round ?? "—"}</td><td className="p-3">{row.submittedAt ? new Date(row.submittedAt).toLocaleString() : "—"}</td><td className="p-3">{row.deadlineAt ? new Date(row.deadlineAt).toLocaleString() : "—"}</td><td className="p-3">{row.missing ? "Missing" : row.late ? `Late · ${row.status}` : row.status}</td><td className="p-3">{row.grade ?? "—"}</td></tr>)}</tbody></table></div> : <p role="status" className="mt-3 text-sm text-[var(--foreground-muted)]">No matching assignment activity has been recorded for this student.</p>}</article>}
        {(section === "overview" || section === "activity") && <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><History size={18} className="text-[var(--accent)]" aria-hidden="true"/><h3 className="text-lg font-bold">Activity history</h3></div>{section === "activity" && <label className="text-sm">Type <select aria-label="Filter activity type" value={activityType} onChange={event => setActivityType(event.target.value)} className="ml-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2"><option value="ALL">All activities</option><option value="QUIZ">Quiz</option><option value="ASSIGNMENT">Assignment</option><option value="FLASHCARD">Flashcard</option><option value="RESOURCE">Resource</option></select></label>}</div>{activityRows.length ? <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead className="text-xs text-[var(--foreground-muted)]"><tr><th className="p-3">Activity</th><th className="p-3">Type</th><th className="p-3">Attempt / round</th><th className="p-3">Recorded</th><th className="p-3">Status</th><th className="p-3">Score</th></tr></thead><tbody>{activityRows.map(row => <tr key={row.activityId} className="border-t border-[var(--border)]"><td className="p-3">{row.title || "Untitled activity"}</td><td className="p-3">{row.type}</td><td className="p-3">{row.round ?? "—"}</td><td className="p-3">{row.recordedAt ? new Date(row.recordedAt).toLocaleString() : "—"}</td><td className="p-3">{row.late ? `Late · ${row.status}` : row.status}</td><td className="p-3">{row.score ?? "—"}</td></tr>)}</tbody></table></div> : <p role="status" className="mt-3 text-sm text-[var(--foreground-muted)]">No matching activity history has been recorded.</p>}</article>}
        </DirectionalTabPanel>
      </>}
  </section>;
}
