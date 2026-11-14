import React from "react";
import {
  FaArrowLeft,
  FaArrowRight,
  FaFlag,
} from "react-icons/fa";
import type {
  QuestionAttempt,
  QuestionOptionAttempt,
} from "../../../types/dto/quiz";
import { useAuthenticatedImage } from "../hooks/useAuthenticatedImage";

interface QuestionDisplayProps {
  question: QuestionAttempt;
  questionNumber: number;
  totalQuestions: number;
  attemptId?: string;
  selectedOptionId?: string;
  isFlagged: boolean;
  onSelectAnswer: (questionId: string, optionId: string) => void;
  onToggleFlag: () => void;
  onPrevious: () => void;
  onNext: () => void;
}

const OPTION_LABELS = ["A", "B", "C", "D", "E", "F"];

const QuestionDisplay: React.FC<QuestionDisplayProps> = ({
  question,
  questionNumber,
  totalQuestions,
  attemptId,
  selectedOptionId,
  isFlagged,
  onSelectAnswer,
  onToggleFlag,
  onPrevious,
  onNext,
}) => {
  const authenticatedImage = useAuthenticatedImage(question.imageUrl, attemptId);
  const LETTER_COLORS = [
    "bg-blue-100 text-blue-700 group-hover:bg-blue-200",
    "bg-violet-100 text-violet-700 group-hover:bg-violet-200",
    "bg-sky-100 text-sky-700 group-hover:bg-sky-200",
    "bg-indigo-100 text-indigo-700 group-hover:bg-indigo-200",
    "bg-cyan-100 text-cyan-700 group-hover:bg-cyan-200",
    "bg-teal-100 text-teal-700 group-hover:bg-teal-200",
  ];

  return (
    <section className="overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-[0_4px_24px_rgba(59,130,246,0.08)]">
      {/* Question header */}
      <div className="border-b border-blue-100 bg-blue-50 px-6 py-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-sm font-bold text-white shadow-sm">
              {questionNumber}
            </span>
            <span className="text-sm text-slate-500">of {totalQuestions}</span>
          </div>

          <button
            className={`flex cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-blue-200 border ${
              isFlagged
                ? "border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100"
                : "border-slate-200 bg-white text-slate-500 hover:border-blue-300 hover:text-blue-600"
            }`}
            onClick={onToggleFlag}
          >
            <FaFlag className={`text-xs ${isFlagged ? "text-amber-500" : "text-slate-400"}`} />
            {isFlagged ? "Flagged" : "Flag"}
          </button>
        </div>
      </div>

      {/* Question body */}
      <div className="px-6 py-6 sm:px-8 sm:py-8 bg-white">
        <p className="mb-6 text-base leading-7 text-slate-800 sm:text-lg font-medium">
          {question.questionText}
        </p>

        {question.codeSnippet && (
          <pre className="mb-6 overflow-x-auto rounded-xl border border-blue-100 bg-slate-900 px-4 py-4 text-sm text-slate-100">
            <code>{question.codeSnippet}</code>
          </pre>
        )}

        {question.imageUrl && authenticatedImage.status === "loaded" && (
          <img
            src={authenticatedImage.objectUrl}
            alt="Question"
            className="mb-6 max-w-full rounded-xl border border-blue-100 object-cover shadow-sm"
          />
        )}
        {question.imageUrl && authenticatedImage.status === "error" && (
          <p className="mb-6 text-sm text-red-600" role="alert">
            Could not load question image.
          </p>
        )}

        <div className="space-y-3">
          {question.questionType === "SHORT_ANSWER" && <label className="grid gap-2 text-sm font-medium">Your answer<textarea className="min-h-28 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-[var(--foreground)]" value={selectedOptionId ?? ""} onChange={event => onSelectAnswer(question.id, event.target.value)} /></label>}
          {question.options.map((option: QuestionOptionAttempt, index: number) => {
            const label = OPTION_LABELS[index] ?? String(index + 1);
            const isSelected = selectedOptionId === option.id;
            const letterColor = LETTER_COLORS[index] ?? LETTER_COLORS[0];

            return (
              <button
                key={option.id}
                className={`group w-full cursor-pointer rounded-xl border px-4 py-3.5 text-left transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-blue-300 ${
                  isSelected
                    ? "border-blue-400 bg-blue-50 shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-200 hover:bg-blue-50/50"
                }`}
                onClick={() => onSelectAnswer(question.id, option.id)}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-sm font-bold transition-colors ${
                      isSelected
                        ? "bg-blue-600 text-white"
                        : letterColor
                    }`}
                  >
                    {label}
                  </span>
                  <span className={`text-sm leading-6 ${isSelected ? "font-semibold text-blue-700" : "text-slate-700"}`}>
                    {option.optionText}
                  </span>
                </div>
                {option.imageUrl && <AuthenticatedOptionImage sourceUrl={option.imageUrl} attemptId={attemptId} />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Navigation footer */}
      <div className="border-t border-blue-100 bg-white px-6 py-4 sm:px-8">
        <div className="flex items-center justify-between">
          <button
            className="flex cursor-pointer items-center gap-2 rounded-full border border-slate-300 bg-transparent px-4 py-2 text-sm font-medium text-slate-600 transition-all hover:border-blue-400 hover:text-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-40"
            onClick={onPrevious}
            disabled={questionNumber === 1}
          >
            <FaArrowLeft className="text-xs" />
            Previous
          </button>

          <span className="text-xs text-slate-400">
            {questionNumber} / {totalQuestions}
          </span>

          <button
            className="flex cursor-pointer items-center gap-2 rounded-full border border-blue-500 bg-transparent px-4 py-2 text-sm font-semibold text-blue-600 transition-all hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-40"
            onClick={onNext}
            disabled={questionNumber === totalQuestions}
          >
            Next
            <FaArrowRight className="text-xs" />
          </button>
        </div>
      </div>
    </section>
  );
};

function AuthenticatedOptionImage({ sourceUrl, attemptId }: { sourceUrl: string; attemptId?: string }) {
  const image = useAuthenticatedImage(sourceUrl, attemptId);
  if (image.status === "loaded") return <img src={image.objectUrl} alt="Answer illustration" className="mt-3 max-h-56 max-w-full rounded-lg border border-slate-200 object-contain" />;
  if (image.status === "error") return <span className="mt-2 block text-xs text-red-600" role="alert">Could not load answer illustration.</span>;
  return <span className="mt-3 block h-20 animate-pulse rounded-lg bg-slate-100" aria-label="Loading answer illustration" />;
}

export default QuestionDisplay;
