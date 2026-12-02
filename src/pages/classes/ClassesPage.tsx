import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, BookOpen, CalendarClock, ClipboardList, FileText, GraduationCap, Grid2X2, Layers, List, Map, Plus, Search, Users, UserRoundPlus } from "lucide-react";
import thumbnail from "../../assets/class-learning-thumbnail.png";
import { Link, useNavigate } from "react-router-dom";
import { useKeycloak } from "../../lib/keycloak-provider";
import ClassForm from "../../features/classes/ClassForm";
import PageHeader from "../../components/PageHeader/PageHeader";
import JoinClassModal from "./JoinClassModal";
import RoadmapPagination from "../../features/roadmap/components/dashboard/RoadmapPagination";
import { classBanner } from "../../features/classes/class-banners";
import { classError, classroomService, type Classroom, type ClassInput, type UpcomingClassItem } from "../../features/classes/class.service";

const dashboardDate = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });
const UPCOMING_PAGE_SIZE = 3;
// Decorative subject accents, independent of assignment status or urgency.
const learningIconTones = [
  "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-200",
  "bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-200",
  "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-200",
];

function useDashboardSection<T>(load: () => Promise<T>, enabled: boolean, userId?: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setData(undefined);
    setError(false);
    if (enabled) {
      load().then(value => { if (active) setData(value); })
        .catch(() => { if (active) setError(true); });
    }
    return () => { active = false; };
  }, [load, enabled, attempt, userId]);
  return { data, error, retry: () => setAttempt(value => value + 1) };
}

function assignmentLink(item: UpcomingClassItem) {
  const query = new URLSearchParams({
    classId: item.classId, allocationId: item.allocationId, logicalActivityId: item.logicalActivityId,
  });
  return `/roadmap/${encodeURIComponent(item.roadmapId)}/assignments/${encodeURIComponent(item.assignmentId)}/submit?${query}`;
}

function TeacherAvatar({ src }: { src?: string }) {
  const [failedSrc, setFailedSrc] = useState<string>();
  return <img src={src && src !== failedSrc ? src : thumbnail} alt=""
    onError={() => setFailedSrc(src)} width={38} height={38} decoding="async"
    className="absolute right-3 -top-5 size-10 rounded-full border-2 border-[var(--surface)] bg-[var(--surface)] object-cover shadow-sm" />;
}

export default function ClassesPage() {
  const { keycloak } = useKeycloak();
  const roles = keycloak.tokenParsed?.realm_access?.roles || [];
  const teacher = roles.includes("TEACHER");
  const student = roles.includes("STUDENT");
  const userId = keycloak.tokenParsed?.sub;
  const upcoming = useDashboardSection(classroomService.upcoming, student, userId);
  const [upcomingPage, setUpcomingPage] = useState(1);
  const upcomingItems = upcoming.data?.items ?? [];
  const upcomingPageCount = Math.ceil(upcomingItems.length / UPCOMING_PAGE_SIZE);
  const currentUpcomingPage = Math.min(upcomingPage, Math.max(1, upcomingPageCount));
  const upcomingStart = (currentUpcomingPage - 1) * UPCOMING_PAGE_SIZE;
  const visibleUpcoming = upcomingItems.slice(upcomingStart, upcomingStart + UPCOMING_PAGE_SIZE);
  const recent = useDashboardSection(classroomService.recentContent, teacher || student, keycloak.tokenParsed?.sub);
  const [classes, setClasses] = useState<Classroom[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [sortByName, setSortByName] = useState(false);
  const showRoleFilter = (teacher && student) || (classes.some(c => c.owner) && classes.some(c => !c.owner));
  const [listView, setListView] = useState(false);
  const teachingCount = classes.filter(c => c.owner).length;
  const enrolledCount = classes.length - teachingCount;
  const navigate = useNavigate();
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    const visibleClasses = classes.filter(c =>
      (roleFilter === "all" || c.owner === (roleFilter === "teaching"))
      && `${c.name} ${c.description ?? ""}`.toLocaleLowerCase().includes(query),
    );
    return sortByName ? visibleClasses.sort((a, b) => a.name.localeCompare(b.name, "en")) : visibleClasses;
  }, [classes, search, roleFilter, sortByName]);

  useEffect(() => {
    setUpcomingPage(1);
  }, [userId]);

  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    classroomService.list().then(data => { if (active) setClasses(data); })
      .catch(e => { if (active) setError(classError(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reload]);

  async function create(input: ClassInput) {
    setBusy(true); setError("");
    try { const classroom = await classroomService.create(input); navigate(`/classes/${classroom.classId}`); }
    catch (e) { setError(classError(e)); }
    finally { setBusy(false); }
  }

  const focusStyle = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]";
  const controlStyle = `rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm font-semibold ${focusStyle}`;

  const filters = [
    { value: "all", label: "All classes", count: classes.length, icon: Grid2X2, visible: true },
    { value: "teaching", label: "Teaching", count: teachingCount, icon: Users, visible: showRoleFilter || teacher },
    { value: "enrolled", label: "Enrolled", count: enrolledCount, icon: GraduationCap, visible: showRoleFilter || student },
  ];
  const studyLinks = [
    { to: "/dashboard", label: "Roadmaps", description: "Explore your learning roadmaps.", icon: Map },
    { to: teacher ? "/assignments/teacher" : "/assignments/student", label: "Assignments", description: "Open your assignments.", icon: ClipboardList },
    { to: teacher ? "/flashcards/teacher" : "/flashcards/student", label: "Flashcards", description: "Review your flashcards.", icon: Layers },
  ];

  return (
    <div className="min-h-screen bg-[var(--background)] font-sans text-[var(--foreground)]">
      <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-10">
          <PageHeader
            eyebrow="Classroom space"
            title="My classes"
            description={teacher ? "Create classes, invite students and manage what each class is learning." : "Join your classes, keep up with assignments and open what your teachers share."}
            actions={(teacher || student) && <>
              {student && <button type="button" onClick={() => setJoining(true)} className={`${controlStyle} inline-flex items-center gap-2 text-[var(--accent)] hover:bg-[var(--surface-muted)]`}>
                <UserRoundPlus size={17} aria-hidden="true" />Join a class
              </button>}
              {teacher && <button type="button" onClick={() => setCreating(true)} className={`inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] ${focusStyle}`}>
                <Plus size={17} aria-hidden="true" />Create class
              </button>}
            </>}
          />
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div role="group" aria-label="Filter classes by role" className="flex flex-wrap items-center gap-2">
              {filters.filter(filter => filter.visible).map(({ value, label, count, icon: Icon }) => (
                <button key={value} type="button" onClick={() => setRoleFilter(value)} aria-pressed={roleFilter === value}
                  className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3 py-2 text-sm font-bold ${focusStyle} ${roleFilter === value ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]" : "border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)]"}`}>
                  <Icon size={16} aria-hidden="true" />
                  {label}<span className="rounded-full bg-[var(--surface-muted)] px-1.5 text-xs text-[var(--foreground)]">{count}</span>
                </button>
              ))}
            </div>
            <div className="relative w-full lg:max-w-md">
              <label className="sr-only" htmlFor="class-search">Find a class</label>
              <Search aria-hidden="true" size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--foreground-muted)]" />
              <input id="class-search" type="search" value={search} onChange={event => setSearch(event.target.value)}
                placeholder="Search classes by name or description" className={`${controlStyle} w-full pl-10 font-normal`} />
            </div>
          </div>

          {error && <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-red-800">
            {error} <button type="button" onClick={() => setReload(n => n + 1)} className={`ml-2 font-bold underline ${focusStyle}`}>Retry</button>
          </div>}
          {creating && <ClassForm busy={busy} onSave={create} onCancel={() => setCreating(false)} />}
          {joining && <JoinClassModal onClose={() => setJoining(false)} />}

          {student && <section aria-labelledby="upcoming-title" className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
            <h2 id="upcoming-title" className="flex items-center gap-2 text-xl font-extrabold"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-200"><ClipboardList size={20} aria-hidden="true" /></span>Upcoming assignments</h2>
            {upcoming.error ? <p role="alert">Unable to load upcoming assignments. <button type="button" onClick={upcoming.retry} className="underline">Retry</button></p>
              : !upcoming.data ? <p role="status">Loading assignments…</p>
              : upcoming.data.items.length === 0 ? <p className="text-sm text-[var(--foreground-muted)]">You have no upcoming assignments.</p>
              : <><ul className="divide-y divide-[var(--border)]">
                  {visibleUpcoming.map((item, index) => <li key={assignmentLink(item)}>
                    <Link to={assignmentLink(item)} className={`grid grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 rounded-xl px-2 py-4 hover:bg-[var(--surface-muted)] sm:grid-cols-[2.5rem_minmax(0,1fr)_auto] ${focusStyle}`}>
                      <span aria-hidden="true" className={`grid size-10 shrink-0 place-items-center rounded-full ${learningIconTones[(upcomingStart + index) % learningIconTones.length]}`}>
                        <ClipboardList size={20} strokeWidth={1.75} />
                      </span>
                      <span className="min-w-0"><span className="block wrap-anywhere font-bold">{item.title}</span><span className="text-sm text-[var(--foreground-muted)]">{item.className}</span></span>
                      <span className="col-start-2 inline-flex items-center gap-1.5 text-sm text-[var(--accent)] sm:col-start-3">
                        <CalendarClock size={15} aria-hidden="true" className="shrink-0" />
                        <time dateTime={item.dueAt}>{dashboardDate.format(new Date(item.dueAt))}</time>
                      </span>
                    </Link>
                  </li>)}
                </ul>
                {upcomingPageCount > 1 && <RoadmapPagination label="Upcoming assignments" page={currentUpcomingPage}
                  totalPages={upcomingPageCount} totalElements={null} onPage={setUpcomingPage} />}
              </>}
          </section>}

          <section aria-labelledby="study-links-title" className="space-y-3">
            <h2 id="study-links-title" className="flex items-center gap-2 text-lg font-extrabold"><GraduationCap size={20} aria-hidden="true" className="text-[var(--accent)]" />StudyMap learning tools</h2>
            <ul className="grid gap-3 sm:grid-cols-3">
              {studyLinks.map(({ to, label, description, icon: Icon }) => <li key={to}>
                <Link to={to} className={`flex h-full gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 hover:border-[var(--accent)] ${focusStyle}`}>
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--surface-muted)] text-[var(--accent)]"><Icon size={17} aria-hidden="true" /></span>
                  <span><span className="block font-extrabold">{label}</span><span className="block text-sm text-[var(--foreground-muted)]">{description}</span></span>
                </Link>
              </li>)}
            </ul>
          </section>

          <section aria-labelledby="class-list-title" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="class-list-title" className="flex items-center gap-2 text-xl font-extrabold"><Grid2X2 size={18} aria-hidden="true" className="text-[var(--accent)]" />Class list</h2>
              {classes.length > 0 && <div className="flex items-center gap-2">
                <select aria-label="Sort classes" value={sortByName ? "name" : "default"} onChange={event => setSortByName(event.target.value === "name")} className={controlStyle}>
                  <option value="default">Newest first</option>
                  <option value="name">Class name A–Z</option>
                </select>
                <button type="button" aria-label="List view" aria-pressed={listView} onClick={() => setListView(value => !value)} className={`${controlStyle} hidden sm:inline-flex`}>
                  {listView ? <Grid2X2 size={17} aria-hidden="true" /> : <List size={17} aria-hidden="true" />}
                </button>
              </div>}
            </div>
            {loading && <p role="status" className="text-[var(--foreground-muted)]">Loading classes…</p>}
            {!loading && !error && !classes.length && <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-5 py-12 text-center">
              <h3 className="text-lg font-bold">No classes yet</h3>
              <p className="mt-2 text-[var(--foreground-muted)]">{teacher ? "Create your first class and invite students." : "Enter a class code or follow an invitation from your teacher."}</p>
            </div>}
            {!loading && classes.length > 0 && !filtered.length && <p role="status" className="rounded-xl bg-[var(--surface)] p-6 text-center text-[var(--foreground-muted)]">
              No matching classes. <button type="button" onClick={() => { setSearch(""); setRoleFilter("all"); }} className={`font-bold text-[var(--accent)] underline ${focusStyle}`}>Clear filters</button>
            </p>}
            {!loading && filtered.length > 0 && <ul className={`grid gap-4 ${listView ? "" : "sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"}`}>
              {filtered.map(c => {
                // Keep each classroom's visual identity across searches and sorting.
                const banner = classBanner(c.classId, c.bannerId);
                const next = upcoming.data?.nextByClass[c.classId];
                return <li key={c.classId} className="min-w-0">
                  <article className={`group relative flex h-full flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] transition-colors hover:border-[var(--accent)] ${focusStyle} ${listView ? "sm:flex-row" : ""}`}>
                    <Link to={`/classes/${c.classId}`} aria-label={`Open class ${c.name}`} className={`absolute inset-0 z-10 rounded-2xl ${focusStyle}`} />
                    <div className={`relative isolate min-h-28 overflow-hidden px-4 py-4 text-ink-700 ${listView ? "sm:w-64 sm:shrink-0" : ""}`}>
                      <img src={banner.src} alt="" loading="lazy" decoding="async" className="absolute inset-0 -z-20 h-full w-full object-cover" />
                      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-r from-white/90 via-white/75 to-white/15" />
                      <h3 className="wrap-anywhere text-lg leading-snug font-semibold">{c.name}</h3>
                      <span className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium"><Users size={14} aria-hidden="true" />{c.studentCount} {c.studentCount === 1 ? "student" : "students"}</span>
                    </div>
                    <div className="relative flex min-h-24 flex-1 flex-col px-4 pt-6 pb-3">
                      {!listView && <TeacherAvatar src={c.teacherProfile?.avatarUrl} />}
                      <p className="mb-1 text-sm font-bold">{c.teacherProfile?.displayName?.trim() || "Class teacher"}</p>
                      {next && <Link to={assignmentLink(next)} className={`relative z-20 mb-2 rounded-lg bg-[var(--surface-muted)] p-2 text-sm hover:underline ${focusStyle}`}>
                        <time dateTime={next.dueAt} className="block font-bold text-[var(--accent)]">{dashboardDate.format(new Date(next.dueAt))}</time>
                        <span className="line-clamp-2 wrap-anywhere">{next.title}</span>
                      </Link>}
                      {c.description && <p className="mb-3 line-clamp-2 wrap-anywhere text-sm text-[var(--foreground-muted)]">{c.description}</p>}
                      <div className="mt-auto flex items-center justify-between gap-2 border-t border-[var(--border)] pt-2 text-xs font-bold">
                        <span className="text-[var(--foreground-muted)]">{c.owner ? "Teaching" : "Enrolled"}</span>
                        <span className="inline-flex items-center gap-1 whitespace-nowrap text-[var(--accent)] group-hover:underline">Open class <ArrowUpRight size={14} aria-hidden="true" /></span>
                      </div>
                    </div>
                  </article>
                </li>;
              })}
            </ul>}
          </section>

          {(teacher || student) && <section aria-labelledby="class-recent-title" className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
            <h2 id="class-recent-title" className="flex items-center gap-2 text-xl font-extrabold"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-200"><BookOpen size={20} aria-hidden="true" /></span>Latest resources and roadmaps</h2>
            {recent.error ? <p role="alert">Unable to load recent content. <button type="button" onClick={recent.retry} className="underline">Retry</button></p>
              : !recent.data ? <p role="status">Loading recent content…</p>
              : recent.data.length === 0 ? <p className="text-sm text-[var(--foreground-muted)]">No recent resources or roadmaps.</p>
              : <ul className="grid gap-3 sm:grid-cols-2">
                  {recent.data.map((item, index) => {
                    const query = new URLSearchParams({ classId: item.classId, allocationId: item.allocationId });
                    if (item.nodeId) query.set("nodeId", item.nodeId);
                    if (item.resourceId) query.set("resourceId", item.resourceId);
                    const to = `/roadmap/${encodeURIComponent(item.roadmapId)}?${query}`;
                    return <li key={to}>
                      <Link to={to} className={`group flex h-full items-center gap-3 rounded-xl bg-[var(--surface-muted)] p-3 hover:underline ${focusStyle}`}>
                        <span aria-hidden="true" className={`grid size-11 shrink-0 place-items-center rounded-xl ${learningIconTones[(index + (item.type === "RESOURCE_PUBLISHED" ? 2 : 0)) % learningIconTones.length]}`}>
                          {item.type === "RESOURCE_PUBLISHED" ? <FileText size={22} strokeWidth={1.75} /> : <Map size={22} strokeWidth={1.75} />}
                        </span>
                        <span className="min-w-0 flex-1">
                        <span className="block wrap-anywhere font-bold">{item.title}</span>
                        <span className="block text-sm text-[var(--foreground-muted)]">{item.className} · {item.type === "RESOURCE_PUBLISHED" ? "Resource" : "Roadmaps"} · <time dateTime={item.occurredAt}>{dashboardDate.format(new Date(item.occurredAt))}</time></span>
                        </span>
                        <ArrowUpRight size={17} aria-hidden="true" className="shrink-0 text-[var(--accent)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transform-none" />
                      </Link>
                    </li>;
                  })}
                </ul>}
          </section>}
      </main>
    </div>
  );
}
