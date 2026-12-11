import {
  FaCalendarAlt,
  FaChevronDown,
  FaChevronUp,
  FaForward,
  FaPlay,
  FaRedo,
  FaTrophy,
} from "react-icons/fa";
import {
  canAttemptQuiz,
  getQuizTimelineMeta,
  getStudentProgressState,
  isRetryableQuiz,
} from "../../utils/quiz-status";
import type { Quiz, QuizUserStatus } from "../../../../types/dto/quiz";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { HistoryItem } from "../history/HistoryItemStudent";

type QuizzItenStudentProps = {
  quiz: Quiz;
  onStartQuiz: (quiz: Quiz) => void;
  onViewResults: (quizId: string) => void;
};

function QuizzItemStudent({
  quiz,
  onStartQuiz,
  onViewResults,
}: QuizzItenStudentProps) {
  const navigate = useNavigate();
  const [expandedQuizzes, setExpandedQuizzes] = useState<Set<string>>(new Set());

  const toggleExpanded = (quizId: string) => {
    const newExpanded = new Set(expandedQuizzes);
    if (newExpanded.has(quizId)) {
      newExpanded.delete(quizId);
    } else {
      newExpanded.add(quizId);
    }
    setExpandedQuizzes(newExpanded);
  };

  const getUserQuizStatus = (userStatus?: QuizUserStatus) => {
    const state = getStudentProgressState(userStatus);
    if (state === "retryable") return "failed" as const;
    return state;
  };

  const status = getQuizTimelineMeta(quiz);
  const isAvailable = canAttemptQuiz(quiz);
  const userQuizStatus = getUserQuizStatus(quiz.userStatus);
  const showContinue = quiz.statusTakeQuiz === "CONTINUE" && isAvailable;
  const showRetry = !showContinue && isRetryableQuiz(quiz);
  const isExhausted = quiz.statusTakeQuiz === "EXHAUSTED";
  const showStart = !showContinue && !showRetry && !quiz.userStatus?.hasAttempted && isAvailable && !isExhausted;
  const hasHistory = quiz.history && quiz.history.length > 0;
  const isExpanded = expandedQuizzes.has(quiz.id);
  const hasAttemptsExhausted =
    isExhausted ||
    (Boolean(quiz.userStatus?.hasAttempted) &&
      !quiz.userStatus?.isPassed &&
      (quiz.userStatus?.attemptsLeft ?? 0) <= 0);

  const difficultyBadgeClass: Record<string, string> = {
    EASY: "bg-emerald-50 text-emerald-700 border-emerald-200",
    MEDIUM: "bg-amber-50 text-amber-700 border-amber-200",
    HARD: "bg-red-50 text-red-700 border-red-200",
  };

  const progressBgClass: Record<string, string> = {
    passed: "bg-emerald-50 border-emerald-100",
    failed: "bg-red-50 border-red-100",
    pending: "bg-slate-50 border-slate-100",
  };

  const progressStatusBadge: Record<string, string> = {
    passed: "bg-emerald-100 text-emerald-700",
    failed: "bg-red-100 text-red-700",
    pending: "bg-slate-100 text-slate-600",
  };

  const statusBadgeClassNew =
    status.status === "active"
      ? "bg-blue-100 text-blue-700 border-blue-200"
      : status.status === "upcoming"
        ? "bg-slate-100 text-slate-600 border-slate-200"
        : "bg-slate-100 text-slate-500 border-slate-200";

  return (
    <div className={`rounded-2xl border border-blue-100 bg-white shadow-[0_2px_16px_rgba(59,130,246,0.07)] transition-all hover:border-blue-300 hover:shadow-[0_4px_24px_rgba(59,130,246,0.12)] ${!isAvailable && status.status !== "ended" ? "opacity-75" : ""}`}>
      {/* Card top accent */}
      <div className="h-0.5 rounded-t-2xl bg-blue-400" />

      <div className="p-5">
        {/* Title + badges */}
        <div className="mb-3">
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadgeClassNew}`}>
              {status.label}
            </span>
            <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${difficultyBadgeClass[quiz.difficulty ?? ""] ?? "bg-slate-100 text-slate-600 border-slate-200"}`}>
              {quiz.difficulty}
            </span>
          </div>
          <h3 className="font-semibold text-slate-900 line-clamp-2">{quiz.title}</h3>
          {quiz.description && (
            <p className="text-sm text-slate-500 mt-1 line-clamp-2">{quiz.description}</p>
          )}
        </div>

        {/* Meta info */}
        <div className="mb-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-500">
          <span className="flex items-center gap-1">
            <FaCalendarAlt className="text-blue-400" />
            Due {quiz.endDate ? new Date(quiz.endDate).toLocaleDateString() : "No end date"}
          </span>
          <span className="flex items-center gap-1">
            <FaTrophy className="text-amber-400" />
            Pass: {quiz.passingScore ?? 80}%
          </span>
          <span>{quiz.durationMinutes ? `Time: ${quiz.durationMinutes} min` : "No time limit"}</span>
          <span>{quiz.maxAttempts == null ? "Attempts: Unlimited" : `Attempts: up to ${quiz.maxAttempts}`}</span>
          <span className="text-slate-400">{quiz.questionCount} questions</span>
        </div>

        {/* User progress */}
        {quiz.userStatus && (
          <div className={`rounded-xl border p-3 mb-4 text-sm ${progressBgClass[userQuizStatus]}`}>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-slate-600">Your progress</span>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${progressStatusBadge[userQuizStatus]}`}>
                {userQuizStatus}
              </span>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
              <span>
                Attempts: <span className="font-medium text-slate-700">{quiz.userStatus.attemptsCount ?? 0}/{(quiz.userStatus.attemptsCount ?? 0) + (quiz.userStatus.attemptsLeft ?? 0)}</span>
              </span>
              <span>
                Left: <span className="font-medium text-blue-600">{quiz.userStatus.attemptsLeft}</span>
              </span>
              {quiz.userStatus.highestScore > 0 && (
                <span className="flex items-center gap-1">
                  <FaTrophy className="text-amber-400" />
                  Best: <span className="font-medium text-slate-700 ml-0.5">{quiz.userStatus.highestScore}%</span>
                </span>
              )}
            </div>
          </div>
        )}

        {/* Action buttons */}
        <div className="flex gap-2">
          {showContinue && (
            <button
              onClick={() => onStartQuiz(quiz)}
              className="cursor-pointer flex-1 flex items-center justify-center gap-2 px-4 py-2.5 border border-amber-400 bg-transparent text-amber-600 text-sm font-semibold rounded-xl transition-colors hover:bg-amber-50"
            >
              <FaForward className="text-xs" />
              Continue
            </button>
          )}
          {showStart && (
            <button
              onClick={() => onStartQuiz(quiz)}
              className="cursor-pointer flex-1 flex items-center justify-center gap-2 px-4 py-2.5 border border-blue-500 bg-transparent text-blue-600 text-sm font-semibold rounded-xl transition-colors hover:bg-blue-50"
            >
              <FaPlay className="text-xs" />
              Start quiz
            </button>
          )}
          {showRetry && (
            <button
              onClick={() => onStartQuiz(quiz)}
              className="cursor-pointer flex-1 flex items-center justify-center gap-2 px-4 py-2.5 border border-blue-500 bg-transparent text-blue-600 text-sm font-semibold rounded-xl transition-colors hover:bg-blue-50"
            >
              <FaRedo className="text-xs" />
              Retry
            </button>
          )}
          {status.status === "ended" && quiz.userStatus?.hasAttempted && (
            <button
              onClick={() => {
                const latestAttemptId = quiz.history?.[quiz.history.length - 1]?.attemptId;
                if (latestAttemptId) {
                  navigate(`/quizzes/${quiz.id}/results/${latestAttemptId}`);
                } else {
                  onViewResults(quiz.id);
                }
              }}
              className="cursor-pointer flex-1 flex items-center justify-center gap-2 px-4 py-2.5 border border-slate-300 bg-transparent text-slate-600 text-sm font-medium rounded-xl hover:border-blue-400 hover:text-blue-600 transition-colors"
            >
              View results
            </button>
          )}
          {!showStart && !showRetry && !showContinue && status.status !== "ended" && (
            <button
              disabled
              className="flex-1 flex items-center justify-center px-4 py-2.5 border border-slate-200 bg-transparent text-slate-400 text-sm rounded-xl cursor-not-allowed"
            >
              {hasAttemptsExhausted
                ? "No attempts left"
                : status.status === "upcoming"
                  ? "Not open yet"
                  : "Not available"}
            </button>
          )}
        </div>

        {/* History toggle */}
        {hasHistory && (
          <button
            onClick={() => toggleExpanded(quiz.id)}
            className="w-full mt-3 flex items-center justify-center gap-1.5 text-xs text-blue-400 hover:text-blue-600 transition-colors"
          >
            {quiz.history!.length} attempt{quiz.history!.length > 1 ? "s" : ""}
            {isExpanded ? <FaChevronUp className="text-[10px]" /> : <FaChevronDown className="text-[10px]" />}
          </button>
        )}

        {hasHistory && isExpanded && (
          <div className="mt-3 pt-3 border-t border-blue-100">
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {quiz.history!.map((attempt, index) => (
                <HistoryItem
                  key={attempt.attemptId}
                  attempt={attempt}
                  index={index + 1}
                  passScore={quiz.passingScore ?? 80}
                  quizId={quiz.id}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default QuizzItemStudent;
