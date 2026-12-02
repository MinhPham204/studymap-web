import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import Dialog from "@mui/material/Dialog";
import ClassStudentRoster from "../../features/classes/ClassStudentRoster";
import ClassSettings from "../../features/classes/ClassSettings";
import ClassGroups from "../../features/classes/ClassGroups";
import ClassAnnouncements from "../../features/classes/ClassAnnouncements";
import { useUnseenAnnouncements } from "../../features/classes/use-unseen-announcements";
import { useKeycloak } from "../../lib/keycloak-provider";
import StudentLearningDetail from "./StudentLearningDetail";
import StudentLearningPlan from "../../features/classes/StudentLearningPlan";
import UnifiedLearningPlan from "../../features/classes/UnifiedLearningPlan";
import { classError, classroomService, type Classroom, type ClassStudent, type ClassGroup, type ClassRoadmapAllocation, type ClassProgress, type ClassSubmissionRow, type ClassLeaderboardEntry, type ClassDashboard } from "../../features/classes/class.service";
import { RoadmapService } from "../../service/roadmap.service";
import { classInitials } from "../../features/classes/class-presentation";
import { classBanner } from "../../features/classes/class-banners";
import { BookOpen, Users, Settings, Link2, Plus, LayoutDashboard, ClipboardList, Clock3, AlertTriangle, CheckCircle2, CalendarClock, Trophy, MoreHorizontal, Megaphone } from "lucide-react";
import StudentClassWorkspace from "../../features/classes/StudentClassWorkspace";

export default function ClassDetailPage() {
  const { classId = "" } = useParams();
  const [searchParams] = useSearchParams();
  const requested = searchParams.get("section");
  const selectedStudentId = searchParams.get("studentId");
  const [classroom, setClassroom] = useState<Classroom | null>(null);
  const { keycloak } = useKeycloak();
  const headerBanner = classroom ? classBanner(classroom.classId, classroom.bannerId) : null;
  const [studentOptionsOpen, setStudentOptionsOpen] = useState(false);
  type ClassSection = "overview" | "roadmaps" | "students" | "submissions" | "settings" | "deadlines" | "leaderboard" | "announcements";
  const sections: readonly ClassSection[] = classroom?.owner
    ? ["overview", "roadmaps", "students", "submissions", "announcements", "settings"]
    : ["overview", "roadmaps", "deadlines", "submissions", "announcements", ...(classroom?.studentLeaderboardEnabled ? ["leaderboard"] as const : [])];
  const sectionItems: Array<{ id: ClassSection; label: string; Icon: typeof LayoutDashboard }> = classroom?.owner
    ? [{ id: "overview", label: "Overview", Icon: LayoutDashboard }, { id: "roadmaps", label: "Roadmaps", Icon: BookOpen }, { id: "students", label: "Students", Icon: Users }, { id: "submissions", label: "Submissions", Icon: ClipboardList }, { id: "announcements", label: "Announcements", Icon: Megaphone }, { id: "settings", label: "Settings", Icon: Settings }]
    : [{ id: "overview", label: "Overview", Icon: LayoutDashboard }, { id: "roadmaps", label: "Roadmaps", Icon: BookOpen }, { id: "deadlines", label: "Deadlines", Icon: CalendarClock }, { id: "submissions", label: "Submissions", Icon: ClipboardList }, { id: "announcements", label: "Announcements", Icon: Megaphone }, ...(classroom?.studentLeaderboardEnabled ? [{ id: "leaderboard" as const, label: "Leaderboard", Icon: Trophy }] : [])];
  const section: ClassSection = sections.includes(requested as ClassSection) ? requested as ClassSection : "overview";
  const userId = keycloak.subject ?? keycloak.tokenParsed?.sub;
  const announcementKey = userId && classroom?.classId === classId && !classroom.owner
    ? `memap:class-announcements-seen:${encodeURIComponent(userId)}:${encodeURIComponent(classId)}` : null;
  const unseenAnnouncements = useUnseenAnnouncements(announcementKey, classId, section === "announcements");
  const navigate = useNavigate();
  const sectionNav = useRef<HTMLElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<ClassStudent | null>(null);
  const [reload, setReload] = useState(0);
  const [allocations, setAllocations] = useState<ClassRoadmapAllocation[]>([]);
  const [roadmapId, setRoadmapId] = useState("");
  const [groupId, setGroupId] = useState("");
  const [allocationGroups, setAllocationGroups] = useState<ClassGroup[]>([]);
  const [publishedNames, setPublishedNames] = useState<Record<string, string>>({});
  const [unpublishedRoadmaps, setUnpublishedRoadmaps] = useState<string[]>([]);
  const [assignableRoadmaps, setAssignableRoadmaps] = useState<Array<{ id: string; name: string }>>([]);
  const [allocationLoading, setAllocationLoading] = useState(true);
  const [allocationLoadError, setAllocationLoadError] = useState("");
  const [allocationAttempt, setAllocationAttempt] = useState(0);
  const [classProgress, setClassProgress] = useState<ClassProgress | null>(null);
  const [classProgressLoading, setClassProgressLoading] = useState(false);
  const [classProgressError, setClassProgressError] = useState("");
  const [classProgressAttempt, setClassProgressAttempt] = useState(0);
  const [teacherDashboard, setTeacherDashboard] = useState<ClassDashboard | null>(null);
  const [teacherDashboardLoading, setTeacherDashboardLoading] = useState(false);
  const [teacherDashboardError, setTeacherDashboardError] = useState("");
  const [teacherDashboardAttempt, setTeacherDashboardAttempt] = useState(0);
  const [submissionRows, setSubmissionRows] = useState<ClassSubmissionRow[]>([]);
  const [submissionLoading, setSubmissionLoading] = useState(false);
  const [submissionError, setSubmissionError] = useState("");
  const [submissionAttempt, setSubmissionAttempt] = useState(0);
  const [submissionQuery, setSubmissionQuery] = useState("");
  const [submissionStatus, setSubmissionStatus] = useState("ALL");
  const [submissionStudent, setSubmissionStudent] = useState("ALL");
  const [submissionRoadmap, setSubmissionRoadmap] = useState("ALL");
  const [submissionPage, setSubmissionPage] = useState(1);
  const [leaderboardRows, setLeaderboardRows] = useState<ClassLeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardError, setLeaderboardError] = useState("");
  const [leaderboardExpanded, setLeaderboardExpanded] = useState(false);
  const [leaderboardAttempt, setLeaderboardAttempt] = useState(0);
  useEffect(() => {
    const requestedStatus = searchParams.get("status");
    setSubmissionStatus(requestedStatus && ["ALL", "PENDING", "GRADED", "MISSING", "LATE"].includes(requestedStatus) ? requestedStatus : "ALL");
  }, [searchParams]);
  useEffect(() => {
    const nav = sectionNav.current; const active = nav?.querySelector('[aria-current="page"]');
    if (!nav || !active) return;
    const bounds = nav.getBoundingClientRect(), item = active.getBoundingClientRect();
    if (item.right > bounds.right) nav.scrollLeft += item.right - bounds.right;
    else if (item.left < bounds.left) nav.scrollLeft += item.left - bounds.left;
  }, [section, classroom?.classId]);

  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setClassroom(null); setConfirm(null);
    classroomService.get(classId).then(data => { if (active) setClassroom(data); })
      .catch(e => { if (active) setError(classError(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [classId, reload]);

  useEffect(() => {
    if (!classroom || classroom.owner || section !== "overview") return;
    let active = true;
    setClassProgress(null); setClassProgressError(""); setClassProgressLoading(true);
    classroomService.progress().then(rows => { if (active) setClassProgress(rows[classId] ?? null); })
      .catch(error => { if (active) setClassProgressError(classError(error)); })
      .finally(() => { if (active) setClassProgressLoading(false); });
    return () => { active = false; };
  }, [classId, classroom, section, classProgressAttempt]);

  useEffect(() => {
    if (!classroom?.owner || section !== "overview") return;
    let active = true;
    setTeacherDashboardLoading(true); setTeacherDashboardError("");
    classroomService.dashboard(classId).then(data => { if (active) setTeacherDashboard(data); })
      .catch(error => { if (active) setTeacherDashboardError(classError(error)); })
      .finally(() => { if (active) setTeacherDashboardLoading(false); });
    return () => { active = false; };
  }, [classId, classroom?.owner, section, teacherDashboardAttempt]);

  useEffect(() => {
    if (!classroom?.owner || (section !== "overview" && section !== "submissions")) return;
    let active = true;
    setSubmissionLoading(true); setSubmissionError("");
    classroomService.submissions(classId).then(rows => { if (active) setSubmissionRows(rows); })
      .catch(error => { if (active) setSubmissionError(classError(error)); })
      .finally(() => { if (active) setSubmissionLoading(false); });
    return () => { active = false; };
  }, [classId, classroom?.owner, section, submissionAttempt]);

  useEffect(() => {
    if (!classroom?.owner || section !== "overview") return;
    let active = true;
    setLeaderboardLoading(true); setLeaderboardError("");
    classroomService.leaderboard(classId).then(rows => { if (active) setLeaderboardRows(rows); })
      .catch(reason => { if (active) setLeaderboardError(classError(reason)); })
      .finally(() => { if (active) setLeaderboardLoading(false); });
    return () => { active = false; };
  }, [classId, classroom?.owner, section, leaderboardAttempt]);

  const filteredSubmissionRows = submissionRows.filter(row => {
    const query = submissionQuery.trim().toLocaleLowerCase();
    const matchesText = !query || `${row.studentName} ${row.title}`.toLocaleLowerCase().includes(query);
    const matchesStatus = submissionStatus === "ALL"
      || (submissionStatus === "PENDING" && ["OPEN", "PENDING", "SUBMITTED"].includes(row.status))
      || (submissionStatus === "GRADED" && row.status === "GRADED")
      || (submissionStatus === "MISSING" && row.missing)
      || (submissionStatus === "LATE" && row.late);
    return matchesText && matchesStatus && (submissionStudent === "ALL" || row.studentId === submissionStudent)
      && (submissionRoadmap === "ALL" || row.roadmapId === submissionRoadmap);
  });
  const submissionPageSize = 10;
  const submissionPageCount = Math.max(1, Math.ceil(filteredSubmissionRows.length / submissionPageSize));
  const visibleSubmissionRows = filteredSubmissionRows.slice((submissionPage - 1) * submissionPageSize, submissionPage * submissionPageSize);
  useEffect(() => { setSubmissionPage(1); }, [submissionQuery, submissionStatus, submissionStudent, submissionRoadmap]);
  const latestSubmissionByActivity = new Map<string, ClassSubmissionRow>();
  submissionRows.filter(row => row.submissionId !== null).forEach(row => {
    const key = `${row.studentId}|${row.allocationId}|${row.logicalActivityId}`;
    const current = latestSubmissionByActivity.get(key);
    if (!current || (row.round ?? 0) > (current.round ?? 0)) latestSubmissionByActivity.set(key, row);
  });
  const pendingReviewCount = teacherDashboard?.pendingReviewCount ?? [...latestSubmissionByActivity.values()].filter(row => ["PENDING", "SUBMITTED"].includes(row.status)).length;
  const overdueStudents = teacherDashboard?.overdueStudents ?? new Set(submissionRows.filter(row => row.missing).map(row => row.studentId)).size;
  const nextDeadlines = teacherDashboard?.upcomingDeadlines ?? [];
  const submissionSummary = {
    submitted: submissionRows.filter(row => row.submissionId !== null).length,
    pending: [...latestSubmissionByActivity.values()].filter(row => ["PENDING", "SUBMITTED"].includes(row.status)).length,
    graded: [...latestSubmissionByActivity.values()].filter(row => row.status === "GRADED").length,
    lateOrMissing: new Set(submissionRows.filter(row => row.late || row.missing).map(row => `${row.studentId}|${row.allocationId}|${row.logicalActivityId}`)).size,
  };
  const rankedStudents = leaderboardRows.filter(row => !row.provisional && row.rank !== null).sort((a, b) => a.rank! - b.rank!);
  const displayedLeaderboard = rankedStudents.slice(0, 5);

  useEffect(() => {
    if (!classroom || section !== "roadmaps") return;
    let active = true;
    setAllocationLoading(true); setAllocationLoadError("");
    Promise.all([classroomService.allocations(classId), classroom.owner
      ? RoadmapService.getMyRoadmap({ page: 1, size: 100 }) : Promise.resolve(undefined),
    classroom.owner ? classroomService.groups(classId) : Promise.resolve([] as ClassGroup[])]).then(async ([rows, roadmapPage, groups]) => {
      const roadmapRows = roadmapPage?.result?.data ?? [];
      const missing = new Set(roadmapRows.filter(roadmap => roadmap.hasPublished === false).map(roadmap => roadmap.id));
      const publishedEntries = await Promise.all([...new Set(rows.map(row => row.roadmapId))].map(async id => {
        const metadata = roadmapRows.find(roadmap => roadmap.id === id);
        const fallback = metadata?.name || "Untitled roadmap";
        if (missing.has(id)) return [id, fallback] as const;
        try { return [id, (await RoadmapService.getCurrentPublishedRoadmap(id)).result?.name || fallback] as const; }
        catch (e) {
          if ((e as { response?: { status?: number } }).response?.status === 404) missing.add(id);
          return [id, fallback] as const;
        }
      }));
      const eligible = await Promise.all(roadmapRows.filter(roadmap => roadmap.hasPublished !== false).map(async roadmap => {
        if (roadmap.hasPublished === true) return { id: roadmap.id, name: roadmap.name };
        try { const current = await RoadmapService.getCurrentPublishedRoadmap(roadmap.id); return current.result ? { id: roadmap.id, name: current.result.name } : null; }
        catch { return null; }
      }));
      if (active) { setAllocations(rows); setAllocationGroups(groups); setPublishedNames(Object.fromEntries(publishedEntries)); setUnpublishedRoadmaps([...missing]); setAssignableRoadmaps(eligible.filter((row): row is { id: string; name: string } => row !== null)); }
    }).catch(e => { if (active) setAllocationLoadError(classError(e)); })
      .finally(() => { if (active) setAllocationLoading(false); });
    return () => { active = false; };
  }, [classId, classroom, section, allocationAttempt]);

  async function assignRoadmap() {
    const value = roadmapId.trim();
    if (!value || busy) return;
    setBusy(true); setError("");
    try {
      await classroomService.createAllocation(classId, value, groupId || null);
      setRoadmapId("");
      setGroupId("");
      const rows = await classroomService.allocations(classId);
      setAllocations(rows);
      const names = await Promise.all(rows.map(async row => [row.roadmapId, (await RoadmapService.getCurrentPublishedRoadmap(row.roadmapId)).result?.name || "Untitled roadmap"] as const));
      setPublishedNames(Object.fromEntries(names));
    } catch (e) { setError(classError(e)); }
    finally { setBusy(false); }
  }

  async function changeMembership() {
    if (!confirm || busy) return;
    setBusy(true); setError("");
    try {
      const result = await classroomService.remove(classId, confirm.userId);
      if (result.code !== 1000) throw new Error(result.message || "Unable to remove this student.");
      setClassroom(await classroomService.get(classId));
      setConfirm(null);
    } catch (e) { setError(classError(e)); }
    finally { setBusy(false); }
  }

  return <main className="bg-[var(--background)]"><div className="mx-auto max-w-7xl space-y-6 px-4 py-8 font-sans text-[var(--foreground)] sm:px-6 lg:px-10 lg:py-10">
    {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">{error}
      {!classroom && <button className="ml-3 underline" onClick={() => setReload(n => n + 1)}>Retry</button>}</div>}
    {loading && <p role="status">Loading class...</p>}
    {classroom && <>
      <header className="relative isolate min-h-72 overflow-hidden rounded-3xl border border-[var(--border)] bg-slate-900 shadow-md sm:min-h-80">
        {headerBanner && <img src={headerBanner.src} alt="" className="absolute inset-0 size-full object-cover" />}
        <div aria-hidden="true" className="absolute inset-0 bg-linear-to-r from-slate-950/85 via-slate-900/60 to-slate-900/20" />
        <div className="relative z-10 flex min-h-72 flex-col p-5 sm:min-h-80 sm:p-8 lg:p-10">
          <Link to="/classes" className="inline-flex w-fit rounded-lg bg-black/20 px-3 py-2 text-sm font-semibold text-white backdrop-blur-sm hover:bg-black/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">My classes</Link>
          <div className="mt-auto flex min-w-0 flex-col gap-5 pt-10 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0 max-w-4xl">
              <div className="flex flex-wrap items-center gap-3">
                <span aria-hidden="true" className="grid size-16 shrink-0 place-items-center rounded-2xl border border-white/35 bg-white/15 text-xl font-extrabold text-white shadow-sm backdrop-blur-sm sm:size-20 sm:text-2xl">
                  {classInitials(classroom.name)}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/80">Classroom</p>
                  <h1 className="mt-1 break-words text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl">{classroom.name}</h1>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-white/90">
                <span className="rounded-full border border-white/25 bg-black/20 px-3 py-1.5 backdrop-blur-sm">
                  {classroom.owner ? `${classroom.studentCount} ${classroom.studentCount === 1 ? "student" : "students"}` : `Teacher: ${classroom.teacherProfile?.displayName || "Teacher"}`}
                </span>
                {classroom.academicTerm && <span className="rounded-full border border-white/25 bg-black/20 px-3 py-1.5 backdrop-blur-sm">{classroom.academicTerm}</span>}
              </div>
              {classroom.description && <p className="mt-4 max-w-3xl whitespace-pre-wrap break-words text-sm leading-6 text-white/90 sm:text-base">{classroom.description}</p>}
            </div>
            {!classroom.owner && <button type="button" aria-expanded={studentOptionsOpen} aria-controls="student-class-options" onClick={() => setStudentOptionsOpen(open => !open)} className="inline-flex w-fit shrink-0 items-center gap-2 rounded-xl border border-white/35 bg-white/90 px-4 py-2.5 text-sm font-semibold text-slate-900 shadow-sm hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"><MoreHorizontal size={17} />Options</button>}
          </div>
        </div>
      </header>
      {!classroom.owner && studentOptionsOpen && <div id="student-class-options" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"><ClassSettings key={`${classId}-student-options`} classroom={classroom} workspace onSaved={saved => setClassroom(current => ({ ...saved, studentProfiles: saved.studentProfiles ?? (current?.classId === saved.classId ? current.studentProfiles : undefined) }))} onLeft={() => navigate("/classes", { replace: true })} /></div>}
      <nav ref={sectionNav} aria-label="Class sections" className="flex gap-2 overflow-x-auto border-b border-[var(--border)]">
        {sectionItems.map(({ id, label, Icon }) => <Link key={id} to={`?section=${id}`} aria-current={section === id ? "page" : undefined} className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ring)] ${section === id ? "border-primary-700 text-[var(--foreground)]" : "border-transparent text-[var(--foreground-muted)] hover:text-[var(--foreground)]"}`}><Icon size={18} />{label}{id === "announcements" && unseenAnnouncements > 0 && <span className="rounded-full bg-primary-700 px-2 py-0.5 text-xs text-white">{unseenAnnouncements > 99 ? "99+" : unseenAnnouncements}<span className="sr-only">{`, ${unseenAnnouncements} new`}</span></span>}</Link>)}
      </nav>
      {section === "overview" && classroom.owner && <section className="space-y-6">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Link to="?section=students" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 transition hover:border-[var(--accent)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><p className="text-sm text-[var(--foreground-muted)]">Students</p><p className="mt-2 text-2xl font-bold">{classroom.studentCount}</p><p className="mt-1 text-xs text-[var(--foreground-muted)]">Active class roster</p></Link>
          <Link to="?section=roadmaps" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 transition hover:border-[var(--accent)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><p className="text-sm text-[var(--foreground-muted)]">Class progress</p>{teacherDashboardLoading ? <p role="status" className="mt-2 text-sm">Loading progress…</p> : teacherDashboardError ? <p role="alert" className="mt-2 text-sm">Unavailable</p> : teacherDashboard?.progress.status === "UNAVAILABLE" ? <p className="mt-2 text-sm text-[var(--foreground-muted)]">Progress unavailable</p> : teacherDashboard?.progress.status === "AVAILABLE" ? <><p className="mt-2 text-2xl font-bold">{Math.round(teacherDashboard.progress.completed / teacherDashboard.progress.total * 100)}%</p><p className="mt-1 text-xs text-[var(--foreground-muted)]">{teacherDashboard.progress.completed} of {teacherDashboard.progress.total} required nodes</p></> : <p className="mt-2 text-sm text-[var(--foreground-muted)]">No progress data yet</p>}</Link>
          <Link to="?section=submissions&status=PENDING" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 transition hover:border-[var(--accent)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><p className="text-sm text-[var(--foreground-muted)]">Pending review</p>{teacherDashboardLoading ? <p role="status" className="mt-2 text-sm">Loading…</p> : teacherDashboardError ? <p role="alert" className="mt-2 text-sm">Unavailable</p> : <><p className="mt-2 text-2xl font-bold">{pendingReviewCount}</p><p className="mt-1 text-xs text-[var(--foreground-muted)]">Current assignment submissions</p></>}</Link>
          <Link to="?section=submissions&status=MISSING" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 transition hover:border-[var(--accent)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><p className="text-sm text-[var(--foreground-muted)]">Overdue students</p>{teacherDashboardLoading ? <p role="status" className="mt-2 text-sm">Loading…</p> : teacherDashboardError ? <p role="alert" className="mt-2 text-sm">Unavailable</p> : <><p className="mt-2 text-2xl font-bold">{overdueStudents}</p><p className="mt-1 text-xs text-[var(--foreground-muted)]">Missing assignments past deadline</p></>}</Link>
        </div>
        <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
          <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-bold">Upcoming deadlines</h2><p className="mt-1 text-sm text-[var(--foreground-muted)]">Required learning activity deadlines over the next seven days.</p></div><Clock3 size={19} className="text-[var(--accent)]" aria-hidden="true"/></div>
            {teacherDashboardLoading ? <p role="status" className="mt-4 text-sm text-[var(--foreground-muted)]">Loading deadlines…</p> : teacherDashboardError ? <p role="alert" className="mt-4 text-sm">{teacherDashboardError} <button type="button" onClick={() => setTeacherDashboardAttempt(value => value + 1)} className="font-semibold text-[var(--accent)] underline">Retry</button></p> : nextDeadlines.length ? <ul className="mt-4 divide-y divide-[var(--border)]">{nextDeadlines.map(item => <li key={`${item.allocationId}-${item.logicalActivityId}`} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate font-semibold">{item.title}</p><p className="text-xs text-[var(--foreground-muted)]">{item.activityType} · {item.submittedStudents} of {item.assignedStudents} students completed or submitted</p></div><time className="shrink-0 text-xs text-[var(--foreground-muted)]">{new Date(item.dueAt).toLocaleString()}</time></li>)}</ul> : <p className="mt-4 text-sm text-[var(--foreground-muted)]">No upcoming learning activity deadlines in the next seven days.</p>}
          </article>
          <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-bold">Needs attention</h2><p className="mt-1 text-sm text-[var(--foreground-muted)]">Submissions and obligations that need a follow-up.</p></div><AlertTriangle size={19} className="text-amber-600" aria-hidden="true"/></div>
            {teacherDashboardLoading ? <p role="status" className="mt-4 text-sm">Loading class activity…</p> : teacherDashboardError ? <p role="alert" className="mt-4 text-sm">Class activity is unavailable.</p> : <ul className="mt-4 space-y-2 text-sm"><li className="flex justify-between gap-3"><span>Assignments awaiting review</span><strong>{pendingReviewCount}</strong></li><li className="flex justify-between gap-3"><span>Students with overdue assignments</span><strong>{overdueStudents}</strong></li></ul>}
            <Link to="?section=submissions" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[var(--accent)]">Open submissions <span aria-hidden="true">→</span></Link>
          </article>
        </div>
        <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-bold">Roadmap progress</h2><p className="mt-1 text-sm text-[var(--foreground-muted)]">Progress is based on required class learning nodes.</p></div><Link to="?section=roadmaps" className="text-sm font-semibold text-[var(--accent)]">View roadmaps</Link></div>
          {teacherDashboardLoading ? <p role="status" className="mt-4 text-sm">Loading roadmap progress…</p> : teacherDashboardError ? <p role="alert" className="mt-4 text-sm">Progress unavailable <button type="button" onClick={() => setTeacherDashboardAttempt(value => value + 1)} className="font-semibold text-[var(--accent)] underline">Retry</button></p> : teacherDashboard?.roadmaps.length ? <ul className="mt-4 grid gap-3 sm:grid-cols-2">{teacherDashboard.roadmaps.map(row => <li key={row.allocationId} className="rounded-xl bg-[var(--surface-muted)] p-3"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{row.title}</p><p className="mt-1 text-xs text-[var(--foreground-muted)]">{row.status === "UNAVAILABLE" ? "Published data unavailable" : `${row.completed} of ${row.total} node completions`}</p></div><span className="shrink-0 text-sm font-bold">{row.status === "UNAVAILABLE" || row.total === 0 ? "—" : `${Math.round(row.completed / row.total * 100)}%`}</span></div></li>)}</ul> : <div className="mt-4 flex items-center gap-3"><CheckCircle2 size={18} className="text-emerald-600" aria-hidden="true"/><span className="text-sm">No applicable roadmap progress data yet.</span></div>}
        </article>
        <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"><div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-bold">Students</h2><p className="mt-1 text-sm text-[var(--foreground-muted)]">Open a learner profile to review class progress.</p></div><Link to="?section=students" className="text-sm font-semibold text-[var(--accent)]">View all students</Link></div><div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{(classroom.students ?? []).slice(0, 6).map(student => <Link key={student.userId} to={`?section=students&studentId=${encodeURIComponent(student.userId)}`} className="rounded-xl border border-[var(--border)] p-3 text-sm font-semibold hover:bg-[var(--surface-muted)]">{student.displayName}<span className="ml-2 text-xs font-normal text-[var(--foreground-muted)]">View detail</span></Link>)}</div></article>
        <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"><div className="flex items-center justify-between gap-3"><div><h2 className="flex items-center gap-2 text-lg font-bold"><Trophy size={18} className="text-amber-600" aria-hidden="true"/>Class leaderboard</h2><p className="mt-1 text-sm text-[var(--foreground-muted)]">Combined class score from progress, graded quizzes, graded assignments and on-time work.</p></div><span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-semibold">Teacher view</span></div>
          {leaderboardLoading ? <p role="status" className="mt-4 text-sm text-[var(--foreground-muted)]">Calculating class ranking…</p> : leaderboardError ? <p role="alert" className="mt-4 text-sm">{leaderboardError} <button type="button" onClick={() => setLeaderboardAttempt(value => value + 1)} className="font-semibold text-[var(--accent)] underline">Retry</button></p> : !rankedStudents.length ? <p role="status" className="mt-4 rounded-xl bg-[var(--surface-muted)] p-4 text-sm text-[var(--foreground-muted)]">Not enough comparable graded data for an official ranking yet. Students with incomplete components are kept provisional.</p> : <ol className="mt-4 divide-y divide-[var(--border)]">{displayedLeaderboard.map(row => <li key={row.studentId} className="flex items-center justify-between gap-3 py-3"><div className="flex min-w-0 items-center gap-3"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--surface-muted)] text-sm font-bold">{row.rank ?? "—"}</span><div className="min-w-0"><p className="truncate font-semibold">{row.displayName}</p>{row.provisional && <p className="text-xs text-amber-700">Provisional · awaiting comparable results</p>}</div></div><span className="shrink-0 text-sm font-bold">{row.score === null ? "—" : `${row.score.toFixed(2)} / 100`}</span></li>)}</ol>}
          {!leaderboardLoading && !leaderboardError && leaderboardRows.length > 5 && <button type="button" onClick={() => setLeaderboardExpanded(true)} className="mt-3 rounded-lg px-3 py-2 text-sm font-semibold text-[var(--accent)] hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]">View full leaderboard</button>}
        </article>
        <Dialog open={leaderboardExpanded} onClose={() => setLeaderboardExpanded(false)} fullWidth maxWidth="lg" aria-labelledby="full-leaderboard-title" slotProps={{ paper: { sx: { borderRadius: 4, background: "var(--surface)", color: "var(--foreground)", fontFamily: "inherit" } } }}><div className="space-y-4 p-5 sm:p-7"><header><p className="text-xs font-semibold uppercase tracking-wide text-[var(--foreground-muted)]">Teacher view · combined class ranking</p><h2 id="full-leaderboard-title" className="mt-1 text-2xl font-bold">Class leaderboard</h2><p className="mt-2 text-sm text-[var(--foreground-muted)]">40% learning progress · 30% best graded quiz · 20% current graded assignment · 10% on-time work. Provisional students have no official rank.</p></header><div className="overflow-x-auto rounded-xl border border-[var(--border)]"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-[var(--surface-muted)] text-xs text-[var(--foreground-muted)]"><tr><th className="p-3">Rank</th><th className="p-3">Student</th><th className="p-3">Combined</th><th className="p-3">Progress</th><th className="p-3">Quiz</th><th className="p-3">Assignment</th><th className="p-3">On time</th></tr></thead><tbody>{[...leaderboardRows].sort((a, b) => a.provisional === b.provisional ? (a.rank ?? Number.MAX_SAFE_INTEGER) - (b.rank ?? Number.MAX_SAFE_INTEGER) : a.provisional ? 1 : -1).map(row => <tr key={row.studentId} className="border-t border-[var(--border)]"><td className="p-3 font-bold">{row.rank ?? "—"}</td><td className="p-3"><Link onClick={() => setLeaderboardExpanded(false)} to={`?section=students&studentId=${encodeURIComponent(row.studentId)}`} className="font-semibold text-[var(--accent)] hover:underline">{row.displayName}</Link>{row.provisional && <span className="ml-2 text-xs text-amber-700">Provisional</span>}</td><td className="p-3 font-bold">{row.score === null ? "—" : `${row.score.toFixed(2)} / 100`}</td><td className="p-3">{row.learningProgress === null ? "—" : `${row.learningProgress.toFixed(2)}%`}</td><td className="p-3">{row.quizPerformance === null ? "—" : `${row.quizPerformance.toFixed(2)}%`}</td><td className="p-3">{row.assignmentPerformance === null ? "—" : `${row.assignmentPerformance.toFixed(2)}%`}</td><td className="p-3">{row.onTimeCompletion === null ? "—" : `${row.onTimeCompletion.toFixed(2)}%`}</td></tr>)}</tbody></table></div><div className="flex justify-end"><button type="button" onClick={() => setLeaderboardExpanded(false)} className="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-semibold hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]">Close</button></div></div></Dialog>
      </section>}
      {section === "overview" && !classroom.owner && <StudentClassWorkspace classId={classId} section="overview" progress={classProgress} progressLoading={classProgressLoading} progressError={classProgressError} retryProgress={() => setClassProgressAttempt(value => value + 1)} />}
      {!classroom.owner && section === "deadlines" && <StudentClassWorkspace classId={classId} section="deadlines" progress={classProgress} progressLoading={classProgressLoading} progressError={classProgressError} retryProgress={() => setClassProgressAttempt(value => value + 1)} />}
      {!classroom.owner && section === "submissions" && <StudentClassWorkspace classId={classId} section="submissions" progress={classProgress} progressLoading={classProgressLoading} progressError={classProgressError} retryProgress={() => setClassProgressAttempt(value => value + 1)} />}
      {!classroom.owner && section === "leaderboard" && classroom.studentLeaderboardEnabled && <StudentClassWorkspace classId={classId} section="leaderboard" progress={classProgress} progressLoading={classProgressLoading} progressError={classProgressError} retryProgress={() => setClassProgressAttempt(value => value + 1)} />}
      {section === "settings" && classroom.owner && <ClassSettings key={classId} classroom={classroom} workspace onSaved={saved => setClassroom(current => ({ ...saved, studentProfiles: saved.studentProfiles ?? (current?.classId === saved.classId ? current.studentProfiles : undefined) }))} onLeft={() => navigate("/classes", { replace: true })} />}
      {section === "roadmaps" && <section className="space-y-5">
        <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row"><div className="min-w-0 flex-1"><h2 className="text-xl font-bold">Roadmaps for this class</h2><p className="mt-1 text-sm text-[var(--foreground-muted)]">Each class uses the roadmap’s current Published content. Publishing an update makes it available to every class using that roadmap.</p></div><span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--accent)]"><Link2 size={14} aria-hidden="true"/>{allocations.length} {allocations.length === 1 ? "roadmap linked" : "roadmaps linked"}</span></div>
         {classroom.owner && <div className="flex flex-wrap gap-3 rounded-xl bg-[var(--surface-muted)] p-3">
          <label className="sr-only" htmlFor="allocation-roadmap-id">Published roadmap</label>
          <select id="allocation-roadmap-id" value={roadmapId} disabled={busy} onChange={event => setRoadmapId(event.target.value)} className="w-full min-w-0 flex-auto rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 text-sm sm:w-auto sm:flex-1 focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
            <option value="">Select a published roadmap</option>
            {assignableRoadmaps.map(roadmap => <option key={roadmap.id} value={roadmap.id}>{roadmap.name}</option>)}
          </select>
           {allocationGroups.length > 0 && <><label className="sr-only" htmlFor="allocation-group-id">Assign to group</label><select id="allocation-group-id" value={groupId} disabled={busy} onChange={event => setGroupId(event.target.value)} className="w-full min-w-0 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 text-sm sm:w-auto focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><option value="">Whole class</option>{allocationGroups.map(group => <option key={group.groupId} value={group.groupId}>{group.name}</option>)}</select></>}
          <button onClick={assignRoadmap} disabled={busy || !roadmapId.trim()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50"><Plus size={17} aria-hidden="true"/>{busy ? "Assigning…" : "Assign roadmap"}</button>
        </div>}
        </div>
        {allocationLoading ? <p role="status" className="p-5 text-sm text-[var(--foreground-muted)]">Loading class roadmaps…</p> : allocationLoadError ? <p role="alert" className="rounded-xl border border-danger-500/30 bg-danger-500/10 p-5 text-sm text-danger-600 dark:text-danger-500">{allocationLoadError} <button type="button" onClick={() => setAllocationAttempt(n => n + 1)} className="font-semibold underline">Retry roadmaps</button></p> : !allocations.length ? <p className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--foreground-muted)]">No roadmaps assigned yet.</p> : <ul className="space-y-6">
          {allocations.map(allocation => {
            const isUnpublished = unpublishedRoadmaps.includes(allocation.roadmapId);
            return <li key={allocation.allocationId} className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4 bg-[var(--surface-muted)]/60 p-5">
                <div className="min-w-0 flex-1 space-y-2"><p className="wrap-anywhere text-lg font-bold">{publishedNames[allocation.roadmapId] || "Untitled roadmap"}</p><div className="flex flex-wrap gap-2 text-xs font-semibold"><span className="rounded-full bg-[var(--surface)] px-2.5 py-1 text-[var(--accent)]">{isUnpublished ? "No Published content" : "Current Published"}</span><span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] px-2.5 py-1 text-[var(--foreground-muted)]"><Users size={13} aria-hidden="true"/>{allocation.groupId ? allocationGroups.find(group => group.groupId === allocation.groupId)?.name || "Legacy group allocation" : "Whole class"}</span></div></div>
                <div className="flex flex-wrap gap-2">
                  <Link to={`/roadmap/${encodeURIComponent(allocation.roadmapId)}?classId=${encodeURIComponent(classId)}&allocationId=${encodeURIComponent(allocation.allocationId)}`} className="rounded-xl bg-[var(--accent)] px-3.5 py-2 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]">Open roadmap for this class</Link>
                  {!classroom.owner && <Link to={`/classes/${encodeURIComponent(classId)}/roadmaps/${encodeURIComponent(allocation.allocationId)}`} className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-sm font-semibold text-[var(--accent)] transition-colors hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]">View allocation</Link>}
                </div>
              </div>
              {isUnpublished ? (
                <p role="status" className="border-t border-[var(--border)] px-5 py-4 text-sm text-[var(--foreground-muted)]">This roadmap has no Published content. Its owner needs to publish a version before learners can open its learning content.</p>
              ) : (
                <div className="border-t border-[var(--border)] bg-[var(--background)]/40 p-4 sm:p-5">
                  {classroom.owner
                    ? <UnifiedLearningPlan key={allocation.allocationId} allocation={allocation} owner onSaved={updated => setAllocations(prev => prev.map(item => item.allocationId === updated.allocationId ? updated : item))} />
                    : <StudentLearningPlan key={allocation.allocationId} allocation={allocation} />}
                </div>
              )}
            </li>;
          })}
        </ul>}
      </section>}
      {confirm && <Dialog open fullWidth maxWidth="xs" aria-labelledby="membership-title" onClose={() => { if (!busy) { setConfirm(null); setError(""); } }} slotProps={{ paper: { sx: { borderRadius: 4, background: "var(--surface)", color: "var(--foreground)", fontFamily: "inherit" } } }}><div className="space-y-4 p-6">
        <h2 id="membership-title" className="wrap-anywhere text-xl font-bold">{`Remove ${confirm.displayName}?`}</h2>
        <p className="text-sm">This student will lose access to the class.</p>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <div className="flex gap-3"><button disabled={busy} onClick={changeMembership} className="rounded-lg bg-red-600 px-4 py-2 text-white disabled:opacity-50">{busy ? "Updating..." : "Confirm"}</button>
          <button disabled={busy} onClick={() => { setConfirm(null); setError(""); }} className="rounded-lg border border-[var(--border)] px-4 py-2">Cancel</button></div>
      </div></Dialog>}
      {section === "students" && classroom.owner && <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="min-w-0">{selectedStudentId ? <StudentLearningDetail key={`${classId}-${selectedStudentId}`} classId={classId} studentId={selectedStudentId}/> : <ClassStudentRoster key={classId} students={classroom.students ?? []} profiles={classroom.studentProfiles} count={classroom.studentCount} owner={classroom.owner} busy={busy} onRemove={student => { setError(""); setConfirm(student); }} onSelect={student => navigate(`?section=students&studentId=${encodeURIComponent(student.userId)}`)}/>}</div>
        {!selectedStudentId && <ClassGroups key={`groups-${classId}`} classId={classId} owner={classroom.owner} students={classroom.students ?? []} />}
      </div>}
      {section === "announcements" && <section aria-label="Announcements"><ClassAnnouncements key={`announcements-${classId}`} classId={classId} owner={classroom.owner} /></section>}
      {section === "submissions" && classroom.owner && <section className="space-y-4">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"><div className="flex items-center gap-3"><ClipboardList size={20} className="text-[var(--accent)]" aria-hidden="true"/><div><h2 className="text-xl font-bold">Class submissions</h2><p className="mt-1 text-sm text-[var(--foreground-muted)]">Assignment rounds and past-due work across current class allocations.</p></div></div>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">{[["Submitted rounds", submissionSummary.submitted], ["Awaiting review", submissionSummary.pending], ["Graded", submissionSummary.graded], ["Late or missing", submissionSummary.lateOrMissing]].map(([label, value]) => <div key={label} className="rounded-xl bg-[var(--surface-muted)] px-3 py-2.5"><p className="text-xs text-[var(--foreground-muted)]">{label}</p><p className="mt-1 text-lg font-bold">{value}</p></div>)}</div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><label className="sr-only" htmlFor="submission-search">Search assignment</label><input id="submission-search" value={submissionQuery} onChange={event => setSubmissionQuery(event.target.value)} placeholder="Search assignment…" className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-[var(--accent)]"/><label className="sr-only" htmlFor="submission-student">Filter by student</label><select id="submission-student" value={submissionStudent} onChange={event => setSubmissionStudent(event.target.value)} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"><option value="ALL">All students</option>{[...new Map(submissionRows.map(row => [row.studentId, row.studentName])).entries()].map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select><label className="sr-only" htmlFor="submission-roadmap">Filter by roadmap</label><select id="submission-roadmap" value={submissionRoadmap} onChange={event => setSubmissionRoadmap(event.target.value)} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"><option value="ALL">All roadmaps</option>{[...new Map(submissionRows.map(row => [row.roadmapId, row.roadmapTitle])).entries()].map(([id, title]) => <option key={id} value={id}>{title}</option>)}</select><label className="sr-only" htmlFor="submission-status">Filter submission state</label><select id="submission-status" value={submissionStatus} onChange={event => setSubmissionStatus(event.target.value)} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"><option value="ALL">All statuses</option><option value="PENDING">Pending review / open</option><option value="GRADED">Graded</option><option value="MISSING">Missing after deadline</option><option value="LATE">Submitted late</option></select></div>
        </div>
        {submissionLoading ? <p role="status" className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">Loading class submissions…</p> : submissionError ? <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-800">{submissionError} <button type="button" onClick={() => setSubmissionAttempt(value => value + 1)} className="font-semibold underline">Retry</button></div> : <div className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)]"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-[var(--surface-muted)] text-xs text-[var(--foreground-muted)]"><tr><th scope="col" className="p-4">Student</th><th scope="col" className="p-4">Assignment</th><th scope="col" className="p-4">Submitted</th><th scope="col" className="p-4">Status</th><th scope="col" className="p-4">Grade</th><th scope="col" className="p-4">Action</th></tr></thead><tbody>{visibleSubmissionRows.map((row, index) => <tr key={row.submissionId ?? `${row.studentId}-${row.allocationId}-${row.logicalActivityId}-${index}`} className="border-t border-[var(--border)]"><td className="p-4 font-medium">{row.studentName}</td><td className="p-4"><p className="font-semibold">{row.title}</p><p className="mt-1 text-xs text-[var(--foreground-muted)]">Round {row.round ?? "—"}</p></td><td className="p-4 text-[var(--foreground-muted)]">{row.submittedAt ? new Date(row.submittedAt).toLocaleString() : "—"}</td><td className="p-4"><span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-semibold">{row.late ? "Late · " : ""}{row.status}</span></td><td className="p-4">{row.grade ?? "—"}</td><td className="p-4">{row.submissionId && <Link to={`/roadmap/${encodeURIComponent(row.roadmapId)}/assignments/${encodeURIComponent(row.assignmentId)}/submissions?allocationId=${encodeURIComponent(row.allocationId)}&logicalActivityId=${encodeURIComponent(row.logicalActivityId)}&returnTo=${encodeURIComponent(`/classes/${classId}?section=submissions`)}`} className="font-semibold text-[var(--accent)] underline">Review</Link>}</td></tr>)}</tbody></table>{!filteredSubmissionRows.length ? <p role="status" className="p-8 text-center text-sm text-[var(--foreground-muted)]">No submissions or matching work yet.</p> : submissionPageCount > 1 && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] p-3"><p className="text-sm text-[var(--foreground-muted)]">Page {submissionPage} of {submissionPageCount} · {filteredSubmissionRows.length} matching rows</p><div className="flex gap-2"><button type="button" aria-label="Previous submissions" disabled={submissionPage <= 1} onClick={() => setSubmissionPage(page => Math.max(1, page - 1))} className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm font-semibold disabled:opacity-50">Previous</button><button type="button" aria-label="Next submissions" disabled={submissionPage >= submissionPageCount} onClick={() => setSubmissionPage(page => Math.min(submissionPageCount, page + 1))} className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm font-semibold disabled:opacity-50">Next</button></div></div>}</div>}
      </section>}
    </>}
  </div></main>;
}
