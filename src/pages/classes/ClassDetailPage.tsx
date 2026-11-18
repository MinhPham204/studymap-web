import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import ClassForm from "../../features/classes/ClassForm";
import ClassGroups from "../../features/classes/ClassGroups";
import ClassAnnouncements from "../../features/classes/ClassAnnouncements";
import { classError, classroomService, type Classroom, type ClassInput, type ClassStudent, type ClassRoadmapAllocation, type ClassGroup } from "../../features/classes/class.service";
import { RoadmapService } from "../../service/roadmap.service";
import ClassActivityPlacementPanel from "../../features/classes/ClassActivityPlacementPanel";
import ClassRoadmapChangeHistory from "../../features/classes/ClassRoadmapChangeHistory";
import ClassRedoRequirementsPanel from "../../features/classes/ClassRedoRequirementsPanel";
import ClassAllocationSchedule from "../../features/classes/ClassAllocationSchedule";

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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<ClassStudent | "leave" | null>(null);
  const [copied, setCopied] = useState(false);
  const [reload, setReload] = useState(0);
  const [allocations, setAllocations] = useState<ClassRoadmapAllocation[]>([]);
  const [roadmapId, setRoadmapId] = useState("");
  const [publishedNames, setPublishedNames] = useState<Record<string, string>>({});
  const [unpublishedRoadmaps, setUnpublishedRoadmaps] = useState<string[]>([]);
  const [ownedRoadmaps, setOwnedRoadmaps] = useState<string[]>([]);
  const [assignableRoadmaps, setAssignableRoadmaps] = useState<Array<{ id: string; name: string }>>([]);

  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setClassroom(null); setEditing(false); setConfirm(null);
    classroomService.get(classId).then(data => { if (active) setClassroom(data); })
      .catch(e => { if (active) setError(classError(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [classId, reload]);

  useEffect(() => {
    if (!classroom) return;
    let active = true;
    Promise.all([classroomService.allocations(classId), classroomService.groups(classId), classroom.owner
      ? RoadmapService.getMyRoadmap({ page: 1, size: 100 }) : Promise.resolve(undefined)]).then(async ([rows, groups, roadmapPage]) => {
      const roadmapRows = roadmapPage?.result?.data ?? [];
      const missing = new Set(roadmapRows.filter(roadmap => roadmap.hasPublished === false).map(roadmap => roadmap.id));
      const publishedEntries = await Promise.all([...new Set(rows.map(row => row.roadmapId))].map(async id => {
        const metadata = roadmapRows.find(roadmap => roadmap.id === id);
        const fallback = metadata?.name || `Roadmap ${id}`;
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
    }).catch(e => { if (active) setError(classError(e)); });
    return () => { active = false; };
  }, [classId, classroom, section]);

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
      const names = await Promise.all(rows.map(async row => [row.roadmapId, (await RoadmapService.getCurrentPublishedRoadmap(row.roadmapId)).result?.name || `Roadmap ${row.roadmapId}`] as const));
      setPublishedNames(Object.fromEntries(names));
    } catch (e) { setError(classError(e)); }
    finally { setBusy(false); }
  }

  async function save(input: ClassInput) {
    setBusy(true); setError("");
    try { setClassroom(await classroomService.edit(classId, input)); setEditing(false); }
    catch (e) { setError(classError(e)); }
    finally { setBusy(false); }
  }

  async function changeMembership() {
    if (!confirm || busy) return;
    setBusy(true); setError("");
    try {
      if (confirm === "leave") { await classroomService.leave(classId); navigate("/classes", { replace: true }); }
      else { await classroomService.remove(classId, confirm.userId); setClassroom(await classroomService.get(classId)); }
      setConfirm(null);
    } catch (e) { setError(classError(e)); }
    finally { setBusy(false); }
  }

  async function copyLink() {
    if (!classroom?.joinCode) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/classes/join?code=${encodeURIComponent(classroom.joinCode)}`);
      setCopied(true);
    } catch { setError("Unable to copy. Select and copy the invitation link below."); }
  }

  return <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 text-ink-900 sm:px-6 lg:py-10">
    <Link to="/classes" className="inline-flex rounded-lg text-primary-800 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600">← My classes</Link>
    {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">{error}
      {!classroom && <button className="ml-3 underline" onClick={() => setReload(n => n + 1)}>Retry</button>}</div>}
    {loading && <p role="status">Loading class...</p>}
    {classroom && <>
      <header className="flex flex-wrap justify-between gap-4 rounded-2xl bg-white p-6 shadow-sm">
        <div className="min-w-0"><p className="text-sm font-bold text-primary-700">CLASSROOM</p><h1 className="break-words text-3xl font-bold tracking-tight">{classroom.name}</h1><p className="mt-2 whitespace-pre-wrap break-words text-ink-600">{classroom.description}</p></div>
        {classroom.owner ? <button onClick={() => { setSearchParams({ section: "settings" }); setEditing(true); }} disabled={busy} className="self-start rounded-xl border border-ink-300 px-4 py-2 font-semibold hover:bg-ink-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:opacity-50">Edit class</button> :
          <button onClick={() => setConfirm("leave")} disabled={busy} className="self-start rounded-xl border border-red-300 px-4 py-2 font-semibold text-red-700 hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:opacity-50">Leave class</button>}
      </header>
      <nav aria-label="Class sections" className="flex gap-2 overflow-x-auto border-b border-ink-200">
        {([["roadmaps", "Roadmaps"], ["people", "Students & groups"], ["announcements", "Announcements"], ["settings", "Settings"]] as const).map(([id, label]) => <Link key={id} to={`?section=${id}`} aria-current={section === id ? "page" : undefined} className={`whitespace-nowrap border-b-2 px-4 py-3 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600 ${section === id ? "border-primary-700 text-primary-800" : "border-transparent text-ink-600 hover:text-ink-900"}`}>{label}</Link>)}
      </nav>
      {editing && section === "settings" && <ClassForm initial={classroom} busy={busy} onSave={save} onCancel={() => setEditing(false)} />}
      {section === "settings" && classroom.owner && classroom.joinCode && <section className="space-y-3 rounded-2xl border border-ink-200 bg-white p-5">
        <h2 className="font-semibold">Invite students</h2>
        <p className="text-sm text-slate-600">Share this code or link with students you want to join your class.</p>
        <label className="block text-sm">Class code<input readOnly value={classroom.joinCode} className="mt-1 w-full rounded-lg border border-ink-300 bg-white p-3 font-mono focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600" /></label>
        <label className="block text-sm">Invitation link<input readOnly value={`${window.location.origin}/classes/join?code=${encodeURIComponent(classroom.joinCode)}`} className="mt-1 w-full rounded-lg border border-ink-300 bg-white p-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600" /></label>
        <button onClick={copyLink} className="rounded-xl bg-primary-700 px-4 py-2 text-white hover:bg-primary-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600">{copied ? "Link copied" : "Copy invitation link"}</button>
      </section>}
      {section === "roadmaps" && <section className="space-y-4 rounded-2xl border border-ink-200 bg-white p-5">
        <div><h2 className="text-xl font-bold">Roadmaps for this class</h2><p className="mt-1 text-sm text-ink-600">Each class uses the roadmap’s current Published content. Publishing an update makes it available to every class using that roadmap.</p></div>
        {classroom.owner && <div className="flex flex-wrap gap-2">
          <label className="sr-only" htmlFor="allocation-roadmap-id">Published roadmap</label>
          <select id="allocation-roadmap-id" value={roadmapId} onChange={event => setRoadmapId(event.target.value)} className="min-w-64 flex-1 rounded-lg border border-ink-300 p-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600">
            <option value="">Select a published roadmap</option>
            {assignableRoadmaps.map(roadmap => <option key={roadmap.id} value={roadmap.id}>{roadmap.name}</option>)}
          </select>
          <label className="sr-only" htmlFor="allocation-group-id">Assign to</label>
          <select id="allocation-group-id" value={allocationGroupId} disabled={busy} onChange={event => setAllocationGroupId(event.target.value)} className="min-w-40 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 text-[var(--foreground)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600">
            <option value="">Whole class</option>
            {allocationGroups.map(group => <option key={group.groupId} value={group.groupId}>{group.name}</option>)}
          </select>
          <button onClick={assignRoadmap} disabled={busy || !roadmapId.trim()} className="rounded-xl bg-primary-700 px-4 py-2 text-white hover:bg-primary-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:opacity-50">Assign roadmap</button>
        </div>}
        {!allocations.length ? <p className="rounded-xl bg-ink-50 p-4 text-sm text-ink-600">No roadmaps assigned yet.</p> : <ul className="divide-y divide-ink-100">
          {allocations.map(allocation => {
            return <li key={allocation.allocationId} className="space-y-3 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0"><p className="break-words font-bold">{publishedNames[allocation.roadmapId] || `Roadmap ${allocation.roadmapId}`}</p><p className="text-sm text-ink-600">{unpublishedRoadmaps.includes(allocation.roadmapId) ? "No Published content" : "Current Published"}</p><p className="text-sm text-[var(--foreground-muted)]">{allocation.groupId ? allocationGroups.find(group => group.groupId === allocation.groupId)?.name ?? "Group unavailable" : "Whole class"}</p></div>
                <div className="flex flex-wrap gap-2">
                  <Link to={unpublishedRoadmaps.includes(allocation.roadmapId) && ownedRoadmaps.includes(allocation.roadmapId)
                    ? `/roadmap/${encodeURIComponent(allocation.roadmapId)}`
                    : `/roadmap/${encodeURIComponent(allocation.roadmapId)}?classId=${encodeURIComponent(classId)}&allocationId=${encodeURIComponent(allocation.allocationId)}`} className="rounded-xl border border-ink-300 px-3 py-2 text-sm font-semibold hover:bg-ink-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600">Open roadmap</Link>
                  <Link to={`${classroom.owner ? "/assignments/teacher" : "/assignments/student"}?classId=${encodeURIComponent(classId)}&roadmapId=${encodeURIComponent(allocation.roadmapId)}&allocationId=${encodeURIComponent(allocation.allocationId)}`} className="rounded-xl border border-ink-300 px-3 py-2 text-sm font-semibold hover:bg-ink-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600">Class assignments</Link>
                  <button aria-expanded={openAllocation === allocation.allocationId} aria-controls={`allocation-detail-${allocation.allocationId}`} onClick={() => setOpenAllocation(current => current === allocation.allocationId ? null : allocation.allocationId)} className="rounded-xl border border-primary-300 px-3 py-2 text-sm font-semibold text-primary-800 hover:bg-primary-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600">{openAllocation === allocation.allocationId ? "Hide details" : "Details"}</button>
                </div>
              </div>
              {unpublishedRoadmaps.includes(allocation.roadmapId) && <p role="status" className="text-sm text-[var(--foreground-muted)]">This roadmap has no Published content. Ask its owner to open the editor and publish it, then reload this page to edit the learning schedule.</p>}
              {openAllocation === allocation.allocationId && <div id={`allocation-detail-${allocation.allocationId}`} className="space-y-4 rounded-xl bg-ink-50 p-4">{!unpublishedRoadmaps.includes(allocation.roadmapId) && <><ClassAllocationSchedule key={`schedule-${allocation.allocationId}`} allocation={allocation} owner={classroom.owner} onSaved={saved => setAllocations(current => current.map(row => row.allocationId === saved.allocationId ? saved : row))}/>{classroom.owner && <ClassActivityPlacementPanel key={`${allocation.allocationId}-${reload}`} classId={classId} className={classroom.name} allocationId={allocation.allocationId} roadmapId={allocation.roadmapId} />}<ClassRoadmapChangeHistory classId={classId} allocationId={allocation.allocationId} roadmapId={allocation.roadmapId} audience={classroom.owner ? "teacher" : "student"} /><ClassRedoRequirementsPanel classId={classId} allocationId={allocation.allocationId} roadmapId={allocation.roadmapId} audience={classroom.owner ? "teacher" : "student"} /></>}</div>}
            </li>;
          })}
        </ul>}
      </section>}
      {confirm && <section role="region" aria-labelledby="membership-title" className="rounded-2xl border border-red-200 bg-red-50 p-5">
        <h2 id="membership-title" className="font-semibold">{confirm === "leave" ? "Leave this class?" : `Remove ${confirm.displayName}?`}</h2>
        <p className="my-3 text-sm">{confirm === "leave" ? "You will lose access to this class. You can rejoin with a valid invitation." : "This student will lose access to the class."}</p>
        <div className="flex gap-3"><button disabled={busy} onClick={changeMembership} className="rounded-lg bg-red-600 px-4 py-2 text-white disabled:opacity-50">{busy ? "Updating..." : "Confirm"}</button>
          <button disabled={busy} onClick={() => setConfirm(null)} className="rounded-lg border px-4 py-2">Cancel</button></div>
      </section>}
      {section === "people" && <section className="space-y-5 rounded-2xl border border-ink-200 bg-white p-5">
        <h2 className="mb-4 text-xl font-semibold">Students ({classroom.studentCount})</h2>
        {!classroom.students?.length ? <p className="text-slate-500">No students have joined yet.</p> : <ul className="divide-y divide-slate-100">
          {classroom.students.map(s => <li key={s.userId} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div><p className="font-medium">{s.displayName}</p><p className="text-sm text-slate-500">Joined {new Date(s.joinedAt).toLocaleDateString()}</p></div>
            {classroom.owner && <button onClick={() => setConfirm(s)} disabled={busy} aria-label={`Remove ${s.displayName}`} className="rounded-lg px-3 py-2 text-sm text-red-700 hover:bg-red-50">Remove</button>}
          </li>)}
        </ul>}
      <ClassGroups key={classId} classId={classId} owner={classroom.owner} students={classroom.students!} />
      </section>}
      {section === "announcements" && <section aria-label="Announcements"><ClassAnnouncements key={`announcements-${classId}`} classId={classId} owner={classroom.owner} /></section>}
    </>}
  </main>;
}
