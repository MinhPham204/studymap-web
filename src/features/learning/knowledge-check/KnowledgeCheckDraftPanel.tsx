import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AiCostHint, InsufficientCreditsNotice } from "../../ai-credit/AiCreditNotices";
import {
  checkDraft, draftGroups, KnowledgeCheckClientError, knowledgeCheckTypes, sourceKey, validDraftItems,
  type KnowledgeCheckDifficulty, type KnowledgeCheckDraft, type KnowledgeCheckDraftClient,
  type KnowledgeCheckItem, type KnowledgeCheckSource, type KnowledgeCheckType,
} from "./knowledge-check-draft";

interface Props {
  source: KnowledgeCheckSource;
  client: KnowledgeCheckDraftClient;
  /** Host must change this on authenticated-user or adapter context changes. */
  contextKey: string;
  quizModal?: boolean;
  initialDraft?: KnowledgeCheckDraft | null;
  allowedTypes?: readonly KnowledgeCheckType[];
  onActivityChange?: (active: boolean) => void;
  onDone?: () => void;
  onGenerated?: (draft: KnowledgeCheckDraft) => void;
  renderPublication?: (draft: KnowledgeCheckDraft, blocked: boolean, setBusy: (busy: boolean) => void) => ReactNode;
  renderChoiceEditor?: (item: KnowledgeCheckItem, draftId: string, onChange: (item: KnowledgeCheckItem) => void) => ReactNode;
}
const labels: Record<KnowledgeCheckType, string> = {
  MULTIPLE_CHOICE: "Multiple choice", TRUE_FALSE: "True / false", SHORT_ANSWER: "Short answer", FLASHCARD: "Flashcard",
};
const fieldClass = "w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 text-[var(--foreground)] focus-visible:outline-2 focus-visible:outline-[var(--primary)]";
const buttonClass = "rounded-lg border border-[var(--border)] px-3 py-2 focus-visible:outline-2 focus-visible:outline-[var(--primary)] disabled:opacity-50";

const OUT_OF_CREDIT = "You do not have enough credits for this AI task.";

/** Out-of-credit gets the buy-credits link; every other failure keeps the plain line. */
function PanelError({ message }: { message: string }) {
  const ref = useRef<HTMLDivElement>(null);
  // The message sits at the end of a scrolling form: bring it into view or pressing the button seems to do nothing.
  useEffect(() => { ref.current?.scrollIntoView?.({ block: "center" }); }, [message]);
  return <div ref={ref}>{message === OUT_OF_CREDIT
    ? <InsufficientCreditsNotice message={message} />
    : <p role="alert" className="text-sm text-danger-600">{message}</p>}</div>;
}

function errorMessage(error: unknown) {
  const code = error instanceof KnowledgeCheckClientError ? error.code : "UNKNOWN";
  const messages = {
    SOURCE_EMPTY: "This lesson has no content to generate questions from.",
    SOURCE_UNAVAILABLE: "This lesson source is unavailable.",
    SOURCE_CHANGED: "The lesson source changed. Reload the source before trying again.",
    FORBIDDEN: "You no longer have access to manage this content.",
    INVALID_CONTENT: "Check the questions, answers, options and explanations before saving.",
    INVALID_AI_RESPONSE: "AI returned invalid content. Please try again.",
    AI_TIMEOUT: "AI timed out. Please try again.",
    AI_UNAVAILABLE: "AI generation is unavailable. Please try again.",
    INSUFFICIENT_CREDITS: OUT_OF_CREDIT,
    STORE_FAILED: "Unable to save or load the draft. Your unsaved edits have been kept.",
    CONFLICT: "This draft changed in another session. Reload before continuing.",
    DRAFT_REPLACED: "This draft was replaced. Open the current draft to continue.",
    UNKNOWN: "The operation failed. Please try again.",
  };
  return messages[code];
}

/** Mounted by the node entry after the server source lookup verifies roadmap ownership. */
export default function KnowledgeCheckDraftPanel(props: Props) {
  return <DraftWorkspace key={`${props.contextKey}:${sourceKey(props.source)}`} {...props} />;
}

function DraftWorkspace({ source, client, initialDraft, quizModal = false, renderChoiceEditor, allowedTypes = knowledgeCheckTypes, onActivityChange, onDone, onGenerated, renderPublication }: Props) {
  const generationNoun = allowedTypes.length === 1 && allowedTypes[0] === "FLASHCARD" ? "flashcards" : "questions";
  const [step, setStep] = useState<"configure" | "review" | "publish">(initialDraft ? "review" : "configure");
  const [selectedId, setSelectedId] = useState<string | null>(initialDraft?.items[0]?.id ?? null);
  const [types, setTypes] = useState<KnowledgeCheckType[]>([...allowedTypes]);
  const [counts, setCounts] = useState<Record<KnowledgeCheckType, string>>(() => Object.fromEntries(
    knowledgeCheckTypes.map((type) => [type, String(initialDraft?.items.filter((item) => item.type === type).length || 1)])
  ) as Record<KnowledgeCheckType, string>);
  const total = types.reduce((sum, type) => sum + Number(counts[type]), 0);
  const validCounts = types.length > 0 && types.every((type) => /^\d+$/.test(counts[type])
    && Number.isSafeInteger(Number(counts[type])) && Number(counts[type]) >= 1 && Number(counts[type]) <= 10)
    && total <= 10;
  const [difficulty, setDifficulty] = useState<KnowledgeCheckDifficulty>("MEDIUM");
  const [draft, setDraft] = useState<KnowledgeCheckDraft | null>(initialDraft ?? null);
  const [items, setItems] = useState<KnowledgeCheckItem[]>(() => structuredClone(initialDraft?.items ?? []));
  const [dirty, setDirty] = useState(false);
  const [operation, setBusy] = useState("");
  const [publicationBusy, setPublicationBusy] = useState(false);
  const busy = operation || (publicationBusy ? "Publication in progress…" : "");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);
  const alive = useRef(true);
  const lock = useRef(false);
  useEffect(() => { onActivityChange?.(dirty || !!busy); }, [dirty, busy, onActivityChange]);
  useEffect(() => {
    if (!dirty && !busy) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, busy]);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  async function run(message: string, work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(message); setError(""); setStatus("");
    try { await work(); }
    catch (failure) { if (alive.current) setError(errorMessage(failure)); }
    finally {
      lock.current = false;
      if (alive.current) setBusy("");
    }
  }

  function accept(next: KnowledgeCheckDraft, message: string) {
    if (!alive.current) return;
    setDraft(next); setItems(structuredClone(next.items)); setDirty(false); setConfirmRegenerate(false); setStatus(message);
  }
  function edit(id: string, update: Partial<KnowledgeCheckItem>) {
    setItems((current) => current.map((item) => item.id === id ? { ...item, ...update } : item));
    setDirty(true); setStatus(""); setError("");
  }
  function generate(confirmed = false) {
    if (!validCounts) return;
    if (dirty && !confirmed) { setConfirmRegenerate(true); return; }
    setConfirmRegenerate(false);
    void run("Generating questions…", async () => {
      const requestedCounts = Object.fromEntries(types.map((type) => [type, Number(counts[type])])) as Partial<Record<KnowledgeCheckType, number>>;
      const request = { source, types, counts: requestedCounts, difficulty };
      const next = checkDraft(await (draft ? client.regenerate(draft.id, request) : client.generate(request)), source);
      if (next.items.length !== total || types.some((type) => next.items.filter((item) => item.type === type).length !== requestedCounts[type])
        || next.items.some((item) => !types.includes(item.type)) || next.id === draft?.id) throw new KnowledgeCheckClientError("INVALID_AI_RESPONSE");
      if (onGenerated) { onGenerated(next); return; }
      accept(next, draft ? "New draft saved. The previous draft has been replaced." : "Draft saved automatically. Review the content below.");
      if (quizModal && alive.current) { setSelectedId(next.items[0]?.id ?? null); setStep("review"); }
    });
  }
  function save() {
    if (!draft) return;
    void run("Saving…", async () => {
      if (!validDraftItems(items)) throw new KnowledgeCheckClientError("INVALID_CONTENT");
      accept(checkDraft(await client.save(draft.id, structuredClone(items), source), source, draft.id), "Changes saved.");
    });
  }

  if (onGenerated && !initialDraft) {
    return <section aria-label={`AI ${generationNoun} generation`} className="space-y-5 text-[var(--foreground)]">
      <div className="flex flex-wrap items-end justify-between gap-2"><div><h3 className="font-semibold">{generationNoun === "flashcards" ? "Flashcard count & difficulty" : "Question types & quantity"}</h3><p className="text-sm text-[var(--foreground-muted)]">{generationNoun === "flashcards" ? "Choose how many study cards to generate." : "Choose formats and how many questions to generate."}</p></div>
        <span className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1 text-sm font-medium" aria-live="polite">Total: {Number.isFinite(total) ? total : 0} / 10 {generationNoun}</span>
      </div>
      <fieldset disabled={!!busy || confirmRegenerate} className="grid gap-3 sm:grid-cols-3"><legend className="sr-only">Question types and quantities</legend>
        {allowedTypes.map((type) => <div key={type} className="space-y-4 rounded-xl border border-[var(--border)] p-4">
          <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={types.includes(type)} onChange={() => setTypes(current => current.includes(type) ? current.filter(value => value !== type) : [...current, type])} />{labels[type]}</label>
          <label className="flex items-center justify-between gap-2 text-sm text-[var(--foreground-muted)]">Count<input aria-label={`${labels[type]} count`} className={`${fieldClass} max-w-20 text-center`} type="number" min="1" max="10" step="1" disabled={!types.includes(type)} value={counts[type]} onChange={event => setCounts(previous => ({ ...previous, [type]: event.target.value }))} /></label>
        </div>)}
      </fieldset>
      {!validCounts && <p role="alert" className="text-sm text-danger-600">Choose at least one type and 1–10 {generationNoun} in total.</p>}
      <fieldset disabled={!!busy || confirmRegenerate}><legend className="font-semibold">Difficulty</legend><div className="mt-3 grid gap-3 sm:grid-cols-3">{([['EASY', 'Easy'], ['MEDIUM', 'Medium'], ['HARD', 'Hard']] as const).map(([value, label]) => <label key={value} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 ${difficulty === value ? "border-[var(--primary)] bg-[var(--surface-muted)]" : "border-[var(--border)]"}`}><input type="radio" name="quiz-ai-difficulty" value={value} checked={difficulty === value} onChange={() => setDifficulty(value)} />{label}</label>)}</div></fieldset>
      <p className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 text-sm text-[var(--foreground-muted)]">Generated {generationNoun} stay in this editor until you save the {generationNoun === "flashcards" ? "Flashcard set" : "Quiz"}.</p>
      <p role="status" aria-live="polite" className="text-sm text-[var(--foreground-muted)]">{busy || status}</p>
      {error && <p role="alert" className="text-sm text-danger-600">{error}</p>}
      <div className="flex justify-between"><button type="button" className={buttonClass} disabled={!!busy} onClick={onDone}>Cancel</button><button type="button" className={`${buttonClass} bg-[var(--accent)] font-semibold text-[var(--accent-fg)]`} disabled={!validCounts || !!busy} onClick={() => generate()}>{`Generate ${total} ${generationNoun}`}</button></div>
    </section>;
  }

  if (quizModal) {
    const current = items.find((item) => item.id === selectedId) ?? items[0];
    const selectedIndex = current ? items.findIndex((item) => item.id === current.id) : -1;
    const stepNames = ["configure", "review", "publish"] as const;
    const stepLabels = ["Configure", "Review questions", "Publish"];
    const goBack = () => { setError(""); setConfirmRegenerate(false); setStep("review"); };
    return <section aria-label="AI draft editor" className="space-y-5 text-[var(--foreground)]">
      <nav aria-label="Creation steps" className="flex flex-wrap gap-x-6 gap-y-2 border-b border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3">
        {stepNames.map((name, index) => <span key={name} aria-current={step === name ? "step" : undefined} className={`flex items-center gap-2 text-sm ${step === name ? "font-semibold text-[var(--accent)]" : "text-[var(--foreground-muted)]"}`}>
          <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${step === name ? "bg-[var(--accent)] text-[var(--accent-fg)]" : "bg-[var(--border)]"}`}>{index + 1}</span>{stepLabels[index]}
        </span>)}
      </nav>
      {step === "configure" && <>
        <div className="flex flex-wrap items-end justify-between gap-2"><div><h3 className="font-semibold">1. Question types & quantity</h3><p className="text-sm text-[var(--foreground-muted)]">Choose question formats and how many of each to generate.</p></div>
          <span className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1 text-sm font-medium" aria-live="polite">Total: {Number.isFinite(total) ? total : 0} / 10 questions</span>
        </div>
        <fieldset disabled={!!busy || confirmRegenerate} className="grid gap-3 sm:grid-cols-3"><legend className="sr-only">Question types and quantities</legend>
          {allowedTypes.map((type) => <div key={type} className="space-y-4 rounded-xl border border-[var(--border)] p-4">
            <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={types.includes(type)} onChange={() => setTypes(currentTypes => currentTypes.includes(type) ? currentTypes.filter(value => value !== type) : [...currentTypes, type])} />{labels[type]}</label>
            <label className="flex items-center justify-between gap-2 text-sm text-[var(--foreground-muted)]">Count
              <input aria-label={`${labels[type]} count`} className={`${fieldClass} max-w-20 text-center`} type="number" min="1" max="10" step="1" disabled={!types.includes(type)} value={counts[type]} onChange={event => setCounts(previous => ({ ...previous, [type]: event.target.value }))} />
            </label>
          </div>)}
        </fieldset>
        {!validCounts && <p role="alert" className="text-sm text-danger-600">Choose at least one type and 1–10 questions in total.</p>}
        <fieldset disabled={!!busy || confirmRegenerate}><legend className="font-semibold">2. Difficulty</legend><p className="mb-3 text-sm text-[var(--foreground-muted)]">Choose the difficulty of the generated questions.</p>
          <div className="grid gap-3 sm:grid-cols-3">{([['EASY', 'Easy', 'Recall key concepts'], ['MEDIUM', 'Medium', 'Apply what you learned'], ['HARD', 'Hard', 'Explore complex cases']] as const).map(([value, label, description]) => <label key={value} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${difficulty === value ? "border-[var(--primary)] bg-[var(--surface-muted)]" : "border-[var(--border)]"}`}>
            <input type="radio" name="quiz-ai-difficulty" value={value} checked={difficulty === value} onChange={() => setDifficulty(value)} /><span><span className="block font-semibold">{label}</span><span className="text-xs text-[var(--foreground-muted)]">{description}</span></span>
          </label>)}</div>
        </fieldset>
        <p className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 text-sm text-[var(--foreground-muted)]">Generated questions are saved as a private draft for your review. Learners can see them after you approve and publish.</p>
        {confirmRegenerate && <div role="group" aria-label="Confirm regeneration" className="space-y-2 rounded-xl border border-[var(--border)] p-4"><p>Regenerating will discard unsaved edits only after the new draft is saved. The previous saved draft is retained in history.</p><div className="flex flex-wrap gap-2"><button type="button" className={buttonClass} onClick={() => generate(true)}>Discard edits and regenerate</button><button type="button" className={buttonClass} onClick={() => setConfirmRegenerate(false)}>Keep editing</button></div></div>}
      </>}
      <p role="status" aria-live="polite" className="text-sm text-[var(--foreground-muted)]">{busy || (dirty ? "Unsaved changes." : status)}</p>
      {error && <PanelError message={error} />}
      {step === "review" && draft && <>
        <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-lg font-semibold">Review questions</h3><p className="text-sm text-[var(--foreground-muted)]">Private draft · {items.length} questions</p></div>
          <button type="button" className={buttonClass} disabled={!!busy} onClick={() => { setError(""); setStep("configure"); }}>Regeneration settings</button>
        </div>
        {!items.length ? <p>This draft has no questions.</p> : <div className="grid gap-4 md:grid-cols-[200px_minmax(0,1fr)]">
          <nav aria-label="Questions" className="flex gap-2 overflow-x-auto md:flex-col">{items.map((item, index) => <button key={item.id} type="button" aria-current={item.id === current?.id ? "true" : undefined} className={`min-w-max rounded-lg border px-3 py-2 text-left text-sm md:min-w-0 ${item.id === current?.id ? "border-[var(--primary)] bg-[var(--surface-muted)]" : "border-[var(--border)]"}`} onClick={() => setSelectedId(item.id)}>{index + 1}. {labels[item.type]}</button>)}</nav>
          {current && <fieldset disabled={!!busy} className="min-w-0 space-y-3 rounded-xl border border-[var(--border)] p-4"><legend className="sr-only">Edit selected question</legend><h4 className="font-semibold">{selectedIndex + 1}. {labels[current.type]}</h4>
            {renderChoiceEditor && current.options.length ? renderChoiceEditor(current, draft.id, next => edit(current.id, next)) : <>
              <label className="block">Question<textarea className={fieldClass} value={current.prompt} onChange={event => edit(current.id, { prompt: event.target.value })} /></label>
              {current.options.map((option, optionIndex) => <div key={option.id} className="flex gap-2"><label className="flex items-center gap-2"><input type="radio" name={`${draft.id}-${current.id}-correct`} checked={option.correct} onChange={() => edit(current.id, { answer: option.id, options: current.options.map(value => ({ ...value, correct: value.id === option.id })) })} />Correct {optionIndex + 1}</label><label className="flex-1">Option {optionIndex + 1}<input className={fieldClass} value={option.text} onChange={event => edit(current.id, { options: current.options.map(value => value.id === option.id ? { ...value, text: event.target.value } : value) })} /></label></div>)}
              {!current.options.length && <label className="block">Suggested answer<textarea className={fieldClass} value={current.answer} onChange={event => edit(current.id, { answer: event.target.value })} /></label>}
              <label className="block">Explanation<textarea className={fieldClass} value={current.explanation} onChange={event => edit(current.id, { explanation: event.target.value })} /></label>
            </>}
            <button type="button" className={buttonClass} onClick={() => { setItems(previous => previous.filter(item => item.id !== current.id)); setDirty(true); setStatus(""); setError(""); }}>Remove question</button>
          </fieldset>}
        </div>}
      </>}
      {step === "publish" && draft && <><h3 className="text-lg font-semibold">Publish quiz</h3><p className="text-sm text-[var(--foreground-muted)]">{draft.items.length} questions · {source.kind === "DRAFT" ? "Current lesson" : "Published lesson"}</p>{renderPublication?.(draft, dirty || !!busy, setPublicationBusy)}</>}
      <div className="sticky bottom-0 z-10 -mx-5 flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border)] bg-[var(--surface)] px-5 py-4">
        {step === "configure" && <><span className="mr-auto text-sm text-[var(--foreground-muted)]">Private draft for your review</span><AiCostHint operation="knowledge-check" items={total} /><button type="button" className={buttonClass} disabled={!!busy} onClick={draft ? goBack : onDone}>{draft ? "Back to review" : "Cancel"}</button><button type="button" className={`${buttonClass} bg-[var(--accent)] font-semibold text-[var(--accent-fg)]`} disabled={!validCounts || !!busy || confirmRegenerate} onClick={() => generate()}>{draft ? `Regenerate ${total} questions` : `Generate ${total} questions`}</button></>}
        {step === "review" && <><button type="button" className={buttonClass} disabled={!!busy || !dirty} onClick={save}>Save changes</button><button type="button" className={`${buttonClass} bg-[var(--accent)] font-semibold text-[var(--accent-fg)]`} disabled={!!busy || dirty || !items.length || !validDraftItems(items)} onClick={() => setStep("publish")}>Continue to publish</button></>}
        {step === "publish" && <button type="button" className={buttonClass} disabled={!!busy} onClick={goBack}>Back to review</button>}
      </div>
    </section>;
  }

  return <section aria-label="AI draft editor" className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-[var(--foreground)]">
    <h2 className="text-lg font-semibold">{draft ? "2. Review draft" : "1. Generation settings"}</h2>
    <p className="text-sm text-[var(--foreground-muted)]">Lesson source: {source.kind === "DRAFT" ? "Current lesson draft" : "Published lesson version"}. {draft ? "Generated content is saved automatically. Save any edits before finishing." : "Choose the content types and difficulty, then generate a private draft."}</p>
    <details open={!draft}><summary className="cursor-pointer text-sm font-medium">{draft ? "Regeneration settings" : "Configure generation"}</summary>
    <fieldset disabled={!!busy || confirmRegenerate} className="space-y-3">
      <legend className="font-medium">Question types</legend>
      <div className="flex flex-wrap gap-3">{allowedTypes.map((type) => <label key={type} className="flex items-center gap-2">
        <input type="checkbox" checked={types.includes(type)} onChange={() => setTypes((current) => current.includes(type) ? current.filter((value) => value !== type) : [...current, type])} />
        {labels[type]}
      </label>)}</div>
      <div className="grid gap-3 sm:grid-cols-2">{types.map((type) => <label key={type} className="block text-sm">{labels[type]} count
        <input className={fieldClass} type="number" min="1" max="10" step="1" value={counts[type]}
          onChange={(event) => setCounts((current) => ({ ...current, [type]: event.target.value }))} />
      </label>)}</div>
      <p className="text-sm" aria-live="polite">{validCounts ? `Total: ${total} / 10` : "Choose at least one type and 1–10 items in total."}</p>
      <label className="block">Difficulty<select className={fieldClass} value={difficulty} onChange={(event) => setDifficulty(event.target.value as KnowledgeCheckDifficulty)}>
        <option value="EASY">Easy</option><option value="MEDIUM">Medium</option><option value="HARD">Hard</option>
      </select></label>
      {!draft && <AiCostHint operation="knowledge-check" items={total} className="block" />}
      {!draft && <button type="button" className={`${buttonClass} w-full bg-[var(--primary)] font-semibold text-[var(--primary-fg)]`} disabled={!validCounts} onClick={() => generate()}>{allowedTypes.length === 1 && allowedTypes[0] === "FLASHCARD" ? "Generate flashcards" : "Generate questions"}</button>}
    </fieldset>
    </details>
    {draft && <button type="button" className={buttonClass} disabled={!!busy || confirmRegenerate || !validCounts} onClick={() => generate()}>Regenerate</button>}
    {confirmRegenerate && <div role="group" aria-label="Confirm regeneration" className="space-y-2 rounded-lg border border-[var(--border)] p-3">
      <p>Regenerating will discard unsaved edits only after the new draft is saved. The previous saved draft is retained in history.</p>
      <button type="button" className={buttonClass} onClick={() => generate(true)}>Discard edits and regenerate</button>
      <button type="button" className={buttonClass} onClick={() => setConfirmRegenerate(false)}>Keep editing</button>
    </div>}
    <p role="status" aria-live="polite" className="text-sm">{busy || (dirty ? "Unsaved changes." : status)}</p>
    {error && <PanelError message={error} />}
    {draft && <>
      <p className="text-sm text-[var(--foreground-muted)]">{renderPublication ? "Editable AI draft · Publish creates a separate learner copy" : "Private draft · Not published"}</p>
      {renderPublication?.(draft, dirty || !!busy, setPublicationBusy)}
      {!items.length && <p>This draft has no items.</p>}
      <fieldset disabled={!!busy || confirmRegenerate} className="space-y-4"><legend className="sr-only">Review draft content</legend>
        {draftGroups(items).map((group) => <section key={group.kind} aria-label={group.label} className="space-y-3">
          <h3 className="font-semibold">{group.label} · {group.items.length}</h3>
          {group.items.map((item) => {
            const index = items.findIndex((value) => value.id === item.id);
            return <article key={item.id} className="space-y-3 rounded-lg border border-[var(--border)] p-3">
          <h4 className="font-semibold">{index + 1}. {labels[item.type]}</h4>
          {renderChoiceEditor && item.options.length ? renderChoiceEditor(item, draft.id, (next) => edit(item.id, next)) : <>
          <label className="block">{item.type === "FLASHCARD" ? "Front" : "Question"}<textarea className={fieldClass} value={item.prompt} onChange={(event) => edit(item.id, { prompt: event.target.value })} /></label>
          {item.options.map((option, optionIndex) => <div key={option.id} className="flex items-start gap-2">
            <label className="flex items-center gap-2"><input type="radio" name={`${draft.id}-${item.id}-correct`} checked={option.correct} onChange={() => edit(item.id, {
              answer: option.id, options: item.options.map((value) => ({ ...value, correct: value.id === option.id })),
            })} />Correct {optionIndex + 1}</label>
            <label className="flex-1">Option {optionIndex + 1}<input className={fieldClass} value={option.text} onChange={(event) => edit(item.id, {
              options: item.options.map((value) => value.id === option.id ? { ...value, text: event.target.value } : value),
            })} /></label>
          </div>)}
          {!item.options.length && <label className="block">{item.type === "FLASHCARD" ? "Back" : "Suggested answer"}<textarea className={fieldClass} value={item.answer} onChange={(event) => edit(item.id, { answer: event.target.value })} /></label>}
          <label className="block">Explanation<textarea className={fieldClass} value={item.explanation} onChange={(event) => edit(item.id, { explanation: event.target.value })} /></label>
          </>}
          <button type="button" className={buttonClass} onClick={() => {
            setItems((current) => current.filter((value) => value.id !== item.id)); setDirty(true); setStatus(""); setError("");
          }}>Remove {labels[item.type]} {index + 1}</button>
        </article>;
          })}
        </section>)}
      </fieldset>
      <div className="sticky bottom-0 z-10 flex flex-wrap gap-2 border-t border-[var(--border)] bg-[var(--surface)] py-4">
        <button type="button" className={`${buttonClass} bg-[var(--primary)] font-semibold text-[var(--primary-fg)]`} disabled={!!busy || confirmRegenerate || !dirty} onClick={save}>Save changes</button>
        {onDone && <button type="button" className={buttonClass} disabled={!!busy || confirmRegenerate || dirty} onClick={onDone}>Done</button>}
        <button type="button" className={buttonClass} disabled={!!busy || confirmRegenerate || dirty} onClick={() => void run("Loading…", async () => accept(checkDraft(await client.load(draft.id, source), source, draft.id), "Draft reloaded."))}>Reload</button>
        <button type="button" className={buttonClass} disabled={!!busy || confirmRegenerate} onClick={() => void run("Deleting…", async () => {
          await client.delete(draft.id, source);
          if (alive.current) { setDraft(null); setItems([]); setDirty(false); setStatus("Draft deleted."); }
        })}>Delete draft</button>
      </div>
      {dirty && <p className="text-sm text-[var(--foreground-muted)]">Save your changes before reloading. Regeneration asks before discarding edits.</p>}
    </>}
  </section>;
}
