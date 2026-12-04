import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { BookOpen, CalendarDays, ClipboardList, History, LayoutDashboard } from "lucide-react";
import UnifiedLearningPlan from "../../features/classes/UnifiedLearningPlan";
import StudentLearningPlan from "../../features/classes/StudentLearningPlan";
import ClassRedoRequirementsPanel from "../../features/classes/ClassRedoRequirementsPanel";
import ClassRoadmapChangeHistory from "../../features/classes/ClassRoadmapChangeHistory";
import { classError, classroomService, type Classroom, type ClassRoadmapAllocation } from "../../features/classes/class.service";
import { classColorAvatar, classInitials } from "../../features/classes/class-presentation";
import DirectionalTabPanel from "../../components/Transitions/DirectionalTabPanel";

type Tab = "overview" | "learning-plan" | "history";
const tabs: Array<{ id: Tab; label: string; Icon: typeof LayoutDashboard }> = [
  { id: "overview", label: "Overview", Icon: LayoutDashboard },
  { id: "learning-plan", label: "Learning Plan", Icon: CalendarDays },
  { id: "history", label: "History", Icon: History },
];

export default function ClassAllocationWorkspacePage() {
  const { classId = "", allocationId = "" } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const selected = searchParams.get("tab");
  const normalizedSelected = selected === "schedule" || selected === "activities" ? "learning-plan" : selected;
  const tab: Tab = tabs.some(item => item.id === normalizedSelected) ? normalizedSelected as Tab : "overview";
  const [classroom, setClassroom] = useState<Classroom | null>(null);
  const [allocation, setAllocation] = useState<ClassRoadmapAllocation | null>(null);
  const [roadmapName, setRoadmapName] = useState("");
  const [hasPublished, setHasPublished] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (selected === "schedule" || selected === "activities") {
      const query = new URLSearchParams(searchParams);
      query.set("tab", "learning-plan");
      setSearchParams(query, { replace: true });
    }
  }, [searchParams, selected, setSearchParams]);

  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setClassroom(null); setAllocation(null); setRoadmapName(""); setHasPublished(true);
    Promise.all([classroomService.get(classId), classroomService.allocations(classId)])
      .then(async ([classData, rows]) => {
        if (!active) return;
        const selectedAllocation = rows.find(row => row.allocationId === allocationId);
        if (!selectedAllocation) throw new Error("This roadmap allocation is not available in this class.");
        setClassroom(classData); setAllocation(selectedAllocation);
        try {
          const published = await classroomService.publishedAllocation(classId, selectedAllocation.allocationId);
          if (active) setRoadmapName(published.published?.name || "Untitled roadmap");
        } catch (error) {
          if ((error as { response?: { status?: number } }).response?.status === 404) {
            if (active) { setHasPublished(false); setRoadmapName("No Published content"); }
          } else throw error;
        }
      }).catch(reason => {
        if (!active) return;
        setError(classError(reason));
      }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [classId, allocationId, attempt]);

  const openRoadmap = allocation
    ? `/roadmap/${encodeURIComponent(allocation.roadmapId)}?classId=${encodeURIComponent(classId)}&allocationId=${encodeURIComponent(allocation.allocationId)}`
    : "#";
  function selectTab(next: Tab) {
    const query = new URLSearchParams(searchParams);
    query.set("tab", next);
    setSearchParams(query);
  }

  return <main className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
      {loading && <p role="status">Loading assigned roadmap…</p>}
      {error && <p role="alert" className="rounded-xl border border-danger-500/30 bg-danger-500/10 p-4 text-sm font-medium text-danger-600 dark:text-danger-500">{error} <button type="button" onClick={() => setAttempt(value => value + 1)} className="ml-2 font-semibold underline">Retry</button></p>}
      {classroom && allocation && <>
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm sm:p-5">
          <div className="min-w-0 flex-1">
            <Link to={`/classes/${encodeURIComponent(classId)}?section=roadmaps`} className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--foreground-muted)] transition-colors hover:text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{classroom.name} · Roadmaps</Link>
            <div className="mt-2.5 flex min-w-0 items-center gap-3.5"><span aria-hidden="true" className={`grid size-11 shrink-0 place-items-center rounded-xl text-sm font-extrabold ${classColorAvatar(classroom.classColor)}`}>{classInitials(roadmapName)}</span>
              <div className="min-w-0"><h1 className="wrap-anywhere text-xl font-bold tracking-tight sm:text-2xl">{roadmapName}</h1><p className="mt-0.5 text-sm text-[var(--foreground-muted)]">{classroom.name} · {allocation.groupId ? "Legacy group allocation" : "Whole class"}</p></div>
            </div>
          </div>
        <div className="flex flex-wrap items-center gap-2.5"><Link to={openRoadmap} className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-[var(--accent-fg)] shadow-sm transition-[background-color,box-shadow,transform] hover:-translate-y-0.5 hover:bg-[var(--accent-hover)] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"><BookOpen size={16} aria-hidden="true" />Open roadmap for this class</Link>
            <Link to={`${classroom.owner ? "/assignments/teacher" : "/assignments/student"}?classId=${encodeURIComponent(classId)}&roadmapId=${encodeURIComponent(allocation.roadmapId)}&allocationId=${encodeURIComponent(allocation.allocationId)}&tab=activities`} className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"><ClipboardList size={16} aria-hidden="true" />Class assignments</Link></div>
        </header>
        <nav aria-label="Assigned roadmap sections" className="flex gap-1 overflow-x-auto border-b border-[var(--border)]">
          {tabs.map(({ id, label, Icon }) => <button key={id} type="button" aria-current={tab === id ? "page" : undefined} onClick={() => selectTab(id)} className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${tab === id ? "border-[var(--accent)] text-[var(--accent)]" : "border-transparent text-[var(--foreground-muted)] hover:border-[var(--border-strong)] hover:text-[var(--foreground)]"}`}><Icon size={17} aria-hidden="true" />{label}</button>)}
        </nav>
        <DirectionalTabPanel activeIndex={tabs.findIndex(item => item.id === tab)}>
        {tab === "overview" && <section className="grid gap-4 sm:grid-cols-2">
          <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"><h2 className="font-bold">Allocation overview</h2><p className="mt-2 text-sm text-[var(--foreground-muted)]">{hasPublished ? "This class uses the roadmap’s current Published content." : "The source roadmap has no Published content."}</p><p className="mt-3 text-sm">Audience: {allocation.groupId ? "Legacy group allocation" : "Whole class"}</p><button type="button" onClick={() => selectTab("learning-plan")} className="mt-4 inline-flex font-semibold text-[var(--accent)] underline">Open learning plan</button></article>
          <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"><h2 className="font-bold">Schedule summary</h2><p className="mt-2 text-sm text-[var(--foreground-muted)]">Start: {allocation.startAt ? new Date(allocation.startAt).toLocaleString() : "Available now"}</p><p className="mt-1 text-sm text-[var(--foreground-muted)]">Allocation deadline: {allocation.deadlineAt ? new Date(allocation.deadlineAt).toLocaleString() : "No deadline"}</p><button type="button" onClick={() => selectTab("learning-plan")} className="mt-4 font-semibold text-[var(--accent)] underline">Manage learning plan</button></article>
        </section>}
        {tab === "learning-plan" && <section aria-labelledby="learning-plan-heading" className="space-y-4">
          {classroom.owner ? (
            <>
              <header className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="learning-plan-heading" className="text-xl font-bold">Learning Plan</h2><p className="mt-1 text-sm text-[var(--foreground-muted)]">Manage this class roadmap’s schedule, deadlines, activities and learning requirements together.</p></div></header>
              <UnifiedLearningPlan key={allocation.allocationId} allocation={allocation} owner onSaved={setAllocation} />
            </>
          ) : (
            <>
              <h2 id="learning-plan-heading" className="sr-only">Learning Plan</h2>
              <StudentLearningPlan key={allocation.allocationId} allocation={allocation} />
            </>
          )}
        </section>}
        {tab === "history" && <section className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6"><ClassRoadmapChangeHistory classId={classId} allocationId={allocation.allocationId} roadmapId={allocation.roadmapId} audience={classroom.owner ? "teacher" : "student"} /><ClassRedoRequirementsPanel classId={classId} allocationId={allocation.allocationId} roadmapId={allocation.roadmapId} audience={classroom.owner ? "teacher" : "student"} /></section>}
        </DirectionalTabPanel>
      </>}
    </div>
  </main>;
}
