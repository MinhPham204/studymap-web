import { useState } from "react";
import { IoCloseSharp } from "react-icons/io5";
import type { QuizFormData } from "../../../../types/dto/quiz";

interface CreateQuizModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (data: QuizFormData) => Promise<void>;
  isCreating: boolean;
  contextLabel?: string;
}

interface CreateQuizFormState {
  title: string;
  description: string;
  durationMinutes: string;
  maxAttempts: string;
  startDate: string;
  endDate: string;
}

const INITIAL_FORM_STATE: CreateQuizFormState = {
  title: "",
  description: "",
  durationMinutes: "20",
  maxAttempts: "1",
  startDate: "",
  endDate: "",
};

export function CreateQuizModal({
  isOpen,
  onClose,
  onCreate,
  isCreating,
  contextLabel = "roadmap",
}: CreateQuizModalProps) {
  const [form, setForm] = useState<CreateQuizFormState>(INITIAL_FORM_STATE);
  const [titleError, setTitleError] = useState("");
  const [scheduleError, setScheduleError] = useState("");

  if (!isOpen) return null;

  const handleChange = (key: keyof CreateQuizFormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (key === "title" && value.trim()) setTitleError("");
    if (key === "startDate" || key === "endDate") setScheduleError("");
  };

  const handleClose = () => {
    setForm(INITIAL_FORM_STATE);
    setTitleError("");
    setScheduleError("");
    onClose();
  };

  const handleSubmit = async () => {
    if (!form.title.trim()) {
      setTitleError("Title is required.");
      return;
    }
    if (form.startDate && form.endDate && form.startDate > form.endDate) {
      setScheduleError("End must be after start.");
      return;
    }
    await onCreate({
      title: form.title.trim(),
      description: form.description.trim() || undefined,
      durationMinutes: form.durationMinutes ? Number(form.durationMinutes) : undefined,
      maxAttempts: form.maxAttempts ? Number(form.maxAttempts) : undefined,
      startDate: form.startDate || undefined,
      endDate: form.endDate || undefined,
      visible: false,
    });
    setForm(INITIAL_FORM_STATE);
    setTitleError("");
    setScheduleError("");
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-ink-200 px-5 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-ink-400">
              {contextLabel}
            </p>
            <h2 className="text-base font-semibold text-ink-900">Create quiz</h2>
          </div>
          <button
            onClick={handleClose}
            className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700"
            aria-label="Close"
          >
            <IoCloseSharp className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 px-5 py-4">
          {/* Title */}
          <div>
            <label className="mb-1 block text-sm font-medium text-ink-700">
              Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => handleChange("title", e.target.value)}
              placeholder="e.g. Quiz 1 – Data Structures"
              autoFocus
              className={`w-full rounded-xl border px-3 py-2 text-sm text-ink-900 outline-none placeholder:text-ink-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-100 ${
                titleError ? "border-red-400" : "border-ink-300"
              }`}
            />
            {titleError && <p className="mt-1 text-xs text-red-600">{titleError}</p>}
          </div>

          {/* Description */}
          <div>
            <label className="mb-1 block text-sm font-medium text-ink-700">
              Description <span className="text-ink-400 font-normal">(optional)</span>
            </label>
            <textarea
              value={form.description}
              onChange={(e) => handleChange("description", e.target.value)}
              placeholder="What should students know before taking this quiz?"
              rows={3}
              className="w-full rounded-xl border border-ink-300 px-3 py-2 text-sm text-ink-900 outline-none placeholder:text-ink-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
            />
          </div>

          {/* Duration + Max attempts */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-ink-700">
                Duration (min)
              </label>
              <input
                type="number"
                min={1}
                value={form.durationMinutes}
                onChange={(e) => handleChange("durationMinutes", e.target.value)}
                className="w-full rounded-xl border border-ink-300 px-3 py-2 text-sm text-ink-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-ink-700">
                Max attempts
              </label>
              <input
                type="number"
                min={1}
                value={form.maxAttempts}
                onChange={(e) => handleChange("maxAttempts", e.target.value)}
                className="w-full rounded-xl border border-ink-300 px-3 py-2 text-sm text-ink-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
              />
            </div>
          </div>

          {/* Schedule */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-ink-700">Start</label>
              <input
                type="datetime-local"
                value={form.startDate}
                onChange={(e) => handleChange("startDate", e.target.value)}
                className="w-full rounded-xl border border-ink-300 px-3 py-2 text-sm text-ink-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-ink-700">End</label>
              <input
                type="datetime-local"
                value={form.endDate}
                onChange={(e) => handleChange("endDate", e.target.value)}
                className="w-full rounded-xl border border-ink-300 px-3 py-2 text-sm text-ink-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
              />
            </div>
          </div>
          {scheduleError && <p className="text-xs text-red-600">{scheduleError}</p>}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-ink-200 px-5 py-3">
          <button
            onClick={handleClose}
            disabled={isCreating}
            className="rounded-xl border border-ink-300 px-4 py-2 text-sm font-medium text-ink-700 hover:border-ink-500 hover:text-ink-900 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={isCreating}
            className="rounded-xl bg-ink-900 px-4 py-2 text-sm font-medium text-white hover:bg-ink-800 disabled:opacity-70"
          >
            {isCreating ? "Creating…" : "Create & add questions"}
          </button>
        </div>
      </div>
    </div>
  );
}
