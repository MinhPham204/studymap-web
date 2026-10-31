import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { publicationApi, type AiPublication } from "./knowledge-check-publication-api";
import type { KnowledgeCheckDraft } from "./knowledge-check-draft";
const field = "rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[var(--foreground)] disabled:opacity-50";
export default function KnowledgeCheckPublishActions({ draft, blocked, onPublished, onBusyChange, quizModal = false, onDone }: {draft: KnowledgeCheckDraft; blocked: boolean; onPublished?: (publication: AiPublication) => void; onBusyChange?: (busy: boolean) => void; quizModal?: boolean; onDone?: () => void}) {
  const [reviewed, setReviewed] = useState(false);
  const [approved, setApproved] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { onBusyChange?.(busy); return () => onBusyChange?.(false); }, [busy, onBusyChange]);
  const [title, setTitle] = useState("");
  const [duration, setDuration] = useState("20");
  const [attempts, setAttempts] = useState("1");
  const [quizRequired, setQuizRequired] = useState("");
  const [cardRequired, setCardRequired] = useState("");
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<AiPublication | null>(null);
  const quiz = draft.items.some(i => i.type !== "FLASHCARD");
  const cards = draft.items.some(i => i.type === "FLASHCARD");
  async function approve() {
    setBusy(true); setError("");
    try { await publicationApi.approve(draft); setApproved(true); }
    catch { setError("Approval failed. Reload the saved draft and check your access and source."); }
    finally { setBusy(false); }
  }
  async function publish() {
    setBusy(true); setError("");
    try {
      const result = await publicationApi.publish(draft, {title: title.trim(), durationMinutes: quiz && duration ? Number(duration) : null,
        maxAttempts: quiz && attempts ? Number(attempts) : null, quizRequired: quiz ? quizRequired === "required" : null, flashcardRequired: cards ? cardRequired === "required" : null});
      setReceipt(result); onPublished?.(result);
    } catch { setError("Publication failed. Nothing is confirmed as published. Retry with the same settings, or reload and approve the current draft."); }
    finally { setBusy(false); }
  }
  return <section aria-label="Review and publish" className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
    <h3 className="font-semibold">Approve & publish</h3>
    <p className="text-sm">Publication creates an immutable copy for learners with roadmap access. Later draft edits do not update it.</p>
    {blocked && <p role="status">Save changes before approving or publishing.</p>}
    {receipt ? <div role="status" className="space-y-2"><p>{quizModal && receipt.quizId ? "Your quiz is now available to learners." : "Published successfully."}</p>
      {receipt.quizId && <Link className="block underline" to={`/quizzes/${encodeURIComponent(receipt.quizId)}/questions`}>{quizModal ? "View quiz" : "Open published quiz"}</Link>}
      {quizModal && onDone && <button type="button" className={field} onClick={onDone}>Done</button>}
      {receipt.flashcardSetId && <Link className="block underline" to={`/flashcards/teacher?roadmapId=${encodeURIComponent(draft.source.roadmapId)}`}>Open published flashcards</Link>}
    </div> : <fieldset disabled={blocked || busy || !draft.items.length} className="space-y-3">
      <label className="flex gap-2"><input type="checkbox" checked={reviewed} onChange={e => setReviewed(e.target.checked)} />I reviewed the questions, answers and explanations.</label>
      {!approved ? <button className={field} disabled={!reviewed} onClick={() => void approve()}>Approve saved draft</button> : <>
        <p>Approved revision {draft.editRevision ?? 0}. Configure publication below.</p>
        <label className="grid gap-1">Published title<input className={field} maxLength={200} value={title} onChange={e=>setTitle(e.target.value)} /></label>
        {quiz && <div className="flex flex-wrap gap-3"><label className="grid gap-1">Duration (minutes)<input className={field} type="number" min={1} value={duration} onChange={e=>setDuration(e.target.value)} /></label><label className="grid gap-1">Max attempts<input className={field} type="number" min={1} value={attempts} onChange={e=>setAttempts(e.target.value)} /></label></div>}
        {quiz && <label className="grid gap-1">Quiz requirement<select className={field} value={quizRequired} onChange={e=>setQuizRequired(e.target.value)}><option value="">Choose default</option><option value="optional">Optional</option><option value="required">Required</option></select></label>}
        {cards && <label className="grid gap-1">Flashcard requirement<select className={field} value={cardRequired} onChange={e=>setCardRequired(e.target.value)}><option value="">Choose default</option><option value="optional">Optional</option><option value="required">Required</option></select></label>}
        <button className={`${field} bg-[var(--primary)] font-semibold text-[var(--primary-fg)]`} disabled={!reviewed || !title.trim() || (quiz && (!quizRequired || (duration !== "" && Number(duration) < 1) || (attempts !== "" && Number(attempts) < 1))) || (cards && !cardRequired)} onClick={()=>void publish()}>Publish for learners</button>
      </>}
    </fieldset>}
    {busy && <p role="status">{approved ? "Publishing…" : "Approving…"}</p>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
