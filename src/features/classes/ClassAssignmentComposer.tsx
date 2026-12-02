import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import ClassActivityPlacementPanel from "./ClassActivityPlacementPanel";
import { classroomService, classError, type ClassAssignmentCompose, type ClassAssignmentContent, type ClassAssignmentDraft } from "./class.service";

const emptyContent: ClassAssignmentContent = { title: "", description: "", type: "TEXT_SUBMISSION", deadlineAt: null };
const field = "block w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 focus-visible:outline-2 focus-visible:outline-[var(--accent)]";
const button = "rounded-lg border border-[var(--border)] px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:opacity-50";
const primary = `${button} bg-[var(--accent)] text-[var(--accent-fg)]`;

function toLocalInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export default function ClassAssignmentComposer({ classId, allocationId, roadmapId, onAssigned }: {
  classId: string; allocationId: string; roadmapId?: string; onAssigned: () => void;
}) {
  const [workspace, setWorkspace] = useState<ClassAssignmentCompose>();
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const [mode, setMode] = useState<"compose" | "library">();
  const [draft, setDraft] = useState<ClassAssignmentDraft>();
  const [content, setContent] = useState(emptyContent);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const request = useRef<{ body: string; id: string } | null>(null);
  const inFlight = useRef(false);
  const restoreFocus = useRef(false);
  const newAssignment = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let active = true;
    setLoadError("");
    classroomService.assignmentCompose(classId, allocationId).then((value) => {
      if (!active) return;
      if (roadmapId && roadmapId !== value.destination.roadmapId) {
        setLoadError("The roadmap does not match this class assignment page.");
        return;
      }
      setWorkspace(value);
    }).catch((cause: unknown) => { if (active) setLoadError(classError(cause)); });
    return () => { active = false; };
  }, [classId, allocationId, roadmapId, reload]);

  useEffect(() => {
    if (!mode && restoreFocus.current) {
      newAssignment.current?.focus();
      restoreFocus.current = false;
    }
  }, [mode]);

  function close() {
    restoreFocus.current = true;
    setMode(undefined);
    setError("");
  }

  function openDraft(value?: ClassAssignmentDraft) {
    setDraft(value);
    setContent(value?.content ?? emptyContent);
    request.current = null;
    setError("");
    setMessage("");
    setMode("compose");
  }

  async function save(publish: boolean) {
    if (!workspace || inFlight.current) return;
    const input = { draftId: draft?.id, revision: draft?.revision, content };
    inFlight.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (publish) {
        const body = JSON.stringify(input);
        if (request.current?.body !== body) request.current = { body, id: crypto.randomUUID() };
        await classroomService.publishAssignment(classId, allocationId, { ...input, requestId: request.current.id });
        setWorkspace(current => current && { ...current, drafts: current.drafts.filter(item => item.id !== draft?.id) });
        close();
        setMessage("Assignment published and assigned.");
        request.current = null;
        onAssigned();
      } else {
        const saved = await classroomService.saveAssignmentDraft(classId, allocationId, input);
        setDraft(saved);
        setWorkspace(current => current && { ...current, drafts: [saved, ...current.drafts.filter(item => item.id !== saved.id)] });
        setMessage("Draft saved.");
      }
    } catch (cause) {
      setError(classError(cause));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  if (loadError) return <div role="alert" className="rounded-xl bg-[var(--surface)] p-4">
    <p>{loadError}</p>
    <button type="button" className={button} onClick={() => setReload(count => count + 1)}>Retry</button>
  </div>;
  if (!workspace) return <p role="status">Loading assignment destination…</p>;

  const { destination, drafts } = workspace;
  return <section aria-label="Class assignment actions" className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <Link to={`/classes/${encodeURIComponent(classId)}`} className="font-semibold text-[var(--accent)]">{destination.className}</Link>
        <p className="break-words text-sm text-[var(--foreground-muted)]">{destination.roadmapName} · {destination.audience}</p>
      </div>
      {!mode && <div className="flex flex-wrap gap-2">
        <button ref={newAssignment} type="button" className={primary} onClick={() => openDraft()}>New assignment</button>
        <button type="button" className={button} onClick={() => { setMessage(""); setMode("library"); }}>Assign from library</button>
      </div>}
    </div>
    {message && <p role="status" className="text-sm">{message}</p>}
    {mode === "compose" && <form className="space-y-3" onSubmit={event => { event.preventDefault(); void save(true); }}>
      <fieldset disabled={busy} className="space-y-3">
        <legend className="font-semibold">{draft ? "Edit draft" : "New assignment"}</legend>
        <label className="block">Title<input autoFocus className={field} maxLength={200} value={content.title ?? ""}
          onChange={event => setContent({ ...content, title: event.target.value })} /></label>
        <label className="block">Instructions<textarea className={field} maxLength={2000} rows={4} value={content.description ?? ""}
          onChange={event => setContent({ ...content, description: event.target.value })} /></label>
        <label className="block">Submission type<select className={field} value={content.type ?? "TEXT_SUBMISSION"}
          onChange={event => setContent({ ...content, type: event.target.value === "FILE_UPLOAD" ? "FILE_UPLOAD" : "TEXT_SUBMISSION" })}>
          <option value="TEXT_SUBMISSION">Text response</option><option value="FILE_UPLOAD">File upload</option>
        </select></label>
        <label className="block">Due date (optional)<input className={field} type="datetime-local" value={toLocalInput(content.deadlineAt)}
          onChange={event => setContent({ ...content, deadlineAt: event.target.value ? new Date(event.target.value).toISOString() : null })} /></label>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={primary} disabled={!content.title?.trim()}>Publish and assign</button>
          <button type="button" className={button} onClick={() => void save(false)}>Save draft</button>
          <button type="button" className={button} onClick={close}>Close</button>
        </div>
      </fieldset>
    </form>}
    {mode === "library" && <>
      <ClassActivityPlacementPanel classId={classId} className={destination.audience} allocationId={allocationId}
        roadmapId={destination.roadmapId} assignmentOnly onAssigned={onAssigned} />
      <button type="button" className={button} onClick={close}>Close library</button>
    </>}
    {!mode && drafts.length > 0 && <div>
      <h2 className="font-semibold">Drafts</h2>
      <ul className="divide-y divide-[var(--border)]">
        {drafts.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
          <span className="break-words">{item.content.title?.trim() || "Untitled assignment"}</span>
          <button type="button" className={button} onClick={() => openDraft(item)}>Continue draft</button>
        </li>)}
      </ul>
    </div>}
  </section>;
}
