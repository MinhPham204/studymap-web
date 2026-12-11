import { useEffect, useState, type FormEvent } from "react";
import Dialog from "@mui/material/Dialog";
import ClassModalTransition from "./ClassModalTransition";
import { Pencil, Plus, Trash2, Users, X } from "lucide-react";
import { memberTone } from "./class-people-style";
import { classError, classroomService, type ClassGroup, type ClassStudent, type GroupInput } from "./class.service";

function GroupForm({ group, students, busy, error, onSave, onCancel }: {
  group: ClassGroup | null; students: ClassStudent[]; busy: boolean;
  error: string; onSave: (input: GroupInput) => Promise<void>; onCancel: () => void;
}) {
  const [name, setName] = useState(group?.name || "");
  const [selected, setSelected] = useState<string[]>(group?.members.map(s => s.userId) || []);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!busy && name.trim()) void onSave({
      name: name.trim(), studentIds: selected.filter(id => students.some(s => s.userId === id)),
    });
  }
  return <form onSubmit={submit} className="space-y-5 p-5 sm:p-6">
    <div className="flex items-center justify-between gap-3"><h3 id="group-editor-title" className="text-xl font-bold">{group ? "Edit group" : "Create group"}</h3><button type="button" disabled={busy} aria-label="Close group editor" onClick={onCancel} className="rounded-lg p-2 hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><X size={20} aria-hidden="true"/></button></div>
    <p className="text-sm text-[var(--foreground-muted)]">Choose a name and members from this class. Students may belong to more than one group.</p>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    <label className="block text-sm font-medium">Group name
      <input autoFocus required maxLength={200} value={name} onChange={e => setName(e.target.value)} disabled={busy}
        className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 focus-visible:outline-2 focus-visible:outline-[var(--accent)]" />
    </label>
    <fieldset disabled={busy} className="space-y-2">
      <legend className="mb-2 text-sm font-medium">Select students <span className="text-[var(--foreground-muted)]">({selected.length} selected)</span></legend>
      {!students.length && <p className="text-sm text-slate-600">No students have joined yet. You can create an empty group.</p>}
      <div className="max-h-64 space-y-2 overflow-y-auto rounded-xl bg-[var(--surface-muted)] p-2">
        {students.map(s => <label key={s.userId} className="flex items-center gap-3 rounded-lg bg-[var(--surface)] p-3">
          <input type="checkbox" checked={selected.includes(s.userId)} onChange={e => setSelected(ids =>
            e.target.checked ? [...ids, s.userId] : ids.filter(id => id !== s.userId))} />
          <span className="min-w-0 wrap-anywhere">{s.displayName}</span>
        </label>)}
      </div>
    </fieldset>
    <div className="flex flex-wrap gap-3">
      <button type="submit" disabled={busy || !name.trim()} className="rounded-xl bg-[var(--accent)] px-4 py-2 font-semibold text-[var(--accent-fg)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:opacity-50">
        {busy ? "Saving group..." : "Save group"}
      </button>
      <button type="button" disabled={busy} onClick={onCancel} className="rounded-lg border px-4 py-2">Cancel group changes</button>
    </div>
  </form>;
}

function GroupMembers({ members }: { members: ClassStudent[] }) {
  const [expanded, setExpanded] = useState(false);
  if (!members.length) return <p className="text-sm text-[var(--foreground-muted)]">No students in this group.</p>;
  return <div className="flex flex-wrap items-center gap-2">
    {(expanded ? members : members.slice(0, 5)).map(member => <span key={member.userId} className="inline-flex max-w-full rounded-full bg-[var(--surface-muted)] px-2 py-1 text-xs"><span className="min-w-0 wrap-anywhere">{member.displayName}</span></span>)}
    {members.length > 5 && <button type="button" aria-expanded={expanded} onClick={() => setExpanded(value => !value)} className="rounded-full bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{expanded ? "Show fewer" : "+" + (members.length - 5) + " more"}</button>}
  </div>;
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
      const result = await classroomService.deleteGroup(classId, deleting.groupId);
      if (result.code !== 1000) throw new Error(result.message || "Unable to delete this group.");
      setGroups(current => current.filter(g => g.groupId !== deleting.groupId));
      setDeleting(null);
    } catch (e) { setError(classError(e)); }
    finally { setBusy(false); }
  }

  return <section aria-labelledby="groups-title" className="min-w-0 space-y-4">
    <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 id="groups-title" className="text-xl font-bold">{owner ? "Study groups" : "My study groups"} <span className="text-base font-semibold text-[var(--accent)]">({groups.length})</span></h2>
      {owner && <button disabled={busy || loading || editing !== null || deleting !== null} onClick={() => setEditing("new")}
        className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:opacity-50"><Plus size={16} aria-hidden="true"/>Create group</button>}</div>
      <p className="text-sm text-[var(--foreground-muted)]">{owner ? "Organize students into groups for targeted roadmaps and class materials." : "Groups you currently belong to in this class."}</p>
    </div>
    {error && !editing && !deleting && <div role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{error}
      <button disabled={busy} onClick={() => setReload(n => n + 1)} className="ml-3 underline">Retry groups</button></div>}
    {loading ? <p role="status">Loading groups...</p> : <>
      {owner && editing && <Dialog open fullWidth maxWidth="sm" aria-labelledby="group-editor-title" onClose={() => { if (!busy) { setEditing(null); setError(""); } }} slots={{ transition: ClassModalTransition }} slotProps={{ paper: { sx: { borderRadius: 4, background: "var(--surface)", color: "var(--foreground)", fontFamily: "inherit" } } }}><GroupForm key={editing === "new" ? "new" : editing.groupId}
        group={editing === "new" ? null : editing} students={students} busy={busy} error={error} onSave={save} onCancel={() => { setEditing(null); setError(""); }} /></Dialog>}
      {owner && deleting && <Dialog open fullWidth maxWidth="xs" aria-labelledby="delete-group-title" onClose={() => { if (!busy) { setDeleting(null); setError(""); } }} slots={{ transition: ClassModalTransition }} slotProps={{ paper: { sx: { borderRadius: 4, background: "var(--surface)", color: "var(--foreground)", fontFamily: "inherit" } } }}><div className="space-y-4 p-6">
        <h3 id="delete-group-title" className="wrap-anywhere text-xl font-bold">Delete group {deleting.name}?</h3>
        <p className="text-sm">Students will remain in the class.</p>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <div className="flex flex-wrap gap-3"><button disabled={busy} onClick={remove} className="rounded-lg bg-red-600 px-4 py-2 text-white disabled:opacity-50">Confirm delete group</button>
          <button disabled={busy} onClick={() => { setDeleting(null); setError(""); }} className="rounded-lg border border-[var(--border)] px-4 py-2">Cancel delete group</button></div>
      </div></Dialog>}
      {!groups.length && !error && <p className="text-slate-500">{owner ? "No study groups yet." : "You are not in any study groups yet."}</p>}
      <ul className="space-y-4">{groups.map(group => <li key={group.groupId} className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-3"><span aria-hidden="true" className={`grid size-11 shrink-0 place-items-center rounded-xl ${memberTone(group.name)}`}><Users size={22}/></span><div className="min-w-0"><h3 className="wrap-anywhere font-semibold">{group.name}</h3><p className="mt-1 text-xs text-[var(--foreground-muted)]">{group.members.length} {group.members.length === 1 ? "student" : "students"}</p></div></div>
          {owner && <div className="flex gap-2">
            <button disabled={busy || editing !== null || deleting !== null} aria-label={`Edit group ${group.name}`} onClick={() => { setError(""); setEditing(group); }} className="rounded-lg p-2 text-[var(--foreground-muted)] hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><Pencil size={17} aria-hidden="true"/></button>
            <button disabled={busy || editing !== null || deleting !== null} aria-label={`Delete group ${group.name}`} onClick={() => { setError(""); setDeleting(group); }} className="rounded-lg p-2 text-[var(--foreground-muted)] hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><Trash2 size={17} aria-hidden="true"/></button>
          </div>}
        </div>
        <GroupMembers members={group.members}/>
      </li>)}</ul>
    </>}
  </section>;
}
