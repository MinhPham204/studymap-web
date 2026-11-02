import { useState } from "react";
import { FaCopy, FaPlus, FaTrash } from "react-icons/fa";
import type { Question, QuestionUI } from "../../../types/dto/quiz";

interface QuestionSidebarProps {
  questions: Question[];
  questionUIList?: QuestionUI[];
  selectedQuestionId: string | null;
  onSelectQuestion: (questionId: string) => void;
  onAddQuestion: () => void;
  onDeleteQuestion: (questionId: string) => Promise<void>;
  onDuplicateQuestion: (questionId: string) => Promise<void>;
}

export default function QuestionSidebar({
  questions,
  questionUIList = [],
  selectedQuestionId,
  onSelectQuestion,
  onAddQuestion,
  onDeleteQuestion,
  onDuplicateQuestion,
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
    return "border-stone-200 bg-stone-50 text-stone-500";
  };

  return (
    <aside className="flex h-full w-[320px] flex-col border-r border-blue-100 bg-white">
      <div className="border-b border-blue-100 bg-blue-50 px-5 py-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-500">
              Questions
            </p>
            <p className="mt-1 text-sm font-medium text-slate-700">
              Ordered by assessment section.
            </p>
          </div>
          <span className="rounded-full border border-blue-200 bg-white px-3 py-1 text-xs font-semibold text-blue-600">
            {questions.length}
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto bg-slate-50/50 p-3">
        {questions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-blue-200 bg-blue-50/50 px-4 py-10 text-center">
            <p className="text-sm font-medium text-slate-700">No questions yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Add your first question to get started.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {questions.map((question, index) => {
              const status = getQuestionStatus(question.id);
              const isActive = selectedQuestionId === question.id;

              return (
                <div
                  key={question.id}
                  className={`w-full rounded-xl border p-4 text-left transition-all ${
                    isActive
                      ? "border-blue-400 bg-blue-50 shadow-sm"
                      : "border-slate-200 bg-white hover:border-blue-200 hover:bg-blue-50/40"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectQuestion(question.id)}
                    aria-current={isActive ? "true" : undefined}
                    className="w-full rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <span className={`mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-lg text-[11px] font-bold ${
                          isActive
                            ? "bg-blue-600 text-white"
                            : "bg-blue-100 text-blue-600"
                        }`}>
                          {index + 1}
                        </span>
                        <p className="line-clamp-2 text-sm font-medium text-slate-800">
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
                      <span className="rounded-full border border-blue-100 bg-blue-50 px-2 py-0.5 text-blue-600">
                        {question.questionType === "MULTIPLE_CHOICE" ? "Multiple choice" : "True / False"}
                      </span>
                      <span className="rounded-full border border-blue-100 bg-blue-50 px-2 py-0.5 text-blue-600">
                        {question.points} pts
                      </span>
                      <span className="rounded-full border border-blue-100 bg-blue-50 px-2 py-0.5 text-blue-600">
                        {question.options.length} options
                      </span>
                    </div>
                  </button>

                  <div className="mt-3 flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={(e) => handleDuplicate(e, question.id)}
                      className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-blue-50 hover:text-blue-600"
                      title="Duplicate"
                      aria-label={`Duplicate question ${index + 1}`}
                    >
                      <FaCopy size={11} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDelete(e, question.id)}
                      disabled={deletingId === question.id}
                      className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500 disabled:opacity-50"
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

      <div className="border-t border-blue-100 bg-white p-4">
        <button
          onClick={onAddQuestion}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-blue-400 bg-transparent px-4 py-3 text-sm font-semibold text-blue-600 transition-all hover:bg-blue-50"
        >
          <FaPlus />
          Add question
        </button>
      </div>
    </aside>
  );
}
