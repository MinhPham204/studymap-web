import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useBlocker, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, FileText, Link2, Save } from "lucide-react";
import { RoadmapService } from "../../service/roadmap.service";
import { ContentLibraryService } from "../../service/content-library.service";
import { isValidNewAssignment } from "./new-roadmap-assignment.validation";

type PendingAssignment = {
  context: "LIBRARY" | "ROADMAP_EDITOR";
  roadmapId?: string;
  roadmapName?: string;
  title: string;
  description: string;
  assignmentType: "TEXT_SUBMISSION" | "FILE_UPLOAD";
};

export default function NewRoadmapAssignmentPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const pending = (location.state as { pendingRoadmapAssignment?: PendingAssignment } | null)?.pendingRoadmapAssignment;
  const [title, setTitle] = useState(pending?.title ?? "");
  const [instructions, setInstructions] = useState(pending?.description ?? "");
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedAssetId, setSavedAssetId] = useState("");
  const [error, setError] = useState("");
  const requestId = useRef(crypto.randomUUID());
  const attemptedPayload = useRef("");
  const exitPrompted = useRef(false);
  const valid = isValidNewAssignment(title, instructions);
  const dirty = Boolean(pending && !savedAssetId);
  const backTarget = useMemo(() => pending?.context === "ROADMAP_EDITOR" && pending.roadmapId
    ? `/roadmap/edt/${encodeURIComponent(pending.roadmapId)}` : "/content-library", [pending]);
  const blocker = useBlocker(() => dirty);

  useEffect(() => {
    if (blocker.state !== "blocked") { exitPrompted.current = false; return; }
    if (exitPrompted.current) return;
    exitPrompted.current = true;
    if (window.confirm("Discard this unsaved assignment? It has not been added to your library or roadmap.")) blocker.proceed();
    else blocker.reset();
  }, [blocker]);

  useEffect(() => {
    if (!dirty) return;
    const warnOnExit = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warnOnExit);
    return () => window.removeEventListener("beforeunload", warnOnExit);
  }, [dirty]);

  const goBack = () => {
    navigate(backTarget);
  };

  if (!pending || (pending.context === "ROADMAP_EDITOR" && !pending.roadmapId)) return <main className="mx-auto max-w-3xl px-4 py-12"><section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-sm"><h1 className="text-2xl font-bold text-[var(--foreground)]">No assignment draft to edit</h1><p className="mt-2 text-sm text-[var(--foreground-muted)]">Start from Content Library or Roadmap Kit to choose where this assignment belongs.</p><button type="button" onClick={() => navigate("/content-library")} className="mt-5 rounded-xl bg-primary-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-primary-800">Open Content Library</button></section></main>;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!valid || saving) return;
    setSaving(true); setError("");
    try {
      const assignment = { title: title.trim(), description: instructions.trim(), type: pending.assignmentType,
        visible: false, fileUrl: attachmentUrl.trim() || undefined };
      const fingerprint = JSON.stringify(assignment);
      if (attemptedPayload.current && attemptedPayload.current !== fingerprint) requestId.current = crypto.randomUUID();
      attemptedPayload.current = fingerprint;
      const id = pending.roadmapId
        ? (await RoadmapService.createAndAttachDraftActivity(pending.roadmapId, {
          requestId: requestId.current, assetType: "ASSIGNMENT", scope: "ROADMAP", assignment,
        })).result?.assetId
        : (await ContentLibraryService.create({ type: "ASSIGNMENT", title: assignment.title, description: assignment.description, assignmentType: pending.assignmentType, fileUrl: assignment.fileUrl })).result?.id;
      if (!id) throw new Error("The saved assignment was not returned.");
      setSavedAssetId(id);
    } catch {
      setError("We couldn't save this assignment. Your draft is still here; check the information and try again.");
    } finally { setSaving(false); }
  };

  if (savedAssetId) return <main className="min-h-dvh bg-[var(--background)] px-4 py-8 text-[var(--foreground)] sm:px-6 lg:py-12"><section className="mx-auto mt-10 max-w-3xl rounded-3xl border border-success-200 bg-[var(--surface)] p-8 text-center shadow-sm sm:p-10"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-success-50 text-success-700"><Save size={22}/></span><p className="mt-5 text-xs font-bold uppercase tracking-[0.16em] text-success-700">Saved to your library</p><h1 className="mt-2 text-2xl font-bold text-[var(--foreground)]">Assignment saved</h1><p className="mt-3 text-sm leading-6 text-[var(--foreground-muted)]">“{title.trim()}” was saved{pending?.roadmapId ? ` and attached to ${pending.roadmapName || "the selected roadmap"}` : " to your Content Library"}.</p><button type="button" onClick={() => navigate(backTarget, { replace: true, state: pending?.context === "LIBRARY" ? { libraryAssetCreated: true, kind: "ASSIGNMENT", createdAssetId: savedAssetId } : { roadmapActivityCreated: true, assetType: "ASSIGNMENT", assetId: savedAssetId } })} className="mt-7 inline-flex items-center gap-2 rounded-xl bg-primary-700 px-5 py-3 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-primary-800 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"><ArrowLeft size={16}/>Back to {pending?.context === "LIBRARY" ? "library" : "roadmap"}</button></section></main>;

  return <main className="min-h-dvh bg-[var(--background)] px-4 py-8 text-[var(--foreground)] sm:px-6 lg:py-12">
    <div className="mx-auto max-w-3xl">
      <button type="button" onClick={goBack} className="group inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[var(--foreground)] transition hover:bg-[var(--surface-muted)] hover:text-primary-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600"><ArrowLeft size={16} className="transition-transform group-hover:-translate-x-0.5"/>Back</button>
      <section className="mt-4 overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
      <header className="border-b border-[var(--border)] bg-gradient-to-br from-primary-50 via-[var(--surface)] to-accent-50 px-6 py-7 sm:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary-700">{pending.context === "LIBRARY" ? "Content Library" : "Roadmap Kit"} · Assignment</p>
          <h1 className="mt-2 text-2xl font-bold text-[var(--foreground)] sm:text-3xl">Write one assignment</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--foreground-muted)]">This stays as an unsaved draft until you save it.{pending.roadmapId ? <> It will be attached to <strong>{pending.roadmapName || "the selected roadmap"}</strong>.</> : " It will be saved to your Content Library without a roadmap."}</p>
        </header>
        <form onSubmit={save} className="space-y-6 p-6 sm:p-8">
          {error && <p role="alert" className="rounded-xl border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">{error}</p>}
          <label className="block text-sm font-semibold text-[var(--foreground)]">Assignment name<input autoFocus required maxLength={255} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Explain the water cycle" className="mt-2 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-3 text-base outline-none transition hover:border-primary-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-100"/></label>
          <label className="block text-sm font-semibold text-[var(--foreground)]">Instructions<textarea required rows={7} maxLength={10000} value={instructions} onChange={(event) => setInstructions(event.target.value)} placeholder="Describe what learners should do and how to complete the assignment." className="mt-2 w-full resize-y rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-3 leading-6 outline-none transition hover:border-primary-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-100"/><span className="mt-1 block text-xs font-normal text-[var(--foreground-muted)]">Required. Tell learners what to submit.</span></label>
          <label className="block text-sm font-semibold text-[var(--foreground)]">Supporting material URL <span className="font-normal text-[var(--foreground-muted)]">(optional)</span><span className="mt-2 flex items-center gap-2 rounded-xl border border-[var(--border)] px-3"><Link2 size={16} className="shrink-0 text-[var(--foreground-muted)]"/><input type="url" value={attachmentUrl} onChange={(event) => setAttachmentUrl(event.target.value)} placeholder="https://…" className="w-full bg-transparent py-3 text-sm outline-none"/></span><span className="mt-1 flex items-center gap-1 text-xs font-normal text-[var(--foreground-muted)]"><FileText size={13}/>A link to a file or reference learners may need.</span></label>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-5"><span className="text-xs text-[var(--foreground-muted)]">No Start or End dates are used for roadmap assignments.</span><button type="submit" disabled={!valid || saving} className="inline-flex items-center gap-2 rounded-xl bg-primary-700 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-primary-800 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0">{saving ? "Saving…" : <><Save size={16}/>Save assignment</>}</button></div>
        </form>
      </section>
    </div>
  </main>;
}
