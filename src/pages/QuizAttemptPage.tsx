import React from "react";
import {
  FaBookmark,
  FaCheck,
} from "react-icons/fa";
import { useLocation, useNavigate } from "react-router-dom";
import QuestionDisplay from "../features/learning/components/QuestionDisplay";
import QuizAttemptHeader from "../features/learning/components/QuizAttemptHeader";
import { useQuizAttempt } from "../features/learning/context/QuizAttemptContext";

const QuestionSidebar: React.FC = () => {
  const {
    attempt,
    currentQuestionIndex,
    answeredCount,
    totalQuestions,
    goToQuestion,
    progressPercent,
  } = useQuizAttempt();

  return (
    <aside className="flex h-full flex-col overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-[0_4px_24px_rgba(59,130,246,0.08)]">
      {/* Sidebar header */}
      <div className="border-b border-blue-100 bg-blue-50 px-4 py-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-slate-700">Questions</p>
          <span className="rounded-full border border-blue-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-blue-600">
            {totalQuestions} total
          </span>
        </div>

        {/* Progress */}
        <div className="mt-3">
          <div className="mb-1.5 flex items-center justify-between text-xs text-slate-500">
            <span>Answered</span>
            <span className="font-semibold text-blue-600">{answeredCount}/{totalQuestions}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-blue-100">
            <div
              className="h-full rounded-full bg-blue-500 transition-[width] duration-300 motion-reduce:transition-none"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Question grid */}
      <div className="flex-1 overflow-y-auto p-4 bg-white">
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-5 xl:grid-cols-4">
          {attempt.questions?.map((question, index) => {
            const isAnswered = !!attempt.answers?.[question.id];
            const isFlagged = attempt.flaggedQuestionIds?.includes(question.id);
            const isCurrent = index === currentQuestionIndex;

            return (
              <div key={question.id} className="relative">
                <button
                  className={`aspect-square w-full cursor-pointer rounded-lg border text-sm font-semibold transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-blue-300 ${
                    isCurrent
                      ? "border-blue-500 bg-blue-600 text-white shadow-sm"
                      : isAnswered
                        ? "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        : "border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:bg-blue-50"
                  }`}
                  onClick={() => goToQuestion(index)}
                >
                  {isAnswered && !isCurrent ? (
                    <FaCheck className="mx-auto text-xs" />
                  ) : (
                    index + 1
                  )}
                </button>
                {isFlagged && (
                  <div className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 shadow-sm">
                    <FaBookmark className="text-[8px] text-white" />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Legend */}
        <div className="mt-5 space-y-2 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="flex h-5 w-5 items-center justify-center rounded border border-blue-500 bg-blue-600 text-[8px] text-white">
              1
            </span>
            Current
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="flex h-5 w-5 items-center justify-center rounded border border-emerald-300 bg-emerald-50">
              <FaCheck className="text-[8px] text-emerald-600" />
            </span>
            Answered
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="flex h-5 w-5 items-center justify-center rounded border border-amber-300 bg-amber-50">
              <FaBookmark className="text-[8px] text-amber-500" />
            </span>
            Flagged
          </div>
        </div>
      </div>
    </aside>
  );
};

const QuizContent: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const returnToState = (location.state as { returnTo?: unknown } | null)?.returnTo;
  const returnTo = typeof returnToState === "string" && returnToState.startsWith("/") ? returnToState : undefined;
  const goBack = () => {
    if (returnTo) navigate(returnTo);
    else navigate(-1);
  };
  const {
    attempt,
    error,
    currentQuestion,
    currentQuestionIndex,
    totalQuestions,
    selectedOptionId,
    isQuestionFlagged,
    isSubmitting,
    gradingPending,
    saveStatus,
    lastSavedAt,
    selectAnswer,
    toggleFlag,
    goToNextQuestion,
    goToPreviousQuestion,
    submitQuiz,
  } = useQuizAttempt();

  if (gradingPending) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-xl border border-blue-100 bg-white p-8 text-center shadow-sm">
          <p className="mb-4 text-slate-700">Your Short Answer responses are still being graded. Retry to check for the completed result.</p>
          <div className="flex justify-center gap-3">
            <button disabled={isSubmitting} onClick={() => void submitQuiz()} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
              {isSubmitting ? "Checking…" : "Retry grading"}
            </button>
            <button onClick={goBack} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600">Go back</button>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="mb-4 text-red-600">{error}</p>
          <button
            onClick={goBack}
            className="cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
          >
            Go back
          </button>
        </div>
      </div>
    );
  }

  if (!attempt.quiz || attempt.questions?.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-slate-600">No questions available for this quiz.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-sky-50">
      <QuizAttemptHeader
        quiz={attempt.quiz}
        currentQuestionIndex={currentQuestionIndex}
        totalQuestions={totalQuestions}
        isSubmitting={isSubmitting}
        saveStatus={saveStatus}
        lastSavedAt={lastSavedAt}
        onReportIssue={() => {
          console.log("Report issue clicked");
        }}
        onSubmit={submitQuiz}
      />

      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-6 sm:px-6 lg:px-8 lg:py-8 xl:flex-row">
        <div className="min-w-0 flex-1">
          {currentQuestion && (
            <QuestionDisplay
              question={currentQuestion}
              attemptId={attempt.attemptId}
              questionNumber={currentQuestionIndex + 1}
              totalQuestions={totalQuestions}
              selectedOptionId={selectedOptionId}
              isFlagged={isQuestionFlagged}
              onSelectAnswer={selectAnswer}
              onToggleFlag={() => toggleFlag(currentQuestion.id)}
              onPrevious={goToPreviousQuestion}
              onNext={goToNextQuestion}
            />
          )}
        </div>

        <div className="w-full xl:sticky xl:top-6 xl:w-[20rem] xl:self-start">
          <QuestionSidebar />
        </div>
      </div>
    </div>
  );
};

const QuizAttemptPage: React.FC = () => {
  const { isLoading } = useQuizAttempt();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600" />
          <p className="text-sm text-slate-500">Loading quiz...</p>
        </div>
      </div>
    );
  }

  return <QuizContent />;
};

export default QuizAttemptPage;
