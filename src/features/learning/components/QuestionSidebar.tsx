import { useState } from "react";
import { FaArrowDown, FaArrowUp, FaCopy, FaPlus, FaTrash } from "react-icons/fa";
import type { Question, QuestionUI } from "../../../types/dto/quiz";

interface QuestionSidebarProps {
  questions: Question[];
  questionUIList?: QuestionUI[];
  selectedQuestionId: string | null;
  onSelectQuestion: (questionId: string) => void;
  onAddQuestion: () => void;
  onDeleteQuestion: (questionId: string) => Promise<void>;
  onDuplicateQuestion: (questionId: string) => Promise<void>;
  onReorderQuestion: (questionId: string, direction: -1 | 1) => void;
}

export default function QuestionSidebar({
  questions,
  questionUIList = [],
  selectedQuestionId,
  onSelectQuestion,
  onAddQuestion,
  onDeleteQuestion,
  onDuplicateQuestion,
  onReorderQuestion,
}: QuestionSidebarProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const getQuestionStatus = (
    questionId: string,
  ): "new" | "modified" | "unchanged" => {
    const uiItem = questionUIList.find((item) => item.id === questionId);
    return uiItem?.statusUi || "unchanged";
  };

  const handleDelete = async (e: React.MouseEvent, questionId: string) => {
    e.stopPropagation();
    if (!confirm("Ban co chac muon xoa cau hoi nay?")) {
      return;
    }
    setDeletingId(questionId);
    try {
      await onDeleteQuestion(questionId);
    } finally {
      setDeletingId(null);
    }
  };

  const handleDuplicate = async (e: React.MouseEvent, questionId: string) => {
    e.stopPropagation();
    await onDuplicateQuestion(questionId);
  };

  const getStatusChip = (status: "new" | "modified" | "unchanged") => {
    if (status === "new") {
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    }
    if (status === "modified") {
      return "border-amber-200 bg-amber-50 text-amber-700";
    }
    return "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--foreground-muted)]";
  };

  return (
    <aside className="flex max-h-[42vh] w-full shrink-0 flex-col border-b border-[var(--border)] bg-[var(--surface)] sm:max-h-none sm:h-full sm:w-80 sm:border-b-0 sm:border-r">
      <div className="border-b border-[var(--border)] bg-[var(--surface-muted)] px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
              Questions
            </p>
            <p className="mt-1 text-sm font-medium text-[var(--foreground-muted)]">
              Ordered by assessment section.
            </p>
          </div>
          <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-semibold text-[var(--foreground)] shadow-sm">
            {questions.length}
          </span>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto bg-[var(--background)] p-3">
        {questions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] px-4 py-7 text-center">
            <p className="text-sm font-medium text-[var(--foreground)]">No questions yet</p>
            <p className="mt-1 text-xs text-[var(--foreground-muted)]">
              Add your first question to get started.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {questions.map((question, index) => {
              const status = getQuestionStatus(question.id);
              const isActive = selectedQuestionId === question.id;
              const options = Array.isArray(question.options) ? question.options : [];

              return (
                <div
                  key={question.id}
                  className={`w-full rounded-xl border p-4 text-left transition-all ${
                    isActive
                      ? "border-[var(--primary)] bg-[var(--surface)] shadow-md"
                      : "border-[var(--border)] bg-[var(--surface)] shadow-sm hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:shadow-md"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectQuestion(question.id)}
                    aria-current={isActive ? "true" : undefined}
                    className="w-full rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <span className={`mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-lg text-[11px] font-bold ${
                          isActive
                            ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                            : "bg-[var(--surface-muted)] text-[var(--accent)]"
                        }`}>
                          {index + 1}
                        </span>
                        <p className="line-clamp-2 text-sm font-medium text-[var(--foreground)]">
                          {question.questionText || "Untitled question"}
                        </p>
                      </div>
                      <span
                        className={`flex-shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getStatusChip(status)}`}
                      >
                        {status === "new" ? "New" : status === "modified" ? "Edited" : "Saved"}
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5 text-xs">
                        <span className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 text-[var(--foreground-muted)]">
                        {question.questionType === "MULTIPLE_CHOICE" ? "Multiple choice" : question.questionType === "TRUE_FALSE" ? "True / False" : "Short answer"}
                      </span>
                      <span className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 text-[var(--foreground-muted)]">
                        {question.points} pts
                      </span>
                      <span className="rounded-full border border-blue-100 bg-blue-50 px-2 py-0.5 text-blue-600">
                        {question.questionType === "SHORT_ANSWER" ? "Free response" : `${options.length} options`}
                      </span>
                    </div>
                  </button>

                  <div className="mt-3 flex items-center justify-end gap-1">
                    <button type="button" onClick={() => onReorderQuestion(question.id, -1)} disabled={index === 0} className="rounded-lg p-1.5 text-[var(--foreground-muted)] transition hover:bg-[var(--surface-muted)] hover:text-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-35" title="Move up" aria-label={`Move question ${index + 1} up`}><FaArrowUp size={11} /></button>
                    <button type="button" onClick={() => onReorderQuestion(question.id, 1)} disabled={index === questions.length - 1} className="rounded-lg p-1.5 text-[var(--foreground-muted)] transition hover:bg-[var(--surface-muted)] hover:text-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-35" title="Move down" aria-label={`Move question ${index + 1} down`}><FaArrowDown size={11} /></button>
                    <button
                      type="button"
                      onClick={(e) => handleDuplicate(e, question.id)}
                      className="rounded-lg p-1.5 text-[var(--foreground-muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                      title="Duplicate"
                      aria-label={`Duplicate question ${index + 1}`}
                    >
                      <FaCopy size={11} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDelete(e, question.id)}
                      disabled={deletingId === question.id}
                      className="rounded-lg p-1.5 text-[var(--foreground-muted)] transition-colors hover:bg-danger-500/10 hover:text-danger-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:opacity-50"
                      title="Delete"
                      aria-label={`Delete question ${index + 1}`}
                    >
                      {deletingId === question.id ? (
                        <div className="h-3 w-3 animate-spin rounded-full border-2 border-red-500 border-t-transparent" />
                      ) : (
                        <FaTrash size={11} />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="border-t border-[var(--border)] bg-[var(--surface)] p-3">
        <button
          onClick={onAddQuestion}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] px-4 py-3 text-sm font-semibold text-[var(--accent)] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--primary)] hover:bg-[var(--surface-muted)] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        >
          <FaPlus />
          Add question
        </button>
      </div>
    </aside>
  );
}
