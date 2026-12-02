import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import Dialog from "@mui/material/Dialog";
import ClassStudentRoster from "../../features/classes/ClassStudentRoster";
import ClassSettings from "../../features/classes/ClassSettings";
import { classBanner } from "../../features/classes/class-banners";
import ClassGroups from "../../features/classes/ClassGroups";
import ClassAnnouncements from "../../features/classes/ClassAnnouncements";
import { useUnseenAnnouncements } from "../../features/classes/use-unseen-announcements";
import { useKeycloak } from "../../lib/keycloak-provider";
import { classError, classroomService, type Classroom, type ClassStudent, type ClassRoadmapAllocation, type ClassGroup } from "../../features/classes/class.service";
import { RoadmapService } from "../../service/roadmap.service";
import ClassActivityPlacementPanel from "../../features/classes/ClassActivityPlacementPanel";
import ClassRoadmapChangeHistory from "../../features/classes/ClassRoadmapChangeHistory";
import ClassRedoRequirementsPanel from "../../features/classes/ClassRedoRequirementsPanel";
import ClassAllocationSchedule from "../../features/classes/ClassAllocationSchedule";
import { BookOpen, Users, Megaphone, Settings, Link2, Plus, ChevronDown } from "lucide-react";

async function loadAssignedRoadmapMetadata(classId: string, allocations: ClassRoadmapAllocation[]) {
  const remaining = new Set(allocations.map(row => row.allocationId));
  const names: Record<string, string> = {};
  const missing: string[] = [];
  for (let page = 1; remaining.size > 0; page += 1) {
    const { result } = await RoadmapService.getAccessibleRoadmaps({ page, size: 100 });
    for (const roadmap of result?.data ?? []) {
      if (roadmap.classId !== classId || !roadmap.allocationId || !remaining.delete(roadmap.allocationId)) continue;
      names[roadmap.allocationId] = roadmap.name;
      if (roadmap.hasPublished === false) missing.push(roadmap.id);
    }
    if (page >= (result?.totalPages ?? 1)) break;
  }
  return { names, missing };
}

export default function ClassDetailPage() {
  const [allocationGroups, setAllocationGroups] = useState<ClassGroup[]>([]);
  const [allocationGroupId, setAllocationGroupId] = useState("");
  const { classId = "" } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const sections = ["roadmaps", "people", "announcements", "settings"] as const;
  type Section = typeof sections[number];
  const requested = searchParams.get("section");
  const section: Section = sections.includes(requested as Section) ? requested as Section : "roadmaps";
  const [openAllocation, setOpenAllocation] = useState<string | null>(null);
  const navigate = useNavigate();
  const [classroom, setClassroom] = useState<Classroom | null>(null);
  const { keycloak } = useKeycloak();
  const userId = keycloak.subject ?? keycloak.tokenParsed?.sub;
  const announcementKey = userId && classroom?.classId === classId && !classroom.owner
    ? `memap:class-announcements-seen:${encodeURIComponent(userId)}:${encodeURIComponent(classId)}`
    : null;
  const unseenAnnouncements = useUnseenAnnouncements(announcementKey, classId, section === "announcements");
  const sectionNav = useRef<HTMLElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<ClassStudent | null>(null);
  const [reload, setReload] = useState(0);
  const [allocations, setAllocations] = useState<ClassRoadmapAllocation[]>([]);
  const [roadmapId, setRoadmapId] = useState("");
  const [publishedNames, setPublishedNames] = useState<Record<string, string>>({});
  const [unpublishedRoadmaps, setUnpublishedRoadmaps] = useState<string[]>([]);
  const [ownedRoadmaps, setOwnedRoadmaps] = useState<string[]>([]);
  const [assignableRoadmaps, setAssignableRoadmaps] = useState<Array<{ id: string; name: string }>>([]);
  const [allocationLoading, setAllocationLoading] = useState(true);
  const [allocationLoadError, setAllocationLoadError] = useState("");
  const [allocationAttempt, setAllocationAttempt] = useState(0);
  useEffect(() => {
    const nav = sectionNav.current; const active = nav?.querySelector('[aria-current="page"]');
    if (!nav || !active) return;
    const bounds = nav.getBoundingClientRect(), item = active.getBoundingClientRect();
    if (item.right > bounds.right) nav.scrollLeft += item.right - bounds.right;
    else if (item.left < bounds.left) nav.scrollLeft += item.left - bounds.left;
  }, [section, classroom?.classId]);

  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setClassroom(null); setEditing(false); setConfirm(null);
    classroomService.get(classId).then(data => { if (active) setClassroom(data); })
      .catch(e => { if (active) setError(classError(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [classId, reload]);

  useEffect(() => {
    if (!classroom || section !== "roadmaps") return;
    let active = true;
    setAllocationLoading(true); setAllocationLoadError("");
    Promise.all([classroomService.allocations(classId), classroomService.groups(classId), classroom.owner
      ? RoadmapService.getMyRoadmap({ page: 1, size: 100 }) : Promise.resolve(undefined)]).then(async ([rows, groups, roadmapPage]) => {
      if (!classroom.owner) {
        const { names, missing } = await loadAssignedRoadmapMetadata(classId, rows);
        if (active) {
          setAllocations(rows);
          setAllocationGroups(groups);
          setPublishedNames(names);
          setUnpublishedRoadmaps(missing);
        }
        return;
      }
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
      if (active) { setAllocations(rows); setAllocationGroups(groups); setPublishedNames(Object.fromEntries(publishedEntries)); setUnpublishedRoadmaps([...missing]); setOwnedRoadmaps(classroom.owner ? roadmapRows.filter(roadmap => roadmap.ownerId === classroom.ownerId).map(roadmap => roadmap.id) : []); setAssignableRoadmaps(eligible.filter((row): row is { id: string; name: string } => row !== null)); }
    }).catch(e => { if (active) setAllocationLoadError(classError(e)); })
      .finally(() => { if (active) setAllocationLoading(false); });
    return () => { active = false; };
  }, [classId, classroom, section, allocationAttempt]);

  async function assignRoadmap() {
    const value = roadmapId.trim();
    if (!value || busy) return;
    setBusy(true); setError("");
    try {
      if (allocationGroupId) await classroomService.createAllocation(classId, value, allocationGroupId);
      else await classroomService.createAllocation(classId, value);
      setRoadmapId("");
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
    <Link to="/classes" className="inline-flex rounded-lg text-[var(--foreground-muted)] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600">← My classes</Link>
    {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">{error}
      {!classroom && <button className="ml-3 underline" onClick={() => setReload(n => n + 1)}>Retry</button>}</div>}
    {loading && <p role="status">Loading class...</p>}
    {classroom && <>
      <header className="relative isolate flex min-h-56 flex-wrap items-start justify-between gap-4 overflow-hidden rounded-2xl border border-[var(--border)] bg-white p-6 text-ink-700 shadow-sm sm:p-8">
        <img src={classBanner(classroom.classId, classroom.bannerId).src} alt="" decoding="async"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-right" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-r from-white/95 via-white/85 to-white/25" />
        <div className="min-w-0 flex-1 basis-full sm:basis-0 sm:pr-6">
          <p className="flex flex-wrap items-center gap-3 text-sm">
            <span className="rounded-full bg-primary-50 px-3 py-1 font-bold text-primary-800">CLASSROOM</span>
            {classroom.academicTerm && <span className="text-ink-600">{classroom.academicTerm}</span>}
          </p>
          <h1 className="mt-3 max-w-4xl wrap-anywhere text-2xl font-semibold tracking-tight sm:text-3xl">{classroom.name}</h1>
          <p className="mt-3 text-sm text-ink-600">{classroom.teacherProfile?.displayName || "Teacher"} · {classroom.studentCount} {classroom.studentCount === 1 ? "student" : "students"}</p>
          <p className="mt-2 max-w-3xl whitespace-pre-wrap wrap-anywhere text-ink-600">{classroom.description}</p>
        </div>
        {classroom.owner && <button onClick={() => { setSearchParams({ section: "settings" }); setEditing(true); }} disabled={busy} className="self-start rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:opacity-50">Edit class</button>}
      </header>
      <nav ref={sectionNav} aria-label="Class sections" className="flex gap-2 overflow-x-auto border-b border-[var(--border)]">
        {([["roadmaps", "Roadmaps", BookOpen], ["people", "Students & groups", Users], ["announcements", "Announcements", Megaphone], ["settings", "Settings", Settings]] as const).map(([id, label, Icon]) => (
          <Link key={id} to={`?section=${id}`} aria-current={section === id ? "page" : undefined} className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600 ${section === id ? "border-primary-700 text-[var(--foreground)]" : "border-transparent text-[var(--foreground-muted)] hover:text-[var(--foreground)]"}`}>
            <Icon size={18} aria-hidden="true" />
            {label}
            {id === "announcements" && unseenAnnouncements > 0 && (
              <>
                <span aria-hidden="true" className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-danger-600 px-1 text-xs font-bold text-white tabular-nums">
                  {unseenAnnouncements > 99 ? "99+" : unseenAnnouncements}
                </span>
                <span className="sr-only">{`, ${unseenAnnouncements} new`}</span>
              </>
            )}
          </Link>
        ))}
      </nav>
      {section === "settings" && <ClassSettings key={classId} classroom={classroom} editRequested={editing} onEditingHandled={() => setEditing(false)} onSaved={saved => setClassroom(current => ({ ...saved, studentProfiles: saved.studentProfiles ?? (current?.classId === saved.classId ? current.studentProfiles : undefined) }))} onLeft={() => navigate("/classes", { replace: true })} />}
      {section === "roadmaps" && <section className="space-y-5">
        <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row"><div className="min-w-0 flex-1"><h2 className="text-xl font-bold">Roadmaps for this class</h2><p className="mt-1 text-sm text-[var(--foreground-muted)]">Each class uses the roadmap’s current Published content. Publishing an update makes it available to every class using that roadmap.</p></div><span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--accent)]"><Link2 size={14} aria-hidden="true"/>{allocations.length} {allocations.length === 1 ? "roadmap linked" : "roadmaps linked"}</span></div>
        {classroom.owner && <div className="flex flex-wrap gap-3 rounded-xl bg-[var(--surface-muted)] p-3">
          <label className="sr-only" htmlFor="allocation-roadmap-id">Published roadmap</label>
          <select id="allocation-roadmap-id" value={roadmapId} disabled={busy} onChange={event => setRoadmapId(event.target.value)} className="w-full min-w-0 flex-auto rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 text-sm sm:w-auto sm:flex-1 focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
            <option value="">Select a published roadmap</option>
            {assignableRoadmaps.map(roadmap => <option key={roadmap.id} value={roadmap.id}>{roadmap.name}</option>)}
          </select>
          <label className="sr-only" htmlFor="allocation-group-id">Assign to</label>
          <select id="allocation-group-id" value={allocationGroupId} disabled={busy} onChange={event => setAllocationGroupId(event.target.value)} className="min-w-40 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 text-[var(--foreground)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600">
            <option value="">Whole class</option>
            {allocationGroups.map(group => <option key={group.groupId} value={group.groupId}>{group.name}</option>)}
          </select>
          <button onClick={assignRoadmap} disabled={busy || !roadmapId.trim()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50"><Plus size={17} aria-hidden="true"/>{busy ? "Assigning…" : "Assign roadmap"}</button>
        </div>}
        </div>
        {allocationLoading ? <p role="status" className="p-5 text-sm text-[var(--foreground-muted)]">Loading class roadmaps…</p> : allocationLoadError ? <p role="alert" className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">{allocationLoadError} <button type="button" onClick={() => setAllocationAttempt(n => n + 1)} className="font-semibold text-[var(--accent)] underline">Retry roadmaps</button></p> : !allocations.length ? <p className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--foreground-muted)]">No roadmaps assigned yet.</p> : <ul className="space-y-4">
          {allocations.map(allocation => {
            return <li key={allocation.allocationId} className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
              <div className="flex flex-wrap items-center justify-between gap-4 bg-[var(--surface-muted)]/60 p-5">
                <div className="min-w-0 flex-1 space-y-2"><p className="wrap-anywhere text-lg font-bold">{classroom.owner ? publishedNames[allocation.roadmapId] || "Untitled roadmap" : publishedNames[allocation.allocationId] || "Roadmap name unavailable"}</p><div className="flex flex-wrap gap-2 text-xs font-semibold"><span className="rounded-full bg-[var(--surface)] px-2.5 py-1 text-[var(--accent)]">{unpublishedRoadmaps.includes(allocation.roadmapId) ? "No Published content" : "Current Published"}</span><span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] px-2.5 py-1 text-[var(--foreground-muted)]"><Users size={13} aria-hidden="true"/>{allocation.groupId ? allocationGroups.find(group => group.groupId === allocation.groupId)?.name ?? "Group unavailable" : "Whole class"}</span></div></div>
                <div className="flex flex-wrap gap-2">
                  <Link to={unpublishedRoadmaps.includes(allocation.roadmapId) && ownedRoadmaps.includes(allocation.roadmapId)
                    ? `/roadmap/${encodeURIComponent(allocation.roadmapId)}`
                    : `/roadmap/${encodeURIComponent(allocation.roadmapId)}?classId=${encodeURIComponent(classId)}&allocationId=${encodeURIComponent(allocation.allocationId)}`} className="rounded-xl bg-[var(--accent)] px-3 py-2 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]">Open roadmap</Link>
                  <Link to={`${classroom.owner ? "/assignments/teacher" : "/assignments/student"}?classId=${encodeURIComponent(classId)}&roadmapId=${encodeURIComponent(allocation.roadmapId)}&allocationId=${encodeURIComponent(allocation.allocationId)}`} className="rounded-xl border border-ink-300 px-3 py-2 text-sm font-semibold hover:bg-ink-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600">Class assignments</Link>
                  <button aria-expanded={openAllocation === allocation.allocationId} aria-controls={`allocation-detail-${allocation.allocationId}`} onClick={() => setOpenAllocation(current => current === allocation.allocationId ? null : allocation.allocationId)} className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-semibold text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><ChevronDown size={16} aria-hidden="true" className={openAllocation === allocation.allocationId ? "rotate-180" : ""}/>{openAllocation === allocation.allocationId ? "Hide details" : "Details"}</button>
                </div>
              </div>
              {unpublishedRoadmaps.includes(allocation.roadmapId) && <p role="status" className="text-sm text-[var(--foreground-muted)]">This roadmap has no Published content. Ask its owner to open the editor and publish it, then reload this page to edit the learning schedule.</p>}
              {openAllocation === allocation.allocationId && <div id={`allocation-detail-${allocation.allocationId}`} className="space-y-4 border-t border-[var(--border)] p-4 sm:p-6">{!unpublishedRoadmaps.includes(allocation.roadmapId) && <><ClassAllocationSchedule key={`schedule-${allocation.allocationId}`} allocation={allocation} owner={classroom.owner} onSaved={saved => setAllocations(current => current.map(row => row.allocationId === saved.allocationId ? saved : row))}/>{classroom.owner && <details className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"><summary className="cursor-pointer font-bold">Class-only activities</summary><div className="mt-4"><ClassActivityPlacementPanel key={`${allocation.allocationId}-${reload}`} classId={classId} className={classroom.name} allocationId={allocation.allocationId} roadmapId={allocation.roadmapId} /></div></details>}<ClassRoadmapChangeHistory classId={classId} allocationId={allocation.allocationId} roadmapId={allocation.roadmapId} audience={classroom.owner ? "teacher" : "student"} /><ClassRedoRequirementsPanel classId={classId} allocationId={allocation.allocationId} roadmapId={allocation.roadmapId} audience={classroom.owner ? "teacher" : "student"} /></>}</div>}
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
      {section === "people" && <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <ClassStudentRoster key={`roster-${classId}`} students={classroom.students ?? []} profiles={classroom.studentProfiles} count={classroom.studentCount} owner={classroom.owner} busy={busy} onRemove={student => { setError(""); setConfirm(student); }}/>
        <ClassGroups key={`groups-${classId}`} classId={classId} owner={classroom.owner} students={classroom.students ?? []} />
      </div>}
      {section === "announcements" && <section aria-label="Announcements"><ClassAnnouncements key={`announcements-${classId}`} classId={classId} owner={classroom.owner} /></section>}
    </>}
  </div></main>;
}
