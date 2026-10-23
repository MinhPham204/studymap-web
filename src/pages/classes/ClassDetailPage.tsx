import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import ClassForm from "../../features/classes/ClassForm";
import ClassGroups from "../../features/classes/ClassGroups";
import ClassAnnouncements from "../../features/classes/ClassAnnouncements";
import { classError, classroomService, type Classroom, type ClassInput, type ClassStudent } from "../../features/classes/class.service";

export default function ClassDetailPage() {
  const { classId = "" } = useParams();
  const navigate = useNavigate();
  const [classroom, setClassroom] = useState<Classroom | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<ClassStudent | "leave" | null>(null);
  const [copied, setCopied] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setClassroom(null); setEditing(false); setConfirm(null);
    classroomService.get(classId).then(data => { if (active) setClassroom(data); })
      .catch(e => { if (active) setError(classError(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [classId, reload]);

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

  return <main className="mx-auto max-w-5xl space-y-6 px-4 py-10 text-slate-900">
    <Link to="/classes" className="text-blue-700 hover:underline">← My classes</Link>
    {error && <div role="alert" className="rounded-lg bg-red-50 p-4 text-red-700">{error}
      {!classroom && <button className="ml-3 underline" onClick={() => setReload(n => n + 1)}>Retry</button>}</div>}
    {loading && <p role="status">Loading class...</p>}
    {classroom && <>
      <div className="flex flex-wrap justify-between gap-4">
        <div><h1 className="break-words text-3xl font-bold">{classroom.name}</h1><p className="mt-2 whitespace-pre-wrap text-slate-600">{classroom.description}</p></div>
        {classroom.owner ? <button onClick={() => setEditing(true)} disabled={busy} className="self-start rounded-lg border px-4 py-2">Edit class</button> :
          <button onClick={() => setConfirm("leave")} disabled={busy} className="self-start rounded-lg border border-red-300 px-4 py-2 text-red-700">Leave class</button>}
      </div>
      {editing && <ClassForm initial={classroom} busy={busy} onSave={save} onCancel={() => setEditing(false)} />}
      {classroom.owner && classroom.joinCode && <section className="space-y-3 rounded-2xl border border-blue-100 bg-blue-50 p-5">
        <h2 className="font-semibold">Invite students</h2>
        <p className="text-sm text-slate-600">Share this code or link with students you want to join your class.</p>
        <label className="block text-sm">Class code<input readOnly value={classroom.joinCode} className="mt-1 w-full rounded-lg border border-blue-200 bg-white p-3 font-mono" /></label>
        <label className="block text-sm">Invitation link<input readOnly value={`${window.location.origin}/classes/join?code=${encodeURIComponent(classroom.joinCode)}`} className="mt-1 w-full rounded-lg border border-blue-200 bg-white p-3" /></label>
        <button onClick={copyLink} className="rounded-lg bg-blue-600 px-4 py-2 text-white">{copied ? "Link copied" : "Copy invitation link"}</button>
      </section>}
      {confirm && <section role="region" aria-labelledby="membership-title" className="rounded-2xl border border-red-200 bg-red-50 p-5">
        <h2 id="membership-title" className="font-semibold">{confirm === "leave" ? "Leave this class?" : `Remove ${confirm.displayName}?`}</h2>
        <p className="my-3 text-sm">{confirm === "leave" ? "You will lose access to this class. You can rejoin with a valid invitation." : "This student will lose access to the class."}</p>
        <div className="flex gap-3"><button disabled={busy} onClick={changeMembership} className="rounded-lg bg-red-600 px-4 py-2 text-white disabled:opacity-50">{busy ? "Updating..." : "Confirm"}</button>
          <button disabled={busy} onClick={() => setConfirm(null)} className="rounded-lg border px-4 py-2">Cancel</button></div>
      </section>}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="mb-4 text-xl font-semibold">Students ({classroom.studentCount})</h2>
        {!classroom.students?.length ? <p className="text-slate-500">No students have joined yet.</p> : <ul className="divide-y divide-slate-100">
          {classroom.students.map(s => <li key={s.userId} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div><p className="font-medium">{s.displayName}</p><p className="text-sm text-slate-500">Joined {new Date(s.joinedAt).toLocaleDateString()}</p></div>
            {classroom.owner && <button onClick={() => setConfirm(s)} disabled={busy} aria-label={`Remove ${s.displayName}`} className="rounded-lg px-3 py-2 text-sm text-red-700 hover:bg-red-50">Remove</button>}
          </li>)}
        </ul>}
      </section>
      <ClassGroups key={classId} classId={classId} owner={classroom.owner} students={classroom.students!} />
      <ClassAnnouncements key={`announcements-${classId}`} classId={classId} owner={classroom.owner} />
    </>}
  </main>;
}
