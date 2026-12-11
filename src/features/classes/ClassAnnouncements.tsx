import { useEffect, useRef, useState, type FormEvent } from "react";
import Dialog from "@mui/material/Dialog";
import ClassModalTransition from "./ClassModalTransition";
import { AlertTriangle, Bold, ChevronDown, Code, Edit3, Italic, Link2, List, Megaphone, MoreVertical, Pin, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { classError, classroomService, type AnnouncementInput, type ClassAnnouncement, type ClassGroup } from "./class.service";
import AnnouncementBody from "./AnnouncementBody";

const button = "inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-bold transition-colors hover:bg-[var(--surface-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:opacity-50";
const primary = `${button} !border-primary-700 !bg-primary-700 text-white hover:!bg-primary-800`;
const field = "mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-[var(--foreground)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600";
type Draft = AnnouncementInput & { notifyStudents: boolean };

function AnnouncementForm({ item, groups, busy, error, onSave, onCancel }: {
  item?: ClassAnnouncement; groups: ClassGroup[]; busy: boolean; error: string;
  onSave: (input: Draft) => void; onCancel: () => void;
}) {
  const [title, setTitle] = useState(item?.title ?? "");
  const [body, setBody] = useState(item?.bodySource ?? item?.body ?? "");
  const [format, setFormat] = useState<"PLAIN_TEXT" | "MARKDOWN">(item?.bodyFormat ?? "MARKDOWN");
  const [groupId, setGroupId] = useState(item?.groupId ?? "");
  const [notify, setNotify] = useState(false);
  const attempt = useRef({ value: "", id: crypto.randomUUID() });
  const message = useRef<HTMLTextAreaElement>(null);
  function insert(before: string, after = "") {
    const area = message.current; if (!area) return;
    const start = area.selectionStart; const end = area.selectionEnd;
    const next = body.slice(0, start) + before + body.slice(start, end) + after + body.slice(end);
    if (next.length > 5000) return;
    setBody(next); setFormat("MARKDOWN");
    requestAnimationFrame(() => { area.focus(); area.setSelectionRange(start + before.length, end + before.length); });
  }
  function submit(e: FormEvent) {
    e.preventDefault(); if (busy || !title.trim() || !body.trim()) return;
    const payload = { title: title.trim(), body: body.trim(), groupId: groupId || null, bodyFormat: format, notifyStudents: notify };
    const value = JSON.stringify(payload);
    if (attempt.current.value !== value) attempt.current = { value, id: crypto.randomUUID() };
    onSave({ ...payload, requestId: attempt.current.id });
  }
  return <form onSubmit={submit} className="space-y-5 p-6 sm:p-8">
    <div className="flex items-center justify-between gap-4"><h2 id="announcement-dialog-title" className="text-2xl font-extrabold">{item ? "Edit announcement" : "New announcement"}</h2><button type="button" aria-label="Close announcement" disabled={busy} className={button} onClick={onCancel}><X size={18} /></button></div>
    <p className="text-sm text-[var(--foreground-muted)]">Share updates and important information with your class.</p>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800 dark:bg-red-950 dark:text-red-100">{error}</p>}
    <label className="block text-sm font-bold">Announcement title<input autoFocus required maxLength={200} disabled={busy} value={title} onChange={e => setTitle(e.target.value)} className={field} /></label>
    <div><label className="block text-sm font-bold" htmlFor="announcement-message">Message</label>
      <div role="toolbar" aria-label="Message formatting" className="mt-2 flex flex-wrap gap-1 rounded-t-xl border border-b-0 border-[var(--border)] bg-[var(--surface-muted)] p-2">
        {([{ name: "Bold", icon: Bold, before: "**", after: "**" }, { name: "Italic", icon: Italic, before: "*", after: "*" }, { name: "Bullet list", icon: List, before: "\n- " }, { name: "Inline code", icon: Code, before: "`", after: "`" }, { name: "Insert link", icon: Link2, before: "[", after: "](https://example.com)" }]).map(tool => <button key={tool.name} type="button" aria-label={tool.name} title={tool.name} disabled={busy} className="rounded-lg p-2 hover:bg-[var(--surface)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600" onClick={() => insert(tool.before, tool.after)}><tool.icon size={17} /></button>)}
      </div>
      <textarea id="announcement-message" ref={message} required maxLength={5000} rows={7} disabled={busy} value={body} onChange={e => setBody(e.target.value)} className={`${field} !mt-0 !rounded-t-none`} aria-describedby="announcement-format-help" />
      <p id="announcement-format-help" className="mt-1 text-xs text-[var(--foreground-muted)]">{format === "MARKDOWN" ? "Markdown: bold, italic, bullets, inline code and http(s) links. HTML is not supported." : "Plain text. Using the toolbar switches to Markdown."} · {body.length}/5000</p>
    </div>
    <label className="block text-sm font-bold">Audience<select disabled={busy || !!item} value={groupId} onChange={e => setGroupId(e.target.value)} className={field}>
      <option value="">Whole class</option>{groups.map(g => <option key={g.groupId} value={g.groupId}>{g.name}</option>)}
      {item?.groupId && !groups.some(g => g.groupId === item.groupId) && <option value={item.groupId}>{item.audience?.displayName ?? "Group unavailable"}</option>}
    </select></label>
    {item && <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={notify} disabled={busy} onChange={e => setNotify(e.target.checked)} />Notify students about this update</label>}
    <div className="flex flex-wrap justify-end gap-3 border-t border-[var(--border)] pt-5"><button type="button" disabled={busy} onClick={onCancel} className={button}>Cancel announcement</button><button disabled={busy || !title.trim() || !body.trim()} className={primary}>{busy ? "Saving..." : item ? "Save changes" : "Post announcement"}</button></div>
  </form>;
}

function Workspace({ classId, owner }: { classId: string; owner: boolean }) {
  const [items, setItems] = useState<ClassAnnouncement[]>([]); const [groups, setGroups] = useState<ClassGroup[]>([]);
  const [loading, setLoading] = useState(true); const [moreBusy, setMoreBusy] = useState(false);
  const [busy, setBusy] = useState(false); const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState(""); const [groupError, setGroupError] = useState("");
  const [editor, setEditor] = useState<ClassAnnouncement | "new" | null>(null);
  const [confirm, setConfirm] = useState<{ item: ClassAnnouncement; action: "delete" | "pin"; requestId: string } | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [filter, setFilter] = useState("ALL"); const [reload, setReload] = useState(0); const [groupReload, setGroupReload] = useState(0);
  const [cursor, setCursor] = useState<string | null>(null); const generation = useRef(0);
  const returnFocus = useRef<HTMLButtonElement | null>(null);
  const refreshButton = useRef<HTMLButtonElement>(null);
  const focusAfterLoad = useRef(false);
  function restoreFocus() { requestAnimationFrame(() => (returnFocus.current?.isConnected ? returnFocus.current : refreshButton.current)?.focus()); }
  useEffect(() => {
    if (!loading && focusAfterLoad.current) {
      focusAfterLoad.current = false;
      requestAnimationFrame(() => refreshButton.current?.focus());
    }
  }, [loading, items]);
  const filterParams = filter.startsWith("GROUP:") ? { audience: "GROUP", groupId: filter.slice(6) } : { audience: filter };
  useEffect(() => {
    let active = true; setGroupError("");
    classroomService.groups(classId).then(data => { if (active) setGroups(data); }).catch(e => { if (active) setGroupError(classError(e)); });
    return () => { active = false; };
  }, [classId, groupReload]);
  useEffect(() => {
    let active = true; generation.current++; setLoading(true); setLoadError(""); setCursor(null); setItems([]);
    const params = filter.startsWith("GROUP:") ? { audience: "GROUP", groupId: filter.slice(6) } : { audience: filter };
    classroomService.announcementPage(classId, params).then(data => { if (active) { setItems(data.items); setCursor(data.nextCursor ?? null); } })
      .catch(e => { if (active) setLoadError(classError(e)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [classId, filter, reload]);
  async function loadMore() {
    if (!cursor || moreBusy) return;
    const current = generation.current; setMoreBusy(true); setLoadError("");
    try { const data = await classroomService.announcementPage(classId, { ...filterParams, cursor });
      if (current === generation.current) { setItems(rows => [...rows, ...data.items.filter(a => !rows.some(r => r.announcementId === a.announcementId))]); setCursor(data.nextCursor ?? null); }
    } catch (e) { if (current === generation.current) setLoadError(classError(e)); } finally { setMoreBusy(false); }
  }
  async function save(input: Draft) {
    if (busy) return; setBusy(true); setActionError("");
    try {
      if (editor && editor !== "new") {
        await classroomService.editAnnouncement(classId, editor.announcementId, { requestId: input.requestId, expectedRevision: editor.revision ?? 0, title: input.title, body: input.body, bodyFormat: input.bodyFormat, notifyStudents: input.notifyStudents });
      } else {
        await classroomService.announce(classId, { requestId: input.requestId, title: input.title, body: input.body, groupId: input.groupId, bodyFormat: input.bodyFormat });
      }
      focusAfterLoad.current = true; setEditor(null); setReload(n => n + 1);
    } catch (e) { setActionError(classError(e)); } finally { setBusy(false); }
  }
  async function mutate() {
    if (!confirm || busy) return; setBusy(true); setActionError("");
    try {
      const input = { requestId: confirm.requestId, expectedRevision: confirm.item.revision ?? 0 };
      if (confirm.action === "delete") await classroomService.deleteAnnouncement(classId, confirm.item.announcementId, input);
      else await classroomService.pinAnnouncement(classId, confirm.item.announcementId, { ...input, pinned: !confirm.item.pinned });
      focusAfterLoad.current = true; setConfirm(null); setReload(n => n + 1);
    } catch (e) { setActionError(classError(e)); } finally { setBusy(false); }
  }
  async function retry(item: ClassAnnouncement) {
    if (busy) return; setBusy(true); setActionError("");
    try { const saved = await classroomService.retryAnnouncement(classId, item.announcementId);
      setItems(rows => rows.map(a => a.announcementId === saved.announcementId ? { ...a, ...saved, author: a.author, audience: a.audience } : a));
    } catch (e) { setActionError(classError(e)); } finally { setBusy(false); }
  }
  function closeEditor() { if (!busy) { setEditor(null); setActionError(""); restoreFocus(); } }
  function closeConfirm() { if (!busy) { setConfirm(null); setActionError(""); restoreFocus(); } }
  const options = new Map(groups.map(g => [g.groupId, g.name]));
  items.forEach(a => { if (a.groupId && a.audience) options.set(a.groupId, a.audience.displayName); });
  return <section id="announcements" aria-labelledby="announcements-title" className="space-y-5 font-sans text-[var(--foreground)] sm:space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-4 py-2">
      <div><h2 id="announcements-title" className="flex items-center gap-2 text-2xl font-extrabold"><Megaphone className="text-primary-700" size={24} />Announcements</h2><p className="mt-1 text-[var(--foreground-muted)]">Updates and important information for your class.</p></div>
      <div className="flex flex-wrap items-center gap-2"><label className="sr-only" htmlFor="announcement-filter">Filter audience</label><select id="announcement-filter" className={button} value={filter} disabled={busy} onChange={e => setFilter(e.target.value)}><option value="ALL">All announcements</option><option value="WHOLE_CLASS">Whole class</option>{[...options].map(([id, name]) => <option key={id} value={`GROUP:${id}`}>{name}</option>)}</select>
        <button ref={refreshButton} aria-label="Refresh announcements" disabled={busy || loading} className={button} onClick={() => setReload(n => n + 1)}><RefreshCw size={18} /></button>
        {owner && <button className={primary} disabled={busy} onClick={e => { returnFocus.current = e.currentTarget; setActionError(""); setEditor("new"); }}><Plus size={18} />New announcement</button>}
      </div>
    </div>
    {groupError && <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 p-3 text-sm"><span>Groups could not be loaded. {groupError}</span><button className={button} onClick={() => setGroupReload(n => n + 1)}>Retry groups</button></div>}
    {loadError && <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-800 dark:bg-red-950 dark:text-red-100">{loadError}</p>}
    {actionError && !editor && !confirm && <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-800 dark:bg-red-950 dark:text-red-100">{actionError}</p>}
    {loading ? <p role="status" className="rounded-2xl bg-[var(--surface)] p-8">Loading announcements...</p> : <>
      {!items.length && !loadError && <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-12 text-center"><Megaphone className="mx-auto mb-3 text-primary-700" size={32} /><h3 className="font-bold">No announcements yet.</h3><p className="mt-2 text-sm text-[var(--foreground-muted)]">Class updates will appear here.</p></div>}
      <ul className="space-y-4">{items.map(item => <li key={item.announcementId}><article className={`rounded-2xl border bg-[var(--surface)] p-5 shadow-sm sm:p-7 ${item.pinned ? "border-primary-200 dark:border-primary-800" : "border-[var(--border)]"}`}>
        <div className="mb-5 flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><Avatar item={item} /><div className="min-w-0"><p className="break-words font-extrabold">{item.author?.displayName || "Teacher"}</p><p className="text-sm text-[var(--foreground-muted)]"><time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>{item.updatedAt && <span> · Edited</span>}<span className="ml-2 text-[var(--foreground-muted)]">· {item.audience?.displayName ?? (item.groupId ? "Group unavailable" : "Whole class")}</span></p></div></div>
          <div className="flex shrink-0 items-center gap-2">{item.pinned && <span className="flex items-center gap-1 text-xs font-bold text-[var(--foreground-muted)]"><Pin size={14} />Pinned</span>}{owner && <div className="relative" onKeyDown={e => { if (e.key === "Escape") { setMenu(null); returnFocus.current?.focus(); } }}><button aria-label={`Actions for ${item.title}`} aria-expanded={menu === item.announcementId} className={`${button} !p-2`} onClick={e => { returnFocus.current = e.currentTarget; setMenu(menu === item.announcementId ? null : item.announcementId); }}><MoreVertical size={18} /></button>{menu === item.announcementId && <div className="absolute right-0 z-10 mt-1 w-44 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 shadow-lg">{[{ label: "Edit", icon: Edit3, action: "edit" }, { label: item.pinned ? "Unpin" : "Pin", icon: Pin, action: "pin" }, { label: "Delete", icon: Trash2, action: "delete" }].map(action => <button key={action.action} disabled={busy} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-[var(--surface-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600" onClick={() => { setMenu(null); setActionError(""); if (action.action === "edit") setEditor(item); else setConfirm({ item, action: action.action as "pin" | "delete", requestId: crypto.randomUUID() }); }}><action.icon size={16} />{action.label}</button>)}</div>}</div>}</div>
        </div>
        {owner && !!item.pendingNotifications && <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-primary-50 p-3 text-sm text-primary-900 dark:bg-primary-950 dark:text-primary-100"><span className="flex items-center gap-2"><AlertTriangle size={18} />Pending delivery: {item.pendingNotifications} notification(s)</span><button disabled={busy} onClick={() => retry(item)} className={primary}>Retry notifications</button></div>}
        <h3 className="mb-4 break-words text-xl font-extrabold">{item.title}</h3><AnnouncementBody body={item.bodySource ?? item.body} format={item.bodyFormat} />
      </article></li>)}</ul>
      {cursor && <div className="text-center"><button disabled={moreBusy || busy} onClick={loadMore} className={button}><ChevronDown size={16} />{moreBusy ? "Loading..." : `Load more (${items.length} shown)`}</button></div>}
    </>}
    <Dialog open={!!editor} onClose={closeEditor} aria-labelledby="announcement-dialog-title" fullWidth maxWidth="sm" slots={{ transition: ClassModalTransition }} slotProps={{ paper: { sx: { borderRadius: 4, background: "var(--surface)", color: "var(--foreground)", fontFamily: "inherit" } } }}>
      {editor && <AnnouncementForm key={editor === "new" ? "new" : editor.announcementId} item={editor === "new" ? undefined : editor} groups={groups} busy={busy} error={actionError} onSave={save} onCancel={closeEditor} />}
    </Dialog>
    <Dialog open={!!confirm} onClose={closeConfirm} aria-labelledby="announcement-confirm-title" fullWidth maxWidth="xs" slots={{ transition: ClassModalTransition }} slotProps={{ paper: { sx: { borderRadius: 4, background: "var(--surface)", color: "var(--foreground)", fontFamily: "inherit" } } }}>
      <div className="space-y-4 p-6"><h2 id="announcement-confirm-title" className="text-xl font-extrabold">{confirm?.action === "delete" ? "Delete announcement?" : confirm?.item.pinned ? "Unpin announcement?" : "Pin announcement?"}</h2><p className="break-words text-sm text-[var(--foreground-muted)]">{confirm?.action === "delete" ? "This announcement will no longer be available to students." : "Pinned announcements appear first for their audience."}</p>{actionError && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-red-900">{actionError}</p>}<div className="flex justify-end gap-2"><button className={button} disabled={busy} onClick={closeConfirm}>Cancel</button><button className={primary} disabled={busy} onClick={mutate}>{busy ? "Saving..." : "Confirm"}</button></div></div>
    </Dialog>
  </section>;
}

function Avatar({ item }: { item: ClassAnnouncement }) {
  const [failed, setFailed] = useState(false);
  return <div aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-100 font-bold text-primary-800">{item.author?.avatarUrl && !failed ? <img src={item.author.avatarUrl} alt="" className="h-full w-full object-cover" onError={() => setFailed(true)} /> : (item.author?.displayName || "Teacher").slice(0, 1)}</div>;
}
export default function ClassAnnouncements(props: { classId: string; owner: boolean }) {
  return <Workspace key={`${props.classId}:${props.owner}`} {...props} />;
}
