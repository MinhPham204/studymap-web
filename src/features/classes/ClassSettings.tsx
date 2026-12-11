import { useRef, useState, type FormEvent } from "react";
import Dialog from "@mui/material/Dialog";
import ClassModalTransition from "./ClassModalTransition";
import { Calendar, Copy, Download, Edit3, KeyRound, Link2, LogOut, RefreshCw, Settings } from "lucide-react";
import { classError, classroomService, type Classroom, type ClassInput } from "./class.service";
import { CLASS_COLORS, classColorAvatar, classInitials } from "./class-presentation";

const button = "inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-bold hover:bg-[var(--surface-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:opacity-50";
const primary = `${button} !border-primary-700 !bg-primary-700 text-white hover:!bg-primary-800`;
const field = "mt-2 w-full min-w-0 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-[var(--foreground)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600";
const panel = "space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm sm:p-7";
function date(value?: string | null) { return value ? new Date(value).toLocaleDateString(undefined, { dateStyle: "long" }) : "Not available"; }
function DetailsForm({ classroom, busy, workspace, onSave, onCancel }: { classroom: Classroom; busy: boolean; workspace: boolean; onSave: (input: ClassInput) => void; onCancel: () => void }) {
  const [name, setName] = useState(classroom.name); const [description, setDescription] = useState(classroom.description || "");
  const [term, setTerm] = useState(classroom.academicTerm || ""); const [classColor, setClassColor] = useState(classroom.classColor || "blue");
  const attempt = useRef({ payload: "", id: crypto.randomUUID() });
  function submit(e: FormEvent) {
    e.preventDefault(); if (busy || !name.trim()) return;
    const payload = { name: name.trim(), description: description.trim(), academicTerm: term.trim(), ...(workspace ? { classColor } : {}) };
    const hash = JSON.stringify(payload); if (hash !== attempt.current.payload) attempt.current = { payload: hash, id: crypto.randomUUID() };
    onSave({ ...payload, requestId: attempt.current.id, expectedRevision: classroom.settingsRevision ?? 0 });
  }
  return <form onSubmit={submit} className="space-y-4">
    <div className="grid gap-5 sm:grid-cols-2"><label className="text-sm font-bold">Class name<input autoFocus required maxLength={200} disabled={busy} className={field} value={name} onChange={e => setName(e.target.value)} /></label><label className="text-sm font-bold">Academic term<input maxLength={100} disabled={busy} className={field} value={term} onChange={e => setTerm(e.target.value)} placeholder="e.g. Fall 2026" /></label></div>
    <label className="block text-sm font-bold">Description<textarea maxLength={2000} rows={4} disabled={busy} className={field} value={description} onChange={e => setDescription(e.target.value)} /></label>
    {workspace && <fieldset disabled={busy} className="space-y-3"><legend className="text-sm font-bold">Class color</legend>
      <div className="flex items-center gap-3 rounded-xl bg-[var(--surface-muted)] p-3"><span aria-hidden="true" className={`grid size-11 place-items-center rounded-xl font-bold ${classColorAvatar(classColor)}`}>{classInitials(name || "Class")}</span><span className="font-semibold">Appearance preview</span></div>
      <div role="radiogroup" aria-label="Class color" className="flex flex-wrap gap-3">{CLASS_COLORS.map(color => <label key={color.id} className="cursor-pointer"><input type="radio" name="class-settings-color" value={color.id} checked={classColor === color.id} onChange={() => setClassColor(color.id)} className="peer sr-only" /><span className={`grid size-9 place-items-center rounded-full ${color.swatch} ring-offset-2 peer-checked:ring-2 peer-checked:ring-[var(--accent)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-[var(--accent)]`}>{classColor === color.id && <span aria-hidden="true" className="font-bold text-white">✓</span>}<span className="sr-only">{color.label}</span></span></label>)}</div>
    </fieldset>}
    <div className="flex flex-wrap justify-end gap-2"><button type="button" className={button} disabled={busy} onClick={onCancel}>Cancel</button><button className={primary} disabled={busy || !name.trim()}>{busy ? "Saving..." : "Save class"}</button></div>
  </form>;
}

export default function ClassSettings({ classroom, onSaved, onLeft, editRequested = false, onEditingHandled, workspace = false }: {
  classroom: Classroom; onSaved: (value: Classroom) => void; onLeft: () => void; editRequested?: boolean; onEditingHandled?: () => void; workspace?: boolean;
}) {
  const [editing, setEditing] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [success, setSuccess] = useState("");
  const [confirm, setConfirm] = useState<{ action: "rotate" | "enrollment" | "leaderboard" | "leave"; requestId: string; revision: number } | null>(null);
  const codeInput = useRef<HTMLInputElement>(null); const linkInput = useRef<HTMLInputElement>(null); const trigger = useRef<HTMLButtonElement | null>(null);
  const [from, setFrom] = useState(() => new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10));
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const link = `${window.location.origin}/classes/join?code=${encodeURIComponent(classroom.joinCode || "")}`;
  const isEditing = editing || editRequested;
  function closeEdit() { setEditing(false); onEditingHandled?.(); }
  function start(action: "rotate" | "enrollment" | "leaderboard" | "leave", source: HTMLButtonElement) { trigger.current = source; setError(""); setSuccess(""); setConfirm({ action, requestId: crypto.randomUUID(), revision: classroom.settingsRevision ?? 0 }); }
  function closeConfirm() { if (!busy) { setConfirm(null); setError(""); requestAnimationFrame(() => trigger.current?.focus()); } }
  async function save(input: ClassInput) {
    if (busy) return; setBusy(true); setError(""); setSuccess("");
    try { const saved = await classroomService.edit(classroom.classId, input); onSaved({ ...saved, teacherProfile: saved.teacherProfile ?? classroom.teacherProfile }); closeEdit(); setSuccess("Class details saved."); }
    catch (e) { setError(classError(e)); } finally { setBusy(false); }
  }
  async function apply() {
    if (!confirm || busy) return; setBusy(true); setError("");
    try {
      if (confirm.action === "leave") { const result = await classroomService.leave(classroom.classId); if (result.code !== 1000) throw new Error(result.message || "Unable to leave this class."); onLeft(); }
      else {
        const input = { requestId: confirm.requestId, expectedRevision: confirm.revision };
        const saved = confirm.action === "rotate" ? await classroomService.rotateInvitation(classroom.classId, input)
          : confirm.action === "leaderboard" ? await classroomService.setStudentLeaderboard(classroom.classId, { ...input, enabled: !classroom.studentLeaderboardEnabled })
          : await classroomService.setEnrollment(classroom.classId, { ...input, enrollmentOpen: classroom.enrollmentOpen === false });
        onSaved({ ...saved, teacherProfile: saved.teacherProfile ?? classroom.teacherProfile });
        setSuccess(confirm.action === "rotate" ? "Invitation updated. The previous code and link no longer work." : confirm.action === "leaderboard" ? "Student leaderboard settings saved." : "Enrollment settings saved.");
      }
      setConfirm(null); requestAnimationFrame(() => trigger.current?.focus());
    } catch (e) { setError(classError(e)); } finally { setBusy(false); }
  }
  async function copy(kind: "code" | "link") {
    setError(""); setSuccess("");
    try { await navigator.clipboard.writeText(kind === "code" ? classroom.joinCode || "" : link); setSuccess(kind === "code" ? "Code copied." : "Link copied."); }
    catch { setError("Unable to copy. Select and copy the invitation below."); const input = kind === "code" ? codeInput.current : linkInput.current; input?.focus(); input?.select(); }
  }
  async function exportLog() {
    if (busy) return; setBusy(true); setError(""); setSuccess("");
    try {
      const begin = new Date(from + "T00:00:00Z"); const end = new Date(to + "T00:00:00Z"); end.setUTCDate(end.getUTCDate() + 1);
      if (!Number.isFinite(begin.getTime()) || !Number.isFinite(end.getTime()) || begin >= end || end.getTime() - begin.getTime() > 90 * 86400000) throw new Error("Choose a range of 1–90 days.");
      const blob = await classroomService.exportLog(classroom.classId, begin.toISOString(), end.toISOString());
      if (!(blob instanceof Blob) || !blob.size) throw new Error("The log could not be downloaded. Please try again.");
      const url = URL.createObjectURL(blob);
      try { const a = document.createElement("a"); a.href = url; a.download = "class-audit-log.csv"; document.body.append(a); a.click(); a.remove(); }
      finally { setTimeout(() => URL.revokeObjectURL(url), 0); }
      setSuccess("Log download started.");
    } catch (e) { setError(classError(e)); } finally { setBusy(false); }
  }
  return <section aria-label="Class settings" className="space-y-6 font-sans text-[var(--foreground)]">
    {error && !confirm && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800 dark:bg-red-950 dark:text-red-100">{error}</p>}
    {success && <p role="status" className="rounded-xl border border-primary-200 bg-primary-50 p-4 text-primary-900 dark:bg-primary-950 dark:text-primary-100">{success}</p>}
    <section className={panel} aria-labelledby="class-details-title"><div className="flex flex-wrap items-center justify-between gap-3"><h2 id="class-details-title" className="flex items-center gap-2 text-xl font-extrabold"><Settings size={20} className="text-[var(--foreground-muted)]" />{workspace ? "Class Information" : "Class details"}</h2>{classroom.owner && !isEditing && <button className={button} disabled={busy} onClick={() => { setEditing(true); setError(""); }}><Edit3 size={16} />Edit details</button>}</div>
      {isEditing && classroom.owner ? <DetailsForm classroom={classroom} busy={busy} workspace={workspace} onSave={save} onCancel={closeEdit} /> : <dl className="grid min-w-0 grid-cols-1 gap-6 sm:grid-cols-2">
        <div><dt className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--foreground-muted)]">Class name</dt><dd className="break-words font-semibold">{classroom.name}</dd></div>
        {workspace && <div><dt className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--foreground-muted)]">Class color</dt><dd className="flex items-center gap-2"><span aria-hidden="true" className={`size-5 rounded-full ${CLASS_COLORS.find(color => color.id === classroom.classColor)?.swatch || CLASS_COLORS[0].swatch}`} />{CLASS_COLORS.find(color => color.id === classroom.classColor)?.label || "Blue"}</dd></div>}
        <div><dt className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--foreground-muted)]">Academic term</dt><dd>{classroom.academicTerm || "Not specified"}</dd></div>
        <div className="sm:col-span-2"><dt className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--foreground-muted)]">Description</dt><dd className="whitespace-pre-wrap break-words leading-7">{classroom.description || "No description provided."}</dd></div>
        <div><dt className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--foreground-muted)]">Instructor</dt><dd className="break-words">{classroom.teacherProfile?.displayName || "Teacher"}</dd></div>
        <div><dt className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--foreground-muted)]">Created</dt><dd className="flex items-center gap-2"><Calendar size={16} />{date(classroom.createdAt)}</dd></div>
      </dl>}
    </section>
    {classroom.owner ? <>
      <section className={panel} aria-labelledby="class-invitations-title"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="class-invitations-title" className="text-xl font-extrabold">{workspace ? "Enrollment & invitation" : "Invitations & access"}</h2><p className="mt-1 text-sm text-[var(--foreground-muted)]">{classroom.enrollmentOpen === false ? "New students cannot join. Current members keep access." : "Students can join using the current code or invitation link."}</p></div><div className="flex flex-wrap items-center gap-3">{workspace && <><button role="switch" aria-label="Allow student enrollment" aria-checked={classroom.enrollmentOpen !== false} disabled={busy} onClick={e => start("enrollment", e.currentTarget)} className={`h-8 w-14 shrink-0 rounded-full border-2 border-transparent p-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:opacity-50 ${classroom.enrollmentOpen === false ? "bg-ink-400" : "bg-primary-700"}`}><span className={`block h-6 w-6 rounded-full bg-white shadow transition-transform ${classroom.enrollmentOpen === false ? "translate-x-0" : "translate-x-6"}`} /></button><span className="text-sm font-semibold">{classroom.enrollmentOpen === false ? "Closed" : "Open"}</span></>}<button className={button} disabled={busy} onClick={e => start("rotate", e.currentTarget)}><RefreshCw size={16} />Generate new code</button></div></div>
        <div className="grid gap-5 lg:grid-cols-2"><div className="rounded-xl bg-[var(--surface-muted)] p-4"><label className="block min-w-0 text-sm font-bold"><span className="flex items-center gap-2"><KeyRound size={16} />Class code</span><input ref={codeInput} readOnly value={classroom.joinCode || ""} onFocus={e => e.currentTarget.select()} className={`${field} font-mono`} /></label><button className={`${primary} mt-3`} disabled={busy || !classroom.joinCode} onClick={() => copy("code")}><Copy size={16} />Copy class code</button></div>
          <div className="rounded-xl bg-[var(--surface-muted)] p-4"><label className="block min-w-0 text-sm font-bold"><span className="flex items-center gap-2"><Link2 size={16} />Invitation link</span><input ref={linkInput} readOnly value={link} onFocus={e => e.currentTarget.select()} className={field} /></label><button className={`${button} mt-3`} disabled={busy || !classroom.joinCode} onClick={() => copy("link")}><Copy size={16} />Copy invitation link</button></div></div>
      </section>
      {workspace && <section className={`${panel} !space-y-3`} aria-labelledby="student-leaderboard-setting"><div className="flex flex-wrap items-center justify-between gap-4"><div><h2 id="student-leaderboard-setting" className="text-lg font-extrabold">Student leaderboard</h2><p className="mt-1 max-w-2xl text-sm text-[var(--foreground-muted)]">Allow students to compare one aggregate class measure: progress, performance, or on-time completion. Names, scores, submissions, and individual progress stay private.</p></div><button role="switch" aria-label="Enable student leaderboard" aria-checked={classroom.studentLeaderboardEnabled === true} disabled={busy} onClick={e => start("leaderboard", e.currentTarget)} className={`h-8 w-14 shrink-0 rounded-full border-2 border-transparent p-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:opacity-50 ${classroom.studentLeaderboardEnabled ? "bg-primary-700" : "bg-ink-400"}`}><span className={`block size-6 rounded-full bg-white shadow transition-transform ${classroom.studentLeaderboardEnabled ? "translate-x-6" : "translate-x-0"}`} /></button></div><p className="text-xs text-[var(--foreground-muted)]">Off by default. Existing classes remain private until enabled.</p></section>}
      {!workspace && <section className={panel}><div className="flex items-center justify-between gap-4"><div><h2 className="text-xl font-extrabold">Allow student enrollment <span className="ml-2 text-sm text-[var(--foreground-muted)]">{classroom.enrollmentOpen === false ? "Closed" : "Open"}</span></h2><p className="mt-2 text-sm text-[var(--foreground-muted)]">{classroom.enrollmentOpen === false ? "New students cannot join. Current members keep access." : "Students can join using the current code or invitation link."}</p></div><button role="switch" aria-label="Allow student enrollment" aria-checked={classroom.enrollmentOpen !== false} disabled={busy} onClick={e => start("enrollment", e.currentTarget)} className={`h-8 w-14 shrink-0 rounded-full border-2 border-transparent p-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:opacity-50 ${classroom.enrollmentOpen === false ? "bg-ink-400" : "bg-primary-700"}`}><span className={`block h-6 w-6 rounded-full bg-white shadow transition-transform ${classroom.enrollmentOpen === false ? "translate-x-0" : "translate-x-6"}`} /></button></div></section>}
      {!workspace && <section className={panel}><div><h2 className="text-xl font-extrabold">Activity log</h2><p className="mt-2 text-sm text-[var(--foreground-muted)]">Export recorded announcement and settings changes. Earlier activity is unavailable; the CSV includes coverage information. Maximum 90 days and 10,000 events per export.</p></div><div className="flex flex-wrap items-end gap-3"><label className="text-sm font-bold">From (UTC)<input type="date" className={field} value={from} onChange={e => setFrom(e.target.value)} disabled={busy} /></label><label className="text-sm font-bold">Through (UTC)<input type="date" className={field} value={to} onChange={e => setTo(e.target.value)} disabled={busy} /></label><button className={button} disabled={busy} onClick={exportLog}><Download size={16} />{busy ? "Working..." : "Export Log"}</button></div></section>}
    </> : <section className={panel}><h2 className="text-xl font-extrabold">Your membership</h2><p className="text-sm text-[var(--foreground-muted)]">Joined {date(classroom.joinedAt)}</p><p className="text-sm text-[var(--foreground-muted)]">Leaving removes your access to this class. You need a valid invitation and open enrollment to rejoin.</p><button className={`${button} !bg-red-50 !text-red-800`} disabled={busy} onClick={e => start("leave", e.currentTarget)}><LogOut size={16} />Leave class</button></section>}
    <Dialog open={!!confirm} onClose={closeConfirm} fullWidth maxWidth="xs" aria-labelledby="settings-confirm-title" slots={{ transition: ClassModalTransition }} slotProps={{ paper: { sx: { borderRadius: 4, background: "var(--surface)", color: "var(--foreground)", fontFamily: "inherit" } } }}><div className="space-y-4 p-6"><h2 id="settings-confirm-title" className="text-xl font-extrabold">{confirm?.action === "rotate" ? "Generate a new invitation?" : confirm?.action === "leave" ? "Leave this class?" : confirm?.action === "leaderboard" ? classroom.studentLeaderboardEnabled ? "Turn off student leaderboard?" : "Enable student leaderboard?" : classroom.enrollmentOpen === false ? "Open enrollment?" : "Close enrollment?"}</h2><p className="text-sm text-[var(--foreground-muted)]">{confirm?.action === "rotate" ? "The previous code and invitation link will stop working. Current members keep access." : confirm?.action === "leave" ? "You will lose access to this class." : confirm?.action === "leaderboard" ? "Students will only see one aggregate metric at a time. Individual submissions, grades, and progress remain private." : "Current members keep access to their class content."}</p>{error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-red-900">{error}</p>}<div className="flex justify-end gap-2"><button className={button} disabled={busy} onClick={closeConfirm}>Cancel</button><button autoFocus className={primary} disabled={busy} onClick={apply}>{busy ? "Saving..." : "Confirm"}</button></div></div></Dialog>
  </section>;
}
