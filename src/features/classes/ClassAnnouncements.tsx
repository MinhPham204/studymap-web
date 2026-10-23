import { useEffect, useState, type FormEvent } from "react";
import { classError, classroomService, type AnnouncementInput, type ClassAnnouncement, type ClassGroup } from "./class.service";

function AnnouncementForm({ groups, busy, onSave, onCancel }: {
  groups: ClassGroup[]; busy: boolean; onSave: (input: AnnouncementInput) => Promise<void>; onCancel: () => void;
}) {
  const [requestId] = useState(() => crypto.randomUUID());
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [groupId, setGroupId] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!busy && title.trim() && body.trim()) void onSave({ requestId, title: title.trim(), body: body.trim(), groupId: groupId || null });
  }
  return <form onSubmit={submit} className="space-y-3 rounded-xl border border-blue-200 bg-blue-50 p-4">
    <label className="block text-sm">Announcement title<input required maxLength={200} disabled={busy} value={title} onChange={e => setTitle(e.target.value)} className="mt-1 w-full rounded-lg border bg-white p-3" /></label>
    <label className="block text-sm">Message<textarea required maxLength={5000} rows={4} disabled={busy} value={body} onChange={e => setBody(e.target.value)} className="mt-1 w-full rounded-lg border bg-white p-3" /></label>
    <label className="block text-sm">Audience<select disabled={busy} value={groupId} onChange={e => setGroupId(e.target.value)} className="mt-1 w-full rounded-lg border bg-white p-3">
      <option value="">Whole class</option>{groups.map(g => <option key={g.groupId} value={g.groupId}>{g.name}</option>)}
    </select></label>
    <div className="flex flex-wrap gap-3"><button disabled={busy || !title.trim() || !body.trim()} className="rounded-lg bg-blue-600 px-4 py-2 text-white disabled:opacity-50">{busy ? "Posting..." : "Post announcement"}</button>
      <button type="button" disabled={busy} onClick={onCancel} className="rounded-lg border px-4 py-2">Cancel announcement</button></div>
  </form>;
}

export default function ClassAnnouncements({ classId, owner }: { classId: string; owner: boolean }) {
  const [items, setItems] = useState<ClassAnnouncement[]>([]);
  const [groups, setGroups] = useState<ClassGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [composing, setComposing] = useState(false);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setItems([]); setComposing(false);
    Promise.all([classroomService.announcements(classId), owner ? classroomService.groups(classId) : Promise.resolve([])])
      .then(([announcements, availableGroups]) => { if (active) { setItems(announcements); setGroups(availableGroups); } })
      .catch(e => { if (active) setError(classError(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [classId, owner, reload]);
  async function save(input: AnnouncementInput) {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const saved = await classroomService.announce(classId, input);
      setItems(current => [saved, ...current.filter(a => a.announcementId !== saved.announcementId)]);
      setComposing(false);
    } catch (e) { setError(classError(e)); }
    finally { setBusy(false); }
  }
  async function retry(item: ClassAnnouncement) {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const saved = await classroomService.retryAnnouncement(classId, item.announcementId);
      setItems(current => current.map(a => a.announcementId === saved.announcementId ? saved : a));
    } catch (e) { setError(classError(e)); }
    finally { setBusy(false); }
  }
  return <section id="announcements" aria-labelledby="announcements-title" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 id="announcements-title" className="text-xl font-semibold">Class announcements</h2>
      <div className="flex flex-wrap gap-3"><button disabled={busy || loading} onClick={() => setReload(n => n + 1)} className="rounded-lg border px-4 py-2">Refresh announcements</button>
        {owner && <button disabled={busy || loading || composing || !!error} onClick={() => setComposing(true)} className="rounded-lg bg-blue-600 px-4 py-2 text-white disabled:opacity-50">New announcement</button>}</div></div>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
    {loading ? <p role="status">Loading announcements...</p> : <>
      {owner && composing && <AnnouncementForm groups={groups} busy={busy} onSave={save} onCancel={() => setComposing(false)} />}
      {!items.length && !error && <p className="text-slate-500">No announcements yet.</p>}
      <ul className="divide-y divide-slate-100">{items.map(item => <li key={item.announcementId} className="space-y-2 py-4">
        <h3 className="break-words font-semibold">{item.title}</h3>
        <p className="text-sm text-slate-500">{item.groupId ? "Group announcement" : "Whole class"} · {new Date(item.createdAt).toLocaleString()}</p>
        <p className="whitespace-pre-wrap break-words">{item.body}</p>
        {owner && !!item.pendingNotifications && <div className="flex flex-wrap items-center gap-3 text-sm text-amber-800">
          <span>Saved. {item.pendingNotifications} notification(s) pending.</span>
          <button disabled={busy} onClick={() => retry(item)} className="rounded-lg border px-3 py-2">Retry notifications</button>
        </div>}
      </li>)}</ul>
    </>}
  </section>;
}
