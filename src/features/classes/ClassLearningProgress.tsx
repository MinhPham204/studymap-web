import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { classError, classroomService, type ClassLearningProgress, type ClassRoadmapAllocation } from "./class.service";
import StudentLearningPlan from "./StudentLearningPlan";
import StudentLearningDetail from "../../pages/classes/StudentLearningDetail";

function percent(completed: number, total: number) {
  return total ? `${Math.round(completed / total * 100)}%` : "—";
}

export default function ClassLearningProgress({ classId, allocations }: {
  classId: string;
  allocations: ClassRoadmapAllocation[];
}) {
  const [allocationId, setAllocationId] = useState(() => allocations[0]?.allocationId ?? "");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [overdue, setOverdue] = useState(false);
  const [page, setPage] = useState(0);
  const [retry, setRetry] = useState(0);
  const [data, setData] = useState<ClassLearningProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const nodeDialogRef = useRef<HTMLElement>(null);
  const nodeTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!allocationId && allocations.length) setAllocationId(allocations[0].allocationId);
  }, [allocationId, allocations]);

  useEffect(() => {
    if (selectedNode) nodeDialogRef.current?.focus();
    else nodeTriggerRef.current?.focus();
  }, [selectedNode]);

  useEffect(() => {
    if (!selectedNode) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedStudent(null);
        setSelectedNode(null);
        return;
      }
      if (event.key === "Tab") {
        const dialog = nodeDialogRef.current;
        const focusable = dialog?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
        if (!dialog || !focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedNode]);

  useEffect(() => {
    if (!allocationId) {
      setLoading(false);
      setData(null);
      return;
    }
    let current = true;
    setLoading(true);
    setError("");
    classroomService.classLearningProgress(classId, {
      ...(allocationId ? { allocationId } : {}), q: search || undefined,
      learningStatus: status, overdue: overdue || undefined, page, size: 25,
    }).then(result => { if (current) setData(result); })
      .catch(reason => { if (current) setError(classError(reason)); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [allocationId, classId, overdue, page, retry, search, status]);

  const allocation = useMemo(() => allocations.find(item => item.allocationId === allocationId), [allocationId, allocations]);
  const selectedRow = data?.allocation?.students.find(student => student.studentId === selectedStudent);
  const pageCount = Math.max(1, Math.ceil((data?.totalStudents ?? 0) / (data?.size ?? 25)));

  function selectAllocation(value: string) {
    setAllocationId(value);
    setPage(0);
    setSelectedStudent(null);
    setSelectedNode(null);
  }

  function focusStudent(studentId: string, nodeId?: string) {
    setSelectedStudent(studentId);
    setSelectedNode(nodeId ?? null);
  }

  return <section className="space-y-5" aria-labelledby="learning-progress-title">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><h2 id="learning-progress-title" className="text-2xl font-bold">Learning Progress</h2>
        <p className="mt-1 text-sm text-[var(--foreground-muted)]">Current Published learning progress in this class.</p>
        {data?.allocation?.title && <p className="mt-1 text-sm font-semibold">Roadmap: {data.allocation.title}</p>}</div>
      {allocations.length > 1 && <label className="grid gap-1 text-sm font-semibold">Roadmap
        <select aria-label="Select allocation" value={allocationId} onChange={event => selectAllocation(event.target.value)} className="min-w-64 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
          {allocations.map(item => <option key={item.allocationId} value={item.allocationId}>{data?.allocations.find(row => row.allocationId === item.allocationId)?.title || item.roadmapId}</option>)}
        </select>
      </label>}
    </header>

    {loading && <p role="status" className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">Loading learning progress…</p>}
    {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-800">{error}
      <button type="button" onClick={() => setRetry(value => value + 1)} className="ml-3 underline">Retry</button></div>}

    {!loading && !error && !allocations.length && <p role="status" className="rounded-xl border border-dashed border-[var(--border)] p-6 text-sm text-[var(--foreground-muted)]">This class has no roadmap allocations yet.</p>}

    {!loading && !error && allocationId && data?.allocation && <>
      <div className="grid gap-3 sm:grid-cols-3">
        <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"><p className="text-sm text-[var(--foreground-muted)]">Eligible learners</p><p className="mt-1 text-2xl font-bold">{data.allocation.eligibleStudents}</p></article>
        <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"><p className="text-sm text-[var(--foreground-muted)]">Allocation progress</p><p className="mt-1 text-2xl font-bold">{data.allocation.status === "UNAVAILABLE" ? "—" : percent(data.allocation.progress.completed, data.allocation.progress.total)}</p><p className="text-xs text-[var(--foreground-muted)]">{data.allocation.status === "UNAVAILABLE" ? "Published progress unavailable" : `${data.allocation.progress.completed} of ${data.allocation.progress.total} eligible pairs`}</p></article>
        <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"><p className="text-sm text-[var(--foreground-muted)]">Overdue nodes</p><p className="mt-1 text-2xl font-bold">{data.allocation.nodes.reduce((sum, node) => sum + node.overdue, 0)}</p></article>
      </div>
      {data.allocation.status === "UNAVAILABLE" && <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">Current Published learning data is unavailable. This is different from zero progress.</p>}

      <div className="flex flex-wrap gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <label className="sr-only" htmlFor="progress-search">Search learners</label>
        <input id="progress-search" value={search} onChange={event => { setSearch(event.target.value); setPage(0); }} placeholder="Search learners…" className="min-w-52 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm" />
        <label className="sr-only" htmlFor="progress-status">Filter learning status</label>
        <select id="progress-status" value={status} onChange={event => { setStatus(event.target.value); setPage(0); }} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"><option value="ALL">All learning statuses</option><option value="NOT_STARTED">Not started</option><option value="IN_PROGRESS">In progress</option><option value="COMPLETED">Completed</option></select>
        <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={overdue} onChange={event => { setOverdue(event.target.checked); setPage(0); }} />Overdue only</label>
      </div>


      {(() => {
        const studentDisplayName = selectedRow?.studentName || selectedStudent || "";
        const studentInitials = studentDisplayName.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() ?? "").join("") || "?";
        const detailPanel = selectedStudent ? (
          <article className="min-w-0 space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
            <div className="sticky top-2 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--accent)]/30 bg-[var(--surface)]/95 px-4 py-3 shadow-sm backdrop-blur-sm">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--accent)] text-xs font-bold text-[var(--accent-fg)]" aria-hidden="true">{studentInitials}</span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-base font-bold sm:text-lg">{studentDisplayName} · Learning Plan</h3>
                    <span className="rounded-full bg-[var(--accent)]/12 px-2.5 py-0.5 text-xs font-semibold text-[var(--accent)]">Viewing student · Read-only</span>
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--foreground-muted)] tabular-nums">
                    {selectedRow ? `${selectedRow.completed}/${selectedRow.total} nodes (${percent(selectedRow.completed, selectedRow.total)}) · ${selectedRow.overdue} overdue · ${selectedRow.learningStatus.replace("_", " ")}` : "Read-only teacher view."}
                    {selectedNode && ` · Focused: ${data.allocation.nodes.find(node => node.nodeId === selectedNode)?.label || selectedNode}`}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <Link to="?section=announcements" className="text-sm font-semibold text-[var(--accent)] underline">Open class/group announcement</Link>
                  <button type="button" onClick={() => setSelectedStudent(null)} className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--surface-muted)]">Back to learners</button>
              </div>
            </div>
            <p className="text-xs text-[var(--foreground-muted)]">Read-only teacher view. Choose a class or group and send manually from Announcements.</p>
            <StudentLearningPlan key={`${classId}-${allocationId}-${selectedStudent}`} classId={classId} allocationId={allocationId} roadmapId={allocation?.roadmapId} studentId={selectedStudent} studentName={studentDisplayName} readOnly focusNodeId={selectedNode} />
            <StudentLearningDetail key={`history-${classId}-${allocationId}-${selectedStudent}`} classId={classId} studentId={selectedStudent} allocationId={allocationId} />
          </article>
        ) : null;

        return (
          <>

      <div className="space-y-4">
        <ol aria-label="Roadmap node timeline" className="relative grid gap-3 before:absolute before:bottom-5 before:left-5 before:top-5 before:w-px before:bg-[var(--border)]">
          {data.allocation.nodes.map((node, index) => <li key={node.nodeId}>
            <button type="button" aria-pressed={selectedNode === node.nodeId} onClick={event => { nodeTriggerRef.current = event.currentTarget; setSelectedNode(node.nodeId); setSelectedStudent(null); setStatus("ALL"); setOverdue(false); setPage(0); }} className={`relative grid w-full grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border bg-[var(--surface)] p-4 text-left transition hover:border-[var(--accent)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${selectedNode === node.nodeId ? "border-[var(--accent)] ring-1 ring-[var(--accent)]" : "border-[var(--border)]"}`}>
              <span className="grid size-10 place-items-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)] text-sm font-bold">{index + 1}</span>
              <span className="min-w-0"><span className="block truncate font-semibold">{node.label || node.nodeId}</span><span className="mt-1 block text-sm text-[var(--foreground-muted)]">{node.completed} of {node.eligible} learners completed · {percent(node.completed, node.eligible)}</span></span>
              <span className="text-right text-xs text-[var(--foreground-muted)]"><span className="block">{node.inProgress} pending</span><span className="mt-1 block">{node.notStarted} not started</span></span>
            </button>
          </li>)}
        </ol>

        {selectedNode && (() => {
          const node = data.allocation!.nodes.find(item => item.nodeId === selectedNode);
          const students = data.allocation!.students.filter(student => student.cells.some(cell => cell.nodeId === selectedNode));
          const statuses = [
            { id: "COMPLETED", label: "Done" },
            { id: "IN_PROGRESS", label: "Pending" },
            { id: "NOT_STARTED", label: "Not started" },
          ];
          return <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/65 p-3 backdrop-blur-sm sm:p-6" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) { setSelectedStudent(null); setSelectedNode(null); } }}>
            <section ref={nodeDialogRef} role="dialog" aria-modal="true" aria-labelledby="node-roster-title" tabIndex={-1} className="flex h-[92dvh] max-h-[92dvh] w-[min(96vw,1600px)] flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl outline-none">
            <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-5 py-4 sm:px-6">
              <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-[var(--foreground-muted)]">Node progress · {node?.completed ?? 0}/{node?.eligible ?? 0} completed · {percent(node?.completed ?? 0, node?.eligible ?? 0)}</p><h3 id="node-roster-title" className="truncate text-lg font-bold">{node?.label || selectedNode} · learners</h3><p className="text-sm text-[var(--foreground-muted)]">Select a learner to review their outline, quizzes and assignments. Groups show learners on the current page.</p></div>
              <button type="button" onClick={() => { setSelectedStudent(null); setSelectedNode(null); }} className="shrink-0 rounded-lg border border-[var(--border)] px-3 py-2 text-sm font-semibold hover:bg-[var(--surface-muted)]">Close modal</button>
            </header>
            <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(12rem,0.42fr)_minmax(0,1fr)] gap-4 overflow-y-auto p-4 sm:p-5 lg:grid-cols-[minmax(17rem,0.34fr)_minmax(0,1fr)] lg:grid-rows-1 lg:overflow-hidden">
              <div className="space-y-4 overflow-y-auto lg:pr-1">
                {statuses.map(group => {
                  const groupStudents = students.filter(student => student.cells.find(cell => cell.nodeId === selectedNode)?.learningStatus === group.id);
                  return <section key={group.id} aria-label={`${group.label} learners`} className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
                    <h4 className="flex items-center justify-between bg-[var(--surface-muted)] px-4 py-3 text-sm font-semibold"><span>{group.label}</span><span className="tabular-nums">{groupStudents.length}</span></h4>
                    {groupStudents.length ? <ul className="divide-y divide-[var(--border)]">{groupStudents.map(student => <li key={student.studentId}><button type="button" aria-pressed={selectedStudent === student.studentId} onClick={() => focusStudent(student.studentId, selectedNode)} className={`w-full px-4 py-3 text-left text-sm hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[var(--accent)] ${selectedStudent === student.studentId ? "bg-[var(--accent)]/10 font-semibold" : ""}`}>{student.studentName || student.studentId}<span className="mt-1 block text-xs font-normal text-[var(--foreground-muted)]">{student.completed}/{student.total} nodes complete</span></button></li>)}</ul> : <p className="px-4 py-3 text-xs text-[var(--foreground-muted)]">No learners in this status on the current page.</p>}
                  </section>;
                })}
              </div>
              <div className="min-h-0 overflow-y-auto">{selectedStudent ? detailPanel : <aside className="grid min-h-64 h-full place-items-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--foreground-muted)]"><p>Select a learner from the list to view their learning outline and activity.</p></aside>}</div>
            </div>
            </section>
          </div>;
        })()}
      </div>


            {pageCount > 1 && <div className="flex items-center justify-between gap-3"><p className="text-sm text-[var(--foreground-muted)]">Page {page + 1} of {pageCount} · {data.totalStudents} learners</p><div className="flex gap-2"><button type="button" disabled={page <= 0} onClick={() => setPage(value => Math.max(0, value - 1))} className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm disabled:opacity-50">Previous</button><button type="button" disabled={page + 1 >= pageCount} onClick={() => setPage(value => Math.min(pageCount - 1, value + 1))} className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm disabled:opacity-50">Next</button></div></div>}

          </>
        );
      })()}
    </>}
  </section>;
}
