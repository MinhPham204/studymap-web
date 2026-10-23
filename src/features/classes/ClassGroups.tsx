import { useEffect, useState, type FormEvent } from "react";
import { classError, classroomService, type ClassGroup, type ClassStudent, type GroupInput } from "./class.service";

function GroupForm({ group, students, busy, onSave, onCancel }: {
  group: ClassGroup | null; students: ClassStudent[]; busy: boolean;
  onSave: (input: GroupInput) => Promise<void>; onCancel: () => void;
}) {
  const [name, setName] = useState(group?.name || "");
  const [selected, setSelected] = useState<string[]>(group?.members.map(s => s.userId) || []);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!busy && name.trim()) void onSave({
      name: name.trim(), studentIds: selected.filter(id => students.some(s => s.userId === id)),
    });
  }
  return <form onSubmit={submit} className="space-y-4 rounded-xl border border-blue-200 bg-blue-50 p-4">
    <h3 className="font-semibold">{group ? "Edit group" : "Create group"}</h3>
    <label className="block text-sm font-medium">Group name
      <input autoFocus required maxLength={200} value={name} onChange={e => setName(e.target.value)} disabled={busy}
        className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-3" />
    </label>
    <fieldset disabled={busy} className="space-y-2">
      <legend className="mb-2 text-sm font-medium">Select students</legend>
      {!students.length && <p className="text-sm text-slate-600">No students have joined yet. You can create an empty group.</p>}
      <div className="max-h-64 space-y-2 overflow-y-auto">
        {students.map(s => <label key={s.userId} className="flex items-center gap-3 rounded-lg bg-white p-3">
          <input type="checkbox" checked={selected.includes(s.userId)} onChange={e => setSelected(ids =>
            e.target.checked ? [...ids, s.userId] : ids.filter(id => id !== s.userId))} />
          <span className="break-words">{s.displayName}</span>
        </label>)}
      </div>
    </fieldset>
    <div className="flex flex-wrap gap-3">
      <button type="submit" disabled={busy || !name.trim()} className="rounded-lg bg-blue-600 px-4 py-2 text-white disabled:opacity-50">
        {busy ? "Saving group..." : "Save group"}
      </button>
      <button type="button" disabled={busy} onClick={onCancel} className="rounded-lg border px-4 py-2">Cancel group changes</button>
    </div>
  </form>;
}

export default function ClassGroups({ classId, owner, students }: {
  classId: string; owner: boolean; students: ClassStudent[];
}) {
  const [groups, setGroups] = useState<ClassGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<ClassGroup | "new" | null>(null);
  const [deleting, setDeleting] = useState<ClassGroup | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setGroups([]); setEditing(null); setDeleting(null);
    classroomService.groups(classId).then(data => { if (active) setGroups(data); })
      .catch(e => { if (active) setError(classError(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [classId, students, reload]);

  async function save(input: GroupInput) {
    if (!editing || busy) return;
    setBusy(true); setError("");
    try {
      const saved = editing === "new" ? await classroomService.createGroup(classId, input) :
        await classroomService.editGroup(classId, editing.groupId, input);
      setGroups(current => editing === "new" ? [...current, saved] : current.map(g => g.groupId === saved.groupId ? saved : g));
      setEditing(null);
    } catch (e) { setError(classError(e)); }
    finally { setBusy(false); }
  }

  async function remove() {
    if (!deleting || busy) return;
    setBusy(true); setError("");
    try {
      await classroomService.deleteGroup(classId, deleting.groupId);
      setGroups(current => current.filter(g => g.groupId !== deleting.groupId));
      setDeleting(null);
    } catch (e) { setError(classError(e)); }
    finally { setBusy(false); }
  }

  return <section aria-labelledby="groups-title" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 id="groups-title" className="text-xl font-semibold">{owner ? "Study groups" : "My study groups"}</h2>
        <p className="mt-1 text-sm text-slate-500">{owner ? "Organize the students in this class." : "Groups you currently belong to in this class."}</p></div>
      {owner && <button disabled={busy || loading || editing !== null || deleting !== null} onClick={() => setEditing("new")}
        className="rounded-lg bg-blue-600 px-4 py-2 text-white disabled:opacity-50">Create group</button>}
    </div>
    {error && <div role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{error}
      <button disabled={busy} onClick={() => setReload(n => n + 1)} className="ml-3 underline">Retry groups</button></div>}
    {loading ? <p role="status">Loading groups...</p> : <>
      {owner && editing && <GroupForm key={editing === "new" ? "new" : editing.groupId}
        group={editing === "new" ? null : editing} students={students} busy={busy} onSave={save} onCancel={() => setEditing(null)} />}
      {owner && deleting && <div className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-4">
        <h3 className="font-semibold">Delete group {deleting.name}?</h3>
        <p className="text-sm">Students will remain in the class.</p>
        <div className="flex flex-wrap gap-3"><button disabled={busy} onClick={remove} className="rounded-lg bg-red-600 px-4 py-2 text-white disabled:opacity-50">Confirm delete group</button>
          <button disabled={busy} onClick={() => setDeleting(null)} className="rounded-lg border px-4 py-2">Cancel delete group</button></div>
      </div>}
      {!groups.length && !error && <p className="text-slate-500">{owner ? "No study groups yet." : "You are not in any study groups yet."}</p>}
      <ul className="divide-y divide-slate-100">{groups.map(group => <li key={group.groupId} className="space-y-2 py-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h3 className="break-words font-semibold">{group.name}</h3>
          {owner && <div className="flex gap-2">
            <button disabled={busy || editing !== null || deleting !== null} aria-label={`Edit group ${group.name}`} onClick={() => setEditing(group)} className="rounded-lg border px-3 py-2 text-sm">Edit</button>
            <button disabled={busy || editing !== null || deleting !== null} aria-label={`Delete group ${group.name}`} onClick={() => setDeleting(group)} className="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-700">Delete</button>
          </div>}
        </div>
        <p className="text-sm text-slate-600">{group.members.length ? group.members.map(s => s.displayName).join(", ") : "No students in this group."}</p>
      </li>)}</ul>
    </>}
  </section>;
}
