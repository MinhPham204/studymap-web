import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Copy, Plus, Save, Trash2 } from "lucide-react";
import { useBlocker, useNavigate, useParams } from "react-router-dom";
import { ContentLibraryService } from "../../service/content-library.service";
import {
  CopyWorkingCopyRepository,
  buildSaveCopyPayload,
  createWorkingCopy,
  decideUnsavedNavigation,
  isCopyDirty,
  isCopyPayloadValid,
  localDraftErrorMessage,
  shouldWarnBeforeUnload,
  type CopyAssetKind,
  type CopyWorkingPayload,
  type WorkingCopy,
} from "./copy-working-copy";

const inputClass = "mt-1.5 w-full rounded-xl border border-ink-300 bg-white px-4 py-3 text-sm text-ink-900 shadow-sm transition placeholder:text-ink-400 hover:border-ink-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-100";
const secondaryButton = "inline-flex items-center justify-center gap-2 rounded-xl border border-ink-200 bg-white px-4 py-2.5 text-sm font-semibold text-ink-700 shadow-sm transition hover:border-primary-300 hover:bg-primary-50 hover:text-primary-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:opacity-50";
const primaryButton = "inline-flex items-center justify-center gap-2 rounded-xl bg-primary-700 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-primary-800 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 motion-reduce:transform-none";

function isCopyKind(value: string | undefined): value is CopyAssetKind {
  return value === "QUIZ" || value === "ASSIGNMENT" || value === "FLASHCARD";
}

function toQuestionPayload(question: NonNullable<import("../../service/content-library.service").LibraryPreview["questions"]>[number]) {
  return {
    questionText: question.questionText ?? "",
    questionType: (question.questionType ?? "MULTIPLE_CHOICE") as "MULTIPLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER",
    codeSnippet: question.codeSnippet ?? "",
    imageUrl: question.imageUrl ?? "",
    explanation: question.explanation ?? "",
    correctAnswer: question.correctAnswer ?? "",
    points: question.points ?? 1,
    options: (question.options ?? []).map((option, index) => ({ optionText: option.optionText ?? "", isCorrect: Boolean(option.isCorrect), orderIndex: index + 1 })),
  };
}

export default function ContentCopyEditorPage() {
  const { kind: rawKind, assetId = "" } = useParams();
  const kind = rawKind?.toUpperCase();
  const navigate = useNavigate();
  const [sourceTitle, setSourceTitle] = useState("");
  const [copy, setCopy] = useState<WorkingCopy<CopyWorkingPayload> | null>(null);
  const [recoveredCopy, setRecoveredCopy] = useState<WorkingCopy<CopyWorkingPayload> | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingDraft, setDeletingDraft] = useState(false);
  const [error, setError] = useState("");
  const [storageWarning, setStorageWarning] = useState("");
  const [savedAssetId, setSavedAssetId] = useState("");
  const requestId = useRef("");
  const dirty = isCopyDirty(copy);
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty
    && (currentLocation.pathname !== nextLocation.pathname
      || currentLocation.search !== nextLocation.search
      || currentLocation.hash !== nextLocation.hash));

  const startFresh = useCallback(async (payload: CopyWorkingPayload) => {
    setRecoveredCopy(null);
    setCopy(createWorkingCopy(kind as CopyAssetKind, assetId, payload));
  }, [kind, assetId]);

  useEffect(() => {
    let active = true;
    async function loadSource() {
      if (!isCopyKind(kind) || !assetId) { setError("This copy link is not valid."); setLoading(false); return; }
      try {
        let payload: CopyWorkingPayload;
        const response = await ContentLibraryService.preview(kind, assetId);
        const source = response.result;
        if (!source) throw new Error("Source not found.");
        setSourceTitle(source.title);
        if (kind === "QUIZ") {
          payload = { title: `${source.title} (Copy)`, description: source.description ?? "", durationMinutes: source.durationMinutes ?? undefined,
            maxAttempts: source.maxAttempts ?? undefined, questions: (source.questions ?? []).map(toQuestionPayload) };
        } else if (kind === "ASSIGNMENT") {
          payload = { title: `${source.title} (Copy)`, description: source.description ?? "",
            assignmentType: source.assignmentType === "FILE_UPLOAD" || source.assignmentType === "FILE" || source.assignmentType === "FILE_SUBMISSION" ? "FILE_UPLOAD" : "TEXT_SUBMISSION" };
        } else {
          payload = { title: `${source.title} (Copy)`, description: source.description ?? "", cards: (source.cards ?? []).map((card) => ({
            frontContent: card.frontContent ?? "", backContent: card.backContent ?? "", hint: card.hint ?? "",
          })) };
        }
        if (!active) return;
        const recovered = await CopyWorkingCopyRepository.get(kind, assetId);
        if (!active) return;
        if (recovered) setRecoveredCopy(recovered);
        else await startFresh(payload);
      } catch {
        if (active) setError("This content is unavailable or you no longer have permission to make a copy.");
      } finally { if (active) setLoading(false); }
    }
    void loadSource();
    return () => { active = false; };
  }, [kind, assetId, startFresh]);

  useEffect(() => {
    if (!copy || savedAssetId) return;
    let active = true;
    void CopyWorkingCopyRepository.put(copy).then(() => { if (active) setStorageWarning(""); })
      .catch((failure) => { if (active) setStorageWarning(localDraftErrorMessage(failure)); });
    return () => { active = false; };
  }, [copy, savedAssetId]);

  useEffect(() => {
    if (!shouldWarnBeforeUnload(dirty)) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const updatePayload = (patch: Partial<CopyWorkingPayload>) => setCopy((current) => current ? {
    ...current, workingPayload: { ...current.workingPayload, ...patch }, updatedAt: new Date().toISOString(),
  } : current);
  const updateQuestion = (index: number, patch: Partial<NonNullable<CopyWorkingPayload["questions"]>[number]>) => {
    const questions = [...(copy?.workingPayload.questions ?? [])];
    questions[index] = { ...questions[index], ...patch };
    updatePayload({ questions });
  };
  const updateCard = (index: number, patch: Partial<NonNullable<CopyWorkingPayload["cards"]>[number]>) => {
    const cards = [...(copy?.workingPayload.cards ?? [])];
    cards[index] = { ...cards[index], ...patch };
    updatePayload({ cards });
  };

  const saveCopy = async (continueBlockedNavigation = false) => {
    if (!copy || !isCopyKind(kind)) return false;
    setSaving(true); setError("");
    requestId.current ||= crypto.randomUUID();
    const payload = copy.workingPayload;
    try {
      const response = await ContentLibraryService.saveCopy(buildSaveCopyPayload(kind, assetId, requestId.current, payload));
      const id = response.result?.id;
      if (!id) throw new Error("The saved copy was not returned.");
      await CopyWorkingCopyRepository.delete(kind, assetId);
      setSavedAssetId(id); setCopy(null); setRecoveredCopy(null);
      if (continueBlockedNavigation && blocker.state === "blocked"
        && decideUnsavedNavigation("SAVE", true) === "PROCEED") blocker.proceed();
      return true;
    } catch {
      setError("We couldn't save this copy. Your changes are still here; check the fields or connection and try again.");
      return false;
    } finally { setSaving(false); }
  };

  const discardAndLeave = async () => {
    if (!isCopyKind(kind)) return;
    setDeletingDraft(true); setError("");
    try {
      await CopyWorkingCopyRepository.delete(kind, assetId);
      setCopy(null);
      if (blocker.state === "blocked" && decideUnsavedNavigation("DISCARD", false, true) === "PROCEED") blocker.proceed();
      else navigate("/content-library");
    } catch (failure) { setError(localDraftErrorMessage(failure)); }
    finally { setDeletingDraft(false); }
  };

  if (loading) return <main className="mx-auto max-w-4xl px-4 py-12"><div role="status" className="rounded-3xl border border-ink-200 bg-white p-8 shadow-sm"><p className="animate-pulse text-sm text-ink-600">Preparing your working copy…</p></div></main>;
  if (error && !copy && !recoveredCopy && !savedAssetId) return <main className="mx-auto max-w-4xl px-4 py-12"><section role="alert" className="rounded-3xl border border-red-200 bg-red-50 p-7 text-red-900"><h1 className="text-xl font-bold">Copy unavailable</h1><p className="mt-2 text-sm">{error}</p><button type="button" onClick={() => navigate("/content-library")} className={`${secondaryButton} mt-5`}>Back to library</button></section></main>;

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-8 text-ink-900 sm:px-6 lg:px-8">
      <button type="button" onClick={() => navigate("/content-library")} className="group inline-flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold text-ink-600 transition hover:bg-white hover:text-primary-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600"><ArrowLeft aria-hidden="true" size={17} className="transition-transform group-hover:-translate-x-0.5"/>Back to Content Library</button>
      {savedAssetId ? <section className="mt-7 rounded-3xl border border-green-200 bg-gradient-to-br from-green-50 to-white p-8 shadow-sm sm:p-10"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-green-100 text-green-800"><Check aria-hidden="true" size={24}/></span><p className="mt-5 text-xs font-bold uppercase tracking-[0.16em] text-green-800">Saved to your library</p><h1 className="mt-2 text-3xl font-bold">{copy?.workingPayload.title || "Your copy is ready"}</h1><p className="mt-3 text-sm leading-6 text-ink-600">Your saved copy is independent from “{sourceTitle}”. The source and its current uses are unchanged.</p><div className="mt-7 flex flex-wrap gap-3"><button type="button" onClick={() => navigate(`/content-library/open/${kind}/${encodeURIComponent(savedAssetId)}`)} className={primaryButton}>Open saved copy</button><button type="button" onClick={() => navigate("/content-library", { state: { replaceSource: { id: assetId, kind, title: sourceTitle }, replacementAssetId: savedAssetId } })} className={secondaryButton}>Replace usage…</button><button type="button" onClick={() => navigate("/content-library")} className={secondaryButton}>Back to library</button></div></section>
        : recoveredCopy ? <section role="dialog" aria-modal="true" aria-labelledby="recovery-title" className="mt-7 rounded-3xl border border-primary-200 bg-white p-7 shadow-xl shadow-primary-900/5 sm:p-9"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-800"><Copy aria-hidden="true" size={22}/></div><p className="mt-5 text-xs font-bold uppercase tracking-[0.16em] text-primary-700">Unfinished copy found</p><h1 id="recovery-title" className="mt-2 text-2xl font-bold">Resume your changes?</h1><p className="mt-3 text-sm leading-6 text-ink-600">A saved draft for “{sourceTitle}” is available in this browser. Resume it or discard it and start from the current source.</p>{error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}<div className="mt-7 flex flex-wrap gap-3"><button type="button" onClick={() => { setCopy(recoveredCopy); setRecoveredCopy(null); }} className={primaryButton}>Resume copy</button><button type="button" disabled={deletingDraft} onClick={async () => { setDeletingDraft(true); setError(""); try { await CopyWorkingCopyRepository.delete(kind as CopyAssetKind, assetId); await startFresh(recoveredCopy.baseSnapshot); } catch (failure) { setError(localDraftErrorMessage(failure)); } finally { setDeletingDraft(false); } }} className={secondaryButton}>{deletingDraft ? "Discarding…" : "Discard and start over"}</button></div></section>
          : copy && <>
            <header className="mt-7 rounded-3xl border border-ink-200 bg-gradient-to-br from-white via-white to-primary-50/70 p-6 shadow-sm sm:p-9"><div className="flex flex-wrap items-start justify-between gap-5"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-primary-700">Working copy · {kind === "QUIZ" ? "Quiz" : kind === "ASSIGNMENT" ? "Assignment" : "Flashcard set"}</p><h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Edit your copy</h1><p className="mt-2 text-sm leading-6 text-ink-600">Editing a separate draft based on “{sourceTitle}”. The source is unchanged.</p></div><span className={`rounded-full px-3 py-1.5 text-xs font-bold ${dirty ? "bg-amber-100 text-amber-900" : "bg-green-100 text-green-900"}`}>{dirty ? "Unsaved changes" : "No changes yet"}</span></div></header>
            {storageWarning && <p role="alert" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">{storageWarning}</p>}
            {error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            <section className="mt-6 rounded-2xl border border-ink-200 bg-white p-5 shadow-sm sm:p-7"><h2 className="text-lg font-bold">About this {kind === "QUIZ" ? "quiz" : kind === "ASSIGNMENT" ? "assignment" : "set"}</h2><label className="mt-5 block text-sm font-semibold">Title<input className={inputClass} maxLength={255} value={copy.workingPayload.title} onChange={(event) => updatePayload({ title: event.target.value })}/></label><label className="mt-4 block text-sm font-semibold">Description<textarea className={inputClass} rows={3} maxLength={2000} value={copy.workingPayload.description} onChange={(event) => updatePayload({ description: event.target.value })}/></label>
              {kind === "ASSIGNMENT" && <label className="mt-4 block max-w-sm text-sm font-semibold">Submission format<select className={inputClass} value={copy.workingPayload.assignmentType} onChange={(event) => updatePayload({ assignmentType: event.target.value as CopyWorkingPayload["assignmentType"] })}><option value="TEXT_SUBMISSION">Written response</option><option value="FILE_UPLOAD">File upload</option></select></label>}
              {kind === "QUIZ" && <div className="mt-4 grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold">Time limit in minutes<input type="number" min="1" className={inputClass} value={copy.workingPayload.durationMinutes ?? ""} onChange={(event) => updatePayload({ durationMinutes: event.target.value ? Number(event.target.value) : undefined })}/></label><label className="text-sm font-semibold">Maximum attempts<input type="number" min="1" className={inputClass} value={copy.workingPayload.maxAttempts ?? ""} onChange={(event) => updatePayload({ maxAttempts: event.target.value ? Number(event.target.value) : undefined })}/></label></div>}
            </section>
            {kind === "QUIZ" && <section className="mt-6 space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold">Questions <span className="text-sm font-medium text-ink-500">({copy.workingPayload.questions?.length ?? 0})</span></h2><button type="button" onClick={() => updatePayload({ questions: [...(copy.workingPayload.questions ?? []), { questionText: "", questionType: "MULTIPLE_CHOICE", correctAnswer: "", points: 1, options: [{ optionText: "", isCorrect: true, orderIndex: 1 }, { optionText: "", isCorrect: false, orderIndex: 2 }] }] })} className={secondaryButton}><Plus aria-hidden="true" size={16}/>Add question</button></div>{(copy.workingPayload.questions ?? []).map((question, index) => <article key={index} className="rounded-2xl border border-ink-200 bg-white p-5 shadow-sm transition hover:border-primary-200 hover:shadow-md sm:p-6"><div className="flex items-center justify-between"><span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-bold text-primary-800">Question {index + 1}</span><button type="button" aria-label={`Remove question ${index + 1}`} onClick={() => updatePayload({ questions: copy.workingPayload.questions?.filter((_, questionIndex) => questionIndex !== index) })} className="rounded-lg p-2 text-ink-500 transition hover:bg-red-50 hover:text-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-600"><Trash2 aria-hidden="true" size={16}/></button></div><label className="mt-4 block text-sm font-semibold">Prompt<textarea rows={3} className={inputClass} value={question.questionText} onChange={(event) => updateQuestion(index, { questionText: event.target.value })}/></label><div className="mt-4 grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold">Question type<select className={inputClass} value={question.questionType} onChange={(event) => updateQuestion(index, { questionType: event.target.value as "MULTIPLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER", options: event.target.value === "SHORT_ANSWER" ? [] : question.options.length ? question.options : [{ optionText: "", isCorrect: true, orderIndex: 1 }, { optionText: "", isCorrect: false, orderIndex: 2 }] })}><option value="MULTIPLE_CHOICE">Multiple choice</option><option value="TRUE_FALSE">True / False</option><option value="SHORT_ANSWER">Short answer</option></select></label><label className="text-sm font-semibold">Points<input type="number" min="1" className={inputClass} value={question.points} onChange={(event) => updateQuestion(index, { points: Number(event.target.value) })}/></label></div><div className="mt-4 grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold">Code snippet<textarea rows={3} className={inputClass} value={question.codeSnippet ?? ""} onChange={(event) => updateQuestion(index, { codeSnippet: event.target.value })}/></label><label className="text-sm font-semibold">Image URL<input className={inputClass} value={question.imageUrl ?? ""} onChange={(event) => updateQuestion(index, { imageUrl: event.target.value })}/></label></div>{question.questionType === "SHORT_ANSWER" ? <label className="mt-5 block text-sm font-semibold">Accepted answer<input className={inputClass} value={question.correctAnswer} onChange={(event) => updateQuestion(index, { correctAnswer: event.target.value })}/></label> : <fieldset className="mt-5"><legend className="text-sm font-semibold">Answer choices · select the correct answer</legend><div className="mt-2 space-y-2">{question.options.map((option, optionIndex) => <div key={optionIndex} className="flex items-center gap-2"><input aria-label={`Mark choice ${optionIndex + 1} correct`} type="radio" checked={option.isCorrect} onChange={() => { const options = question.options.map((item, i) => ({ ...item, isCorrect: i === optionIndex })); updateQuestion(index, { options, correctAnswer: option.optionText }); }} className="h-4 w-4 accent-primary-700"/><input className={inputClass.replace("mt-1.5", "mt-0")} value={option.optionText} onChange={(event) => { const options = question.options.map((item, i) => i === optionIndex ? { ...item, optionText: event.target.value } : item); updateQuestion(index, { options, ...(option.isCorrect ? { correctAnswer: event.target.value } : {}) }); }} placeholder={`Choice ${optionIndex + 1}`}/><button type="button" aria-label={`Remove choice ${optionIndex + 1}`} onClick={() => updateQuestion(index, { options: question.options.filter((_, i) => i !== optionIndex) })} className="rounded-lg p-2 text-ink-500 transition hover:bg-red-50 hover:text-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-600"><Trash2 aria-hidden="true" size={15}/></button></div>)}</div><button type="button" onClick={() => updateQuestion(index, { options: [...question.options, { optionText: "", isCorrect: false, orderIndex: question.options.length + 1 }] })} className="mt-3 text-sm font-semibold text-primary-700 transition hover:text-primary-900 hover:underline">Add choice</button></fieldset>}<label className="mt-4 block text-sm font-semibold">Explanation<textarea rows={2} className={inputClass} value={question.explanation ?? ""} onChange={(event) => updateQuestion(index, { explanation: event.target.value })}/></label></article>)}{!copy.workingPayload.questions?.length && <p className="rounded-2xl border border-dashed border-ink-300 bg-white p-7 text-center text-sm text-ink-600">No questions yet. Add one when you're ready.</p>}</section>}
            {kind === "FLASHCARD" && <section className="mt-6 space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold">Cards <span className="text-sm font-medium text-ink-500">({copy.workingPayload.cards?.length ?? 0})</span></h2><button type="button" onClick={() => updatePayload({ cards: [...(copy.workingPayload.cards ?? []), { frontContent: "", backContent: "", hint: "" }] })} className={secondaryButton}><Plus aria-hidden="true" size={16}/>Add card</button></div>{(copy.workingPayload.cards ?? []).map((card, index) => <article key={index} className="rounded-2xl border border-ink-200 bg-white p-5 shadow-sm transition hover:border-primary-200 hover:shadow-md sm:p-6"><div className="mb-4 flex items-center justify-between"><span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-bold text-primary-800">Card {index + 1}</span><button type="button" aria-label={`Remove card ${index + 1}`} onClick={() => updatePayload({ cards: copy.workingPayload.cards?.filter((_, cardIndex) => cardIndex !== index) })} className="rounded-lg p-2 text-ink-500 transition hover:bg-red-50 hover:text-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-600"><Trash2 aria-hidden="true" size={16}/></button></div><div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold">Front<textarea rows={3} className={inputClass} value={card.frontContent} onChange={(event) => updateCard(index, { frontContent: event.target.value })}/></label><label className="text-sm font-semibold">Back<textarea rows={3} className={inputClass} value={card.backContent} onChange={(event) => updateCard(index, { backContent: event.target.value })}/></label></div><label className="mt-4 block text-sm font-semibold">Hint <span className="font-normal text-ink-500">(optional)</span><input className={inputClass} value={card.hint ?? ""} onChange={(event) => updateCard(index, { hint: event.target.value })}/></label></article>)}{!copy.workingPayload.cards?.length && <p className="rounded-2xl border border-dashed border-ink-300 bg-white p-7 text-center text-sm text-ink-600">No cards yet. Add one when you're ready.</p>}</section>}
            <footer className="sticky bottom-0 z-10 mt-7 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink-200 bg-white/95 p-4 shadow-lg shadow-ink-900/10 backdrop-blur"><p className="text-xs text-ink-500">{dirty ? "Your changes are saved locally while you edit." : "Save a copy to add it to your library."}</p><div className="flex flex-wrap gap-2"><button type="button" onClick={() => navigate("/content-library")} className={secondaryButton}>Cancel</button><button type="button" disabled={saving || !isCopyPayloadValid(kind as CopyAssetKind, copy.workingPayload)} onClick={() => void saveCopy()} className={primaryButton}><Save aria-hidden="true" size={16}/>{saving ? "Saving…" : "Save copy"}</button></div></footer>
          </>}
      {blocker.state === "blocked" && <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/50 p-4" role="presentation"><section role="dialog" aria-modal="true" aria-labelledby="unsaved-title" className="w-full max-w-lg rounded-3xl border border-ink-100 bg-white p-6 shadow-2xl sm:p-8"><p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-700">Unsaved copy</p><h2 id="unsaved-title" className="mt-2 text-2xl font-bold">Save your changes before leaving?</h2><p className="mt-3 text-sm leading-6 text-ink-600">Your working copy has changes that are not in your library yet.</p>{error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}<div className="mt-7 grid gap-2 sm:grid-cols-3"><button type="button" disabled={saving} onClick={() => void saveCopy(true)} className={primaryButton}><Save aria-hidden="true" size={15}/>{saving ? "Saving…" : "Save copy"}</button><button type="button" disabled={deletingDraft} onClick={() => void discardAndLeave()} className={secondaryButton}>{deletingDraft ? "Discarding…" : "Discard"}</button><button type="button" onClick={() => blocker.reset()} className={secondaryButton}>Continue editing</button></div></section></div>}
    </main>
  );
}
