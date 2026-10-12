import React from "react";
import {
  FaCheckCircle,
  FaCloudUploadAlt,
  FaExclamationCircle,
} from "react-icons/fa";
import type { Quiz, SaveStatus } from "../../../types/dto/quiz";

interface QuizAttemptHeaderProps {
  quiz: Quiz;
  currentQuestionIndex: number;
  totalQuestions: number;
  isSubmitting: boolean;
  saveStatus: SaveStatus;
  lastSavedAt: string | null;
  onReportIssue: () => void;
  onSubmit: () => void;
}

const QuizAttemptHeader: React.FC<QuizAttemptHeaderProps> = ({
  quiz,
  currentQuestionIndex,
  totalQuestions,
  isSubmitting,
  saveStatus,
  lastSavedAt,
  onReportIssue,
  onSubmit,
}) => {
  const progressPercent =
    totalQuestions > 0
      ? Math.round(((currentQuestionIndex + 1) / totalQuestions) * 100)
      : 0;

  const saveLabel =
    saveStatus === "saving"
      ? { text: "Saving...", icon: <FaCloudUploadAlt />, color: "text-blue-600" }
      : saveStatus === "saved"
        ? { text: lastSavedAt ? "Saved" : "Saved", icon: <FaCheckCircle />, color: "text-emerald-600" }
        : saveStatus === "error"
          ? { text: "Save failed", icon: <FaExclamationCircle />, color: "text-red-600" }
          : { text: "Auto-save on", icon: <FaCheckCircle />, color: "text-slate-400" };

  return (
    <header className="border-b border-blue-100 bg-white px-4 py-3 sm:px-6 lg:px-8 shadow-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3">
            <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-widest text-blue-600">
              Quiz
            </span>
            <span className="text-xs text-slate-400">
              {currentQuestionIndex + 1} / {totalQuestions}
            </span>
          </div>
          <h1 className="mt-1 truncate text-lg font-semibold text-slate-900">
            {quiz.title}
          </h1>
          <div className="mt-2 flex items-center gap-3">
            <div className="h-1.5 flex-1 max-w-xs overflow-hidden rounded-full bg-blue-100">
              <div
                className="h-full rounded-full bg-blue-500 transition-[width] duration-300 motion-reduce:transition-none"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <span className="text-xs font-semibold text-blue-600">{progressPercent}%</span>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-shrink-0">
          <span className={`flex items-center gap-1.5 text-xs font-medium ${saveLabel.color}`}>
            {saveLabel.icon}
            {saveLabel.text}
          </span>

          <button
            className="cursor-pointer rounded-full border border-slate-200 bg-transparent px-3 py-2 text-sm font-medium text-slate-500 transition-colors hover:border-slate-400 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-200"
            onClick={onReportIssue}
          >
            Report issue
          </button>

          <button
            className="cursor-pointer rounded-full border border-blue-500 bg-transparent px-4 py-2 text-sm font-semibold text-blue-600 transition-all hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-50"
            onClick={onSubmit}
            disabled={isSubmitting}
          >
            {isSubmitting ? "Submitting..." : "Submit quiz"}
          </button>
        </div>
      </div>
    </header>
  );
};

export default QuizAttemptHeader;
