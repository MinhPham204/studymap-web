import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { LoadingState } from "../../components/Spinner/Spinner";
import AssignmentService from "../../service/assignment.service";
import type { AssignmentListItem } from "../../types/dto/assignment";

type StudentFilter = "TODO" | "ALL" | "ACTIVE" | "UPCOMING" | "OVERDUE" | "SUBMITTED" | "REVIEWED" | "CLOSED";

const assignmentStatus = (assignment: AssignmentListItem) => {
  const status = (assignment.workspaceStatus || "ACTIVE").toUpperCase();
  return status === "OPEN" ? "ACTIVE" : status;
};

const needsAttention = (status: string) => status !== "SUBMITTED" && status !== "REVIEWED";
const deadline = (assignment: AssignmentListItem) =>
  Date.parse(assignment.effectiveDeadlineAt ?? assignment.endDate ?? "") || Number.POSITIVE_INFINITY;

const formatDate = (value?: string | null) => {
  if (!value) return "No deadline";
  return new Date(value).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const statusConfig: Record<string, { bg: string; text: string; dot: string; border: string }> = {
  ACTIVE: { bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-500", border: "border-emerald-200" },
  OVERDUE: { bg: "bg-red-50", text: "text-red-700", dot: "bg-red-500", border: "border-red-200" },
  UPCOMING: { bg: "bg-slate-100", text: "text-slate-600", dot: "bg-slate-400", border: "border-slate-200" },
  SUBMITTED: { bg: "bg-primary-50", text: "text-primary-700", dot: "bg-primary-500", border: "border-primary-200" },
  REVIEWED: { bg: "bg-violet-50", text: "text-violet-700", dot: "bg-violet-500", border: "border-violet-200" },
  CLOSED: { bg: "bg-slate-50", text: "text-slate-500", dot: "bg-slate-300", border: "border-slate-200" },
};

const STATUS_FILTERS: { key: StudentFilter; label: string }[] = [
  { key: "TODO", label: "To do" },
  { key: "ALL", label: "All" },
  { key: "ACTIVE", label: "Active" },
  { key: "UPCOMING", label: "Upcoming" },
  { key: "OVERDUE", label: "Overdue" },
  { key: "SUBMITTED", label: "Submitted" },
  { key: "REVIEWED", label: "Reviewed" },
  { key: "CLOSED", label: "Closed" },
];

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  show: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: [0.32, 0.72, 0, 1] as const, delay: i * 0.07 },
  }),
};

export default function StudentAssignmentsWorkspacePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const classId = searchParams.get("classId") || undefined;
  const roadmapId = searchParams.get("roadmapId") || undefined;
  const allocationId = searchParams.get("allocationId") || undefined;
  const roadmapVersionId = searchParams.get("roadmapVersionId") || undefined;
  const isHistoryView = Boolean(roadmapVersionId);
  const isOverview = !roadmapId && !allocationId && !isHistoryView;
  const [assignments, setAssignments] = useState<AssignmentListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadCount, setReloadCount] = useState(0);
  const [search, setSearch] = useState("");
  const requestedStatus = STATUS_FILTERS.find(({ key }) => key === searchParams.get("status"));
  const statusFilter = requestedStatus?.key ?? (isOverview ? "TODO" : "ALL");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "file" | "text">("ALL");

  useEffect(() => {
    let cancelled = false;
    const fetchWorkspace = async () => {
      try {
        setIsLoading(true);
        setLoadError("");
        const items: AssignmentListItem[] = [];
        let page = 1;
        let totalPages = 1;
        do {
          const response = await AssignmentService.getStudentWorkspace({
            roadmapId, allocationId, roadmapVersionId, page, size: 100,
          });
          if (cancelled) return;
          if (!response.result) throw new Error("Missing assignment workspace");
          items.push(...AssignmentService.mapAssignments(response.result.data));
          totalPages = response.result.totalPages;
          page++;
        } while (page <= totalPages);
        setAssignments(items);
      } catch (error) {
        if (cancelled) return;
        console.error("Failed to load student assignment workspace", error);
        setAssignments([]);
        setLoadError("Unable to load assignments. Check your connection and try again.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    void fetchWorkspace();
    return () => { cancelled = true; };
  }, [roadmapId, allocationId, roadmapVersionId, reloadCount]);

  const classes = useMemo(() => [...new Map(assignments.flatMap(assignment =>
    assignment.classId && assignment.className ? [[assignment.classId, assignment.className] as const] : [],
  )).entries()].sort((a, b) => a[1].localeCompare(b[1])), [assignments]);

  const filteredAssignments = useMemo(() => {
    const query = search.trim().toLowerCase();
    return assignments.filter((assignment) => {
      const matchesSearch =
        [assignment.title, assignment.description, assignment.roadmapName, assignment.className]
          .some(value => value?.toLowerCase().includes(query));
      const status = assignmentStatus(assignment);
      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "TODO" ? needsAttention(status) : status === statusFilter);
      const matchesType = typeFilter === "ALL" || assignment.type === typeFilter;
      return matchesSearch && matchesStatus && matchesType && (!isOverview || !classId || assignment.classId === classId);
    }).sort((a, b) => {
      const priority = (item: AssignmentListItem) => {
        const status = assignmentStatus(item);
        return status === "OVERDUE" || status === "CLOSED" ? 0 : needsAttention(status) ? 1 : 2;
      };
      return priority(a) - priority(b) || deadline(a) - deadline(b);
    });
  }, [assignments, search, statusFilter, typeFilter, classId, isOverview]);

  const stats = useMemo(() => {
    const byStatus = (status: StudentFilter) =>
      assignments.filter((a) => assignmentStatus(a) === status).length;
    return {
      total: assignments.length,
      active: byStatus("ACTIVE"),
      reviewed: byStatus("REVIEWED"),
      submitted: byStatus("SUBMITTED"),
    };
  }, [assignments]);

  return (
    <div className="min-h-dvh bg-gray-50">
      {/* Ambient glow */}
      <div
        aria-hidden
        className="pointer-events-none fixed left-1/2 top-0 -translate-x-1/2 h-[500px] w-[900px] rounded-full bg-primary-100/30 blur-[80px] opacity-70"
      />

      <div className="relative mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">

        {/* Top nav row */}
        <motion.div
          variants={fadeUp}
          initial="hidden"
          animate="show"
          custom={0}
          className="flex items-center justify-between"
        >
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-200 bg-primary-50 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-primary-700">
              <span className="h-1.5 w-1.5 rounded-full bg-primary-500" />
              Student workspace
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate(roadmapId ? `/roadmap/${roadmapId}` : "/dashboard")}
            className="group inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-4 py-2 text-sm font-medium text-ink-700 shadow-sm transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:border-black/20 hover:shadow-md active:scale-[0.98]"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-ink-100 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:-translate-x-0.5">
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                <path d="M6.5 2L3.5 5L6.5 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            Back
          </button>
        </motion.div>

        {/* Page title */}
        <motion.div
          variants={fadeUp}
          initial="hidden"
          animate="show"
          custom={1}
          className="mt-8"
        >
          <h1 className="text-4xl font-bold tracking-tight text-ink-950 sm:text-5xl">
            {isOverview ? "My assignments" : "Assignments"}
          </h1>
          <p className="mt-2 text-base text-ink-500">
            Track your work, submit on time, review feedback from your teacher.
          </p>
          {isHistoryView && <div role="status" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <span><strong>Version history · read-only.</strong> Only submissions already started in this version can be continued.</span>
            <button type="button" onClick={() => roadmapId && allocationId && navigate("/roadmap/" + roadmapId + "?classId=" + encodeURIComponent(searchParams.get("classId") || "") + "&allocationId=" + encodeURIComponent(allocationId))} className="rounded-lg border border-amber-300 bg-white px-3 py-2 font-semibold text-amber-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700">Back to current roadmap</button>
          </div>}
        </motion.div>

        {/* Stats bento */}
        <motion.div
          variants={fadeUp}
          initial="hidden"
          animate="show"
          custom={2}
          className="mt-8 grid grid-cols-2 gap-3 xl:grid-cols-4"
        >
          {[
            { label: "Total", value: stats.total, sub: "All assigned work", accent: "text-ink-900" },
            { label: "Active", value: stats.active, sub: "Open for submission", accent: "text-emerald-600" },
            { label: "Submitted", value: stats.submitted, sub: "Awaiting review", accent: "text-primary-700" },
            { label: "Reviewed", value: stats.reviewed, sub: "Graded by teacher", accent: "text-violet-700" },
          ].map((stat, i) => (
            <motion.div
              key={stat.label}
              variants={fadeUp}
              initial="hidden"
              animate="show"
              custom={2.5 + i * 0.1}
              className="rounded-3xl border border-black/[0.06] bg-white p-5 shadow-[0_2px_20px_rgba(0,0,0,0.05)]"
            >
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-400">{stat.label}</p>
              <p className={`mt-2 text-3xl font-bold tabular-nums ${stat.accent}`}>{stat.value}</p>
              <p className="mt-1 text-xs text-ink-400">{stat.sub}</p>
            </motion.div>
          ))}
        </motion.div>

        {/* Filters */}
        <motion.div
          variants={fadeUp}
          initial="hidden"
          animate="show"
          custom={3}
          className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          {/* Status pill tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-black/[0.06] bg-white p-1.5 shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                aria-pressed={statusFilter === f.key}
                onClick={() => setSearchParams(current => {
                  current.set("status", f.key);
                  return current;
                }, { replace: true })}
                className={`flex-shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                  statusFilter === f.key
                    ? "bg-ink-900 text-white shadow-sm"
                    : "text-ink-500 hover:bg-ink-50 hover:text-ink-800"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Search + type */}
          <div className="flex flex-wrap items-center gap-2">
            {isOverview && (
              <select
                aria-label="Filter by class"
                value={classId ?? ""}
                onChange={event => {
                  const value = event.target.value;
                  setSearchParams(current => {
                    if (value) current.set("classId", value);
                    else current.delete("classId");
                    return current;
                  }, { replace: true });
                }}
                className="max-w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] focus-visible:outline-2 focus-visible:outline-primary-600"
              >
                <option value="">All classes</option>
                {classes.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            )}
            <div className="relative">
              <svg className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400" fill="none" viewBox="0 0 16 16">
                <circle cx="6.5" cy="6.5" r="5" stroke="currentColor" strokeWidth="1.5" />
                <path d="M10.5 10.5L14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search assignments…"
                className="w-44 rounded-xl border border-black/[0.08] bg-white py-2 pl-8 pr-3 text-sm text-ink-900 outline-none transition-all duration-300 focus:border-primary-400 focus:ring-2 focus:ring-primary-400/15 placeholder:text-ink-400"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as "ALL" | "file" | "text")}
              className="rounded-xl border border-black/[0.08] bg-white px-3 py-2 text-sm text-ink-700 outline-none transition-all duration-300 focus:border-primary-400 focus:ring-2 focus:ring-primary-400/15"
            >
              <option value="ALL">All types</option>
              <option value="file">File upload</option>
              <option value="text">Text response</option>
            </select>
          </div>
        </motion.div>

        {/* Assignment cards */}
        <div className="mt-5">
          {isLoading ? (
            <div className="rounded-3xl border border-black/[0.06] bg-white px-6 py-20 shadow-[0_2px_20px_rgba(0,0,0,0.05)]">
              <LoadingState size="md" label="Loading assignments…" description="Preparing your submission workspace." />
            </div>
          ) : loadError ? (
            <div role="alert" className="rounded-3xl border border-red-200 bg-red-50 px-6 py-12 text-center text-sm text-red-800">
              <p>{loadError}</p>
              <button type="button" onClick={() => setReloadCount((count) => count + 1)} className="mt-4 rounded-lg border border-red-300 bg-white px-4 py-2 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600">
                Retry
              </button>
            </div>
          ) : filteredAssignments.length === 0 ? (
            <motion.div
              variants={fadeUp}
              initial="hidden"
              animate="show"
              className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-black/[0.1] bg-white px-6 py-24 text-center"
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ink-50 shadow-sm">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" className="text-ink-400">
                  <rect x="4" y="3" width="16" height="18" rx="2" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M8 8h8M8 12h8M8 16h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </div>
              <h2 className="mt-5 text-lg font-semibold text-ink-900">No assignments match</h2>
              <p className="mt-1.5 text-sm text-ink-500">Try a different status or keyword.</p>
            </motion.div>
          ) : (
            <div className="grid gap-3">
              {filteredAssignments.map((assignment, i) => {
                const workspaceStatus = assignmentStatus(assignment);
                const itemAllocationId = assignment.allocationId ?? allocationId;
                const itemClassId = assignment.classId ?? classId;
                const submissionParams = new URLSearchParams();
                const roadmapParams = new URLSearchParams();
                if (itemAllocationId) {
                  submissionParams.set("allocationId", itemAllocationId);
                  roadmapParams.set("allocationId", itemAllocationId);
                  if (assignment.logicalActivityId) submissionParams.set("logicalActivityId", assignment.logicalActivityId);
                  if (itemClassId) roadmapParams.set("classId", itemClassId);
                }
                const sc = statusConfig[workspaceStatus] ?? statusConfig.ACTIVE;
                const historySubmissionEditable = Boolean(assignment.submissionId && assignment.canEditSubmission && !assignment.submittedAt);
                if (roadmapVersionId && itemAllocationId) {
                  submissionParams.set("roadmapVersionId", roadmapVersionId);
                  submissionParams.set("historyReadOnly", String(!historySubmissionEditable));
                }
                const primaryActionLabel = isHistoryView
                  ? historySubmissionEditable ? "Continue submission" : assignment.submissionId ? "View submission" : "No submission to continue"
                  :
                  assignment.canEditSubmission && assignment.submissionId
                    ? (assignment.submittedAt ? "Submit another attempt" : "Continue submission")
                    : assignment.canSubmit
                      ? "Start submission"
                      : assignment.feedback
                        ? "View feedback"
                        : "Open submission";

                return (
                  <motion.article
                    key={JSON.stringify([itemAllocationId, assignment.logicalActivityId, assignment.id])}
                    variants={fadeUp}
                    initial="hidden"
                    animate="show"
                    custom={i * 0.06}
                    className="group rounded-3xl border border-black/[0.06] bg-white shadow-[0_2px_20px_rgba(0,0,0,0.05)] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:shadow-[0_8px_32px_rgba(0,0,0,0.1)] hover:-translate-y-0.5"
                  >
                    {/* Double-bezel shell */}
                    <div className="p-1.5">
                      <div className="overflow-hidden rounded-[calc(1.5rem-0.375rem)] bg-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.9)]">

                        {/* Status strip */}
                        <div className={`h-1 w-full ${sc.dot} opacity-60`} />

                        <div className="flex flex-col gap-5 p-5 xl:flex-row xl:items-start xl:justify-between">
                          <div className="min-w-0 flex-1">
                            {/* Tags row */}
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] ${sc.bg} ${sc.text} ${sc.border}`}>
                                <span className={`h-1.5 w-1.5 rounded-full ${sc.dot}`} />
                                {workspaceStatus}
                              </span>
                              <span className="rounded-full border border-black/[0.08] bg-ink-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-500">
                                {assignment.type === "file" ? "File upload" : "Text response"}
                              </span>
                              {isHistoryView && <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-blue-800">Published · {roadmapVersionId?.slice(-6)}</span>}
                              {assignment.grade != null && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-[10px] font-semibold text-violet-700">
                                  <svg width="10" height="10" viewBox="0 0 12 12" fill="currentColor">
                                    <path d="M6 1l1.54 3.09L11 4.63 8.5 7.05l.59 3.45L6 8.77l-3.09 1.73.59-3.45L1 4.63l3.46-.54L6 1z" />
                                  </svg>
                                  {assignment.grade}/100
                                </span>
                              )}
                            </div>

                            <h2 className="mt-3 text-xl font-bold tracking-tight text-ink-950">
                              {assignment.title}
                            </h2>
                            <p className="mt-1.5 max-w-2xl text-sm leading-6 text-ink-500">
                              {assignment.description}
                            </p>

                            {/* Meta grid */}
                            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
                              {[
                                { label: "Roadmap", value: assignment.roadmapName || assignment.roadmapId },
                                ...(assignment.className ? [{ label: "Class", value: assignment.className }] : []),
                                { label: "Deadline", value: formatDate(assignment.effectiveDeadlineAt ?? assignment.endDate) },
                                {
                                  label: "My submission",
                                  value: assignment.submittedAt ? formatDate(assignment.submittedAt) : "Not submitted yet",
                                },
                              ].map((meta) => (
                                <div key={meta.label} className="rounded-2xl bg-ink-50 px-3.5 py-3">
                                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-400">{meta.label}</p>
                                  <p className="mt-1 text-sm font-medium text-ink-900">{meta.value}</p>
                                </div>
                              ))}
                            </div>

                            {assignment.feedback ? (
                              <div className="mt-4 rounded-2xl border-l-2 border-primary-400 bg-primary-50 px-4 py-3">
                                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-primary-700">Teacher feedback</p>
                                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-6 text-ink-700">{assignment.feedback}</p>
                              </div>
                            ) : null}
                          </div>

                          {/* Actions */}
                          <div className="flex w-full flex-col gap-2 xl:w-[180px]">
                            <button
                              type="button"
                              disabled={isHistoryView && !assignment.submissionId}
                              onClick={() => navigate(`/roadmap/${assignment.roadmapId}/assignments/${assignment.id}/submit${submissionParams.size ? `?${submissionParams}` : ""}`, { state: { returnTo: location.pathname + location.search } })}
                              className="group/btn inline-flex items-center justify-between rounded-full bg-ink-900 px-4 py-2.5 text-sm font-semibold text-white transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-ink-800 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {primaryActionLabel}
                              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 transition-transform duration-300 group-hover/btn:translate-x-0.5">
                                <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                                  <path d="M3.5 2L6.5 5L3.5 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => navigate(`/roadmap/${assignment.roadmapId}${roadmapParams.size ? `?${roadmapParams}` : ""}`)}
                              className="inline-flex items-center justify-center rounded-full border border-black/[0.1] bg-white px-4 py-2.5 text-sm font-medium text-ink-700 transition-all duration-300 hover:border-black/20 hover:bg-ink-50 active:scale-[0.98]"
                            >
                              Open roadmap
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
