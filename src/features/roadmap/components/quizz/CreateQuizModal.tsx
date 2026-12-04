import { useState } from "react";
import { IoCloseSharp } from "react-icons/io5";
import type { QuizFormData } from "../../../../types/dto/quiz";
import { MaterialsWorkspace } from "../../../../pages/LearningMaterialsPage";
import CreationDialog from "../../../learning/knowledge-check/CreationDialog";
import type { AiPublication } from "../../../learning/knowledge-check/knowledge-check-publication-api";
import type { KnowledgeCheckDraft } from "../../../learning/knowledge-check/knowledge-check-draft";

interface CreateQuizModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (data: QuizFormData) => Promise<void>;
  isCreating: boolean;
  contextLabel?: string;
  submitLabel?: string;
  explanation?: string;
  initialData?: Partial<QuizFormData>;
  aiSource?: { roadmapId: string; nodeId: string; nodeContent?: string };
  onPublished?: (publication: AiPublication) => void;
  onAiGenerated?: (data: QuizFormData, result: KnowledgeCheckDraft, lessonTitle?: string) => void;
}

interface CreateQuizFormState {
  title: string;
  description: string;
  durationMinutes: string;
  passingScore: string;
  startDate: string;
  endDate: string;
}

const INITIAL_FORM_STATE: CreateQuizFormState = {
  title: "",
  description: "",
  durationMinutes: "20",
  passingScore: "80",
  startDate: "",
  endDate: "",
};

export function CreateQuizModal(props: CreateQuizModalProps) {
  return props.isOpen ? <CreateQuizModalContent {...props} /> : null;
}

function CreateQuizModalContent({
  onClose,
  onCreate,
  isCreating,
  contextLabel = "roadmap",
  submitLabel = "Create & add questions",
  explanation,
  initialData,
  aiSource,
  onPublished,
  onAiGenerated,
}: CreateQuizModalProps) {
  const showSchedule = contextLabel === "class";
  const [form, setForm] = useState<CreateQuizFormState>(() => ({
    ...INITIAL_FORM_STATE,
    title: initialData?.title ?? "",
    description: initialData?.description ?? "",
    durationMinutes: String(initialData?.durationMinutes ?? INITIAL_FORM_STATE.durationMinutes),
    passingScore: String(initialData?.passingScore ?? INITIAL_FORM_STATE.passingScore),
    startDate: initialData?.startDate ?? "",
    endDate: initialData?.endDate ?? "",
  }));
  const [titleError, setTitleError] = useState("");
  const [scheduleError, setScheduleError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [mode, setMode] = useState<"manual" | "ai">("manual");
  const [aiActive, setAiActive] = useState(false);

  const handleChange = (key: keyof CreateQuizFormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (key === "title" && value.trim()) setTitleError("");
    if (key === "startDate" || key === "endDate") setScheduleError("");
  };

  const handleClose = () => {
    if (isCreating || (aiActive && !window.confirm("There are unsaved changes or an operation in progress. Close this dialog?"))) return;
    setForm(INITIAL_FORM_STATE);
    setTitleError("");
    setScheduleError("");
    setMode("manual"); setAiActive(false);
    onClose();
  };

  const handleSubmit = async () => {
    if (!form.title.trim()) {
      setTitleError("Title is required.");
      return;
    }
    if (showSchedule && form.startDate && form.endDate && form.startDate > form.endDate) {
      setScheduleError("End must be after start.");
      return;
    }
    const passingScore = Number(form.passingScore);
    if (!Number.isInteger(passingScore) || passingScore < 0 || passingScore > 100) {
      setSubmitError("Passing score must be a whole number from 0 to 100.");
      return;
    }
    setSubmitError("");
    try {
      await onCreate({
        title: form.title.trim(),
        description: form.description.trim() || undefined,
        durationMinutes: form.durationMinutes ? Number(form.durationMinutes) : undefined,
        passingScore,
        ...(showSchedule ? {
          startDate: form.startDate || undefined,
          endDate: form.endDate || undefined,
        } : {}),
        visible: false,
      });
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Could not create this Quiz. Try again.");
      return;
    }
    setForm(INITIAL_FORM_STATE);
    setTitleError("");
    setScheduleError("");
  };

  return (
    <CreationDialog title="Create quiz" onClose={handleClose} wide={!!aiSource} className={`${aiSource ? "flex h-[min(760px,90dvh)] flex-col" : ""} ${contextLabel === "Content Library" ? "font-sans" : ""} ${contextLabel === "class" ? "class-modal-origin-scale" : ""}`}>
        <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-5 py-4">
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] text-lg text-[var(--accent)]">✓</span>
            <div><h2 className="text-lg font-bold">{submitLabel === "Create new Quiz" ? "Create new Quiz" : "Create quiz"}</h2><p className="text-xs text-[var(--foreground-muted)]">{explanation ?? `Add an assessment to this ${contextLabel}`}</p></div>
          </div>
          <div className="flex items-center gap-2">
            {aiSource && <fieldset disabled={isCreating} className="flex rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-1">
              <legend className="sr-only">Question creation method</legend>
              {([['ai', 'AI-assisted'], ['manual', 'Manual']] as const).map(([value, label]) => <label key={value} className={`cursor-pointer rounded-lg px-3 py-2 text-sm focus-within:outline-2 focus-within:outline-[var(--primary)] ${mode === value ? "bg-[var(--surface)] font-semibold text-[var(--accent)] shadow-sm" : "text-[var(--foreground-muted)]"}`}>
                <input className="sr-only" type="radio" name="quiz-creation-mode" value={value} checked={mode === value} onChange={() => {
                  if (aiActive && !window.confirm("There are unsaved changes or an operation in progress. Switch creation method?")) return;
                  setAiActive(false); setMode(value);
                }} />{label}
              </label>)}
            </fieldset>}
            <button type="button" onClick={handleClose} className="rounded-lg p-2 text-[var(--foreground-muted)] hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--primary)]" aria-label="Close"><IoCloseSharp className="h-5 w-5" /></button>
          </div>
        </div>
        {mode === "ai" && aiSource ? <div className="px-5 pb-5"><MaterialsWorkspace embedded quizModal kind="QUIZ" initialRoadmapId={aiSource.roadmapId} initialNodeId={aiSource.nodeId} nodeContent={aiSource.nodeContent} onActivityChange={setAiActive} onDone={handleClose} onPublished={onPublished} onQuizGenerated={(result, lessonTitle) => onAiGenerated?.({
          title: form.title.trim() || `${lessonTitle || "AI-generated"} Quiz`,
          description: form.description.trim() || undefined,
          durationMinutes: form.durationMinutes ? Number(form.durationMinutes) : undefined,
          passingScore: Number(form.passingScore),
          visible: false,
        }, result)} /></div> : <>
        {/* Body */}
        <div className="flex-1 space-y-4 px-5 py-4">
          {submitError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{submitError}</p>}
          {/* Title */}
          <div>
            <label className="mb-1 block text-sm font-medium text-[var(--foreground-muted)]">
              Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => handleChange("title", e.target.value)}
              placeholder="e.g. Quiz 1 – Data Structures"
              autoFocus
              className={`w-full rounded-xl border bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] outline-none placeholder:text-[var(--foreground-subtle)] focus:border-primary-500 focus:ring-2 focus:ring-primary-100 ${
                titleError ? "border-red-400" : "border-[var(--border-strong)]"
              }`}
            />
            {titleError && <p className="mt-1 text-xs text-red-600">{titleError}</p>}
          </div>

          {/* Description */}
          <div>
            <label className="mb-1 block text-sm font-medium text-[var(--foreground-muted)]">
              Description <span className="text-[var(--foreground-subtle)] font-normal">(optional)</span>
            </label>
            <textarea
              value={form.description}
              onChange={(e) => handleChange("description", e.target.value)}
              placeholder="What should students know before taking this quiz?"
              rows={3}
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] outline-none placeholder:text-[var(--foreground-subtle)] focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
            />
          </div>

          {/* Quiz grading settings */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-[var(--foreground-muted)]">
                Duration (min)
              </label>
              <input
                type="number"
                min={1}
                value={form.durationMinutes}
                onChange={(e) => handleChange("durationMinutes", e.target.value)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
              />
            </div>
            <div>
              <label htmlFor="quiz-passing-score" className="mb-1 block text-sm font-medium text-[var(--foreground-muted)]">
                Passing score (%)
              </label>
              <input
                id="quiz-passing-score"
                type="number"
                min={0}
                max={100}
                step={1}
                value={form.passingScore}
                onChange={(e) => handleChange("passingScore", e.target.value)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
              />
            </div>
          </div>

          {/* Availability dates are only relevant to class-scoped creation. */}
          {showSchedule && <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-[var(--foreground-muted)]">Start</label>
              <input
                type="datetime-local"
                value={form.startDate}
                onChange={(e) => handleChange("startDate", e.target.value)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-[var(--foreground-muted)]">End</label>
              <input
                type="datetime-local"
                value={form.endDate}
                onChange={(e) => handleChange("endDate", e.target.value)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
              />
            </div>
          </div>}
          {showSchedule && scheduleError && <p className="text-xs text-red-600">{scheduleError}</p>}
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 flex shrink-0 items-center justify-end gap-2 border-t border-[var(--border)] bg-[var(--surface)] px-5 py-3">
          <button
            onClick={handleClose}
            disabled={isCreating}
            className="rounded-xl border border-[var(--border-strong)] px-4 py-2 text-sm font-medium text-[var(--foreground-muted)] hover:border-[var(--primary)] hover:text-[var(--foreground)] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={isCreating}
            className="rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-70"
          >
            {isCreating ? "Creating…" : submitLabel}
          </button>
        </div>
        </>}
    </CreationDialog>
  );
}
