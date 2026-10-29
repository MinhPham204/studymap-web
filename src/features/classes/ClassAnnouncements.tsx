import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, ExternalLink, Megaphone, Plus, RotateCcw } from "lucide-react";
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

  return <form onSubmit={submit} className="space-y-4 rounded-2xl border border-blue-200 bg-linear-to-b from-blue-50/70 to-white p-5 shadow-xs">
    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
      Announcement title
      <input
        required
        maxLength={200}
        disabled={busy}
        value={title}
        onChange={e => setTitle(e.target.value)}
        placeholder="Enter announcement title..."
        className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-xs outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100"
      />
    </label>

    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
      Message
      <textarea
        required
        maxLength={5000}
        rows={4}
        disabled={busy}
        value={body}
        onChange={e => setBody(e.target.value)}
        placeholder="Write message for your students..."
        className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm text-slate-800 shadow-xs outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100"
      />
    </label>

    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
      Audience
      <select
        disabled={busy}
        value={groupId}
        onChange={e => setGroupId(e.target.value)}
        className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-xs outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100"
      >
        <option value="">Whole class</option>
        {groups.map(g => <option key={g.groupId} value={g.groupId}>{g.name}</option>)}
      </select>
    </label>

    <div className="flex flex-wrap items-center gap-3 pt-1">
      <button
        disabled={busy || !title.trim() || !body.trim()}
        className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-blue-700 active:scale-[0.98] disabled:opacity-50"
      >
        {busy ? "Posting..." : "Post announcement"}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={onCancel}
        className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-xs transition-all hover:bg-slate-50 active:scale-[0.98]"
      >
        Cancel announcement
      </button>
    </div>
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

  return <section id="announcements" aria-labelledby="announcements-title" className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 text-blue-600 shadow-xs">
          <Megaphone className="h-5 w-5" />
        </div>
        <div>
          <h2 id="announcements-title" className="text-xl font-bold text-slate-900">Class announcements</h2>
          <p className="text-xs text-slate-500">Updates and notices sent to students.</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          disabled={busy || loading}
          onClick={() => setReload(n => n + 1)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-xs transition-all hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50"
        >
          <RotateCcw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh announcements</span>
        </button>
        {owner && (
          <button
            disabled={busy || loading || composing || !!error}
            onClick={() => setComposing(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-all hover:bg-blue-700 active:scale-[0.98] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>New announcement</span>
          </button>
        )}
      </div>
    </div>

    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</p>}
    {loading ? <p role="status" className="py-2 text-sm text-slate-500">Loading announcements...</p> : <>
      {owner && composing && <AnnouncementForm groups={groups} busy={busy} onSave={save} onCancel={() => setComposing(false)} />}
      {!items.length && !error && (
        <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-8 text-center">
          <p className="text-sm font-medium text-slate-500">No announcements yet.</p>
        </div>
      )}
      <ul className="divide-y divide-slate-100">{items.map(item => <li key={item.announcementId} className="space-y-2 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="break-words font-semibold text-slate-900">{item.title}</h3>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-500">
            {item.groupId ? "Group announcement" : "Whole class"} · {new Date(item.createdAt).toLocaleString()}
          </span>
        </div>
        <p className="whitespace-pre-wrap break-words text-sm text-slate-700">{item.body}</p>
        {item.allocationId && (
          <div className="pt-1">
            <a
              href={`#allocation-${encodeURIComponent(item.allocationId)}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-colors"
            >
              <span>Mở nội dung được giao</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        )}
        {owner && !!item.pendingNotifications && <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>Saved. {item.pendingNotifications} notification(s) pending.</span>
          <button disabled={busy} onClick={() => retry(item)} className="rounded-lg border border-amber-300 bg-white px-3 py-1 font-semibold text-amber-800 hover:bg-amber-100">
            Retry notifications
          </button>
        </div>}
      </li>)}</ul>
    </>}
  </section>;
}

