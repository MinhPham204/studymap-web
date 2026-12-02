import React, { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { QuizService } from "../service/quiz.service";
import type { QuizResult } from "../types/dto/quiz";
import { useAuthenticatedImage } from "../features/learning/hooks/useAuthenticatedImage";

const QuizResultImage: React.FC<{ sourceUrl?: string; attemptId?: string; alt: string }> = ({ sourceUrl, attemptId, alt }) => {
  const image = useAuthenticatedImage(sourceUrl, attemptId);
  if (!sourceUrl || image.status === "idle") return null;
  if (image.status === "loading") return <div className="mt-2 h-24 w-36 animate-pulse rounded-md bg-ink-100" aria-label={`Loading ${alt.toLowerCase()}`} />;
  if (image.status === "error") return <p className="mt-2 text-sm text-ink-500">Image could not be loaded.</p>;
  if (image.status !== "loaded") return null;
  return <img src={image.objectUrl} alt={alt} className="mt-2 max-h-64 max-w-full rounded-md border border-ink-200 object-contain" />;
};

const QuizResultPage: React.FC = () => {
  const { quizId, resultId } = useParams<{ quizId: string; resultId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = location.state as { roadmapId?: string; returnTo?: unknown } | null;
  const roadmapId = locationState?.roadmapId;
  const returnTo = typeof locationState?.returnTo === "string" && locationState.returnTo.startsWith("/")
    ? locationState.returnTo
    : undefined;
  const goBack = () => returnTo ? navigate(returnTo) : roadmapId ? navigate(`/roadmap/${roadmapId}`) : navigate(-1);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!resultId) {
      setIsLoading(false);
      setError("Result not found.");
      return;
    }
    QuizService.getResultById(resultId)
      .then((data) => setResult(data))
      .catch(() => setError("Failed to load quiz result."))
      .finally(() => setIsLoading(false));
  }, [resultId]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-ink-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-ink-200 border-t-ink-600 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-ink-600">Loading results...</p>
        </div>
      </div>
    );
  }

  if (error || !result) {
    return (
      <div className="min-h-screen bg-ink-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 mb-4">{error ?? "Result not found."}</p>
          <button
            onClick={goBack}
            className="px-4 py-2 bg-primary-600 text-white rounded hover:bg-primary-700"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  const totalPoints = result.answers.reduce((sum, a) => sum + (a.maxPoints ?? a.points ?? 0), 0);
  const earnedPoints = result.answers.reduce((sum, a) => sum + (a.earnedPoints ?? (a.isCorrect ? a.points ?? 0 : 0)), 0);
  const correctCount = result.answers.filter((a) => a.isCorrect).length;
  const totalCount = result.answers.length;
  const resultParams = new URLSearchParams(location.search);
  if (result.allocationId) resultParams.set("allocationId", result.allocationId);
  if (result.logicalActivityId) resultParams.set("logicalActivityId", result.logicalActivityId);
  const retakeQuery = resultParams.size ? `?${resultParams.toString()}` : "";

  return (
    <div className="min-h-screen bg-ink-50 py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Score Card */}
        <div className="bg-white rounded-xl shadow-sm p-8 text-center">
          <h1 className="text-2xl font-bold text-ink-900 mb-1">
            {result.quizTitle ?? "Quiz Result"}
          </h1>
          <div className="mb-6 flex flex-wrap items-center justify-center gap-2 text-sm text-ink-500">
            <span>Attempt #{result.attemptNumber}</span>
            {result.roadmapVersionId
              ? <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">Published · {result.roadmapVersionId.slice(-6)}</span>
              : result.allocationId && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">Version unknown (legacy)</span>}
          </div>

          <div
            className={`w-32 h-32 rounded-full flex items-center justify-center mx-auto mb-4 ${
              result.isPassed
                ? "bg-green-100 border-4 border-green-400"
                : "bg-red-100 border-4 border-red-400"
            }`}
          >
            <span
              className={`text-4xl font-bold ${result.isPassed ? "text-green-600" : "text-red-600"}`}
            >
              {Math.round(result.score)}%
            </span>
          </div>

          <p
            className={`text-xl font-semibold mb-2 ${result.isPassed ? "text-green-600" : "text-red-600"}`}
          >
            {result.isPassed ? "Passed" : "Failed"}
          </p>
          <p className="text-ink-500">
            {correctCount}/{totalCount} correct
            {totalPoints > 0 && ` · ${earnedPoints}/${totalPoints} pts`}
          </p>
          {result.passingScore !== undefined && <p className="mt-1 text-sm text-ink-500">Passing score: {result.passingScore}%</p>}
        </div>

        {/* Answers Review */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="text-lg font-semibold text-ink-900 mb-4">Answer Details</h2>
          <div className="space-y-4">
            {result.answers.map((answer, index) => (
              <div
                key={answer.id}
                className={`p-4 rounded-lg border-2 ${
                  answer.isCorrect ? "border-green-200 bg-green-50" : "border-red-200 bg-red-50"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 font-semibold text-sm ${
                      answer.isCorrect
                        ? "bg-green-500 text-white"
                        : "bg-red-500 text-white"
                    }`}
                  >
                    {answer.isCorrect ? (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                      </svg>
                    ) : (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-ink-900 mb-2">
                      {index + 1}. {answer.questionText ?? `Question ${index + 1}`}
                    </p>
                    <QuizResultImage sourceUrl={answer.questionImageUrl} attemptId={result.id} alt={`Question ${index + 1} illustration`} />
                    <p className="text-sm text-ink-600">
                      <span className="font-medium">Your answer:</span>{" "}
                      <span className={answer.isCorrect ? "text-green-700" : "text-red-700"}>
                        {answer.userAnswer || "Not answered"}
                      </span>
                    </p>
                    <QuizResultImage sourceUrl={answer.userAnswerImageUrl} attemptId={result.id} alt={`Your answer to question ${index + 1} illustration`} />
                    {!answer.isCorrect && answer.correctAnswer && (
                      <p className="text-sm text-green-700 mt-1">
                        <span className="font-medium">Correct answer:</span> {answer.correctAnswer}
                      </p>
                    )}
                    {!answer.isCorrect && <QuizResultImage sourceUrl={answer.correctAnswerImageUrl} attemptId={result.id} alt={`Correct answer to question ${index + 1} illustration`} />}
                  </div>
                  {(answer.maxPoints ?? answer.points) !== undefined && (
                    <span className="text-sm font-medium text-ink-500 flex-shrink-0">
                      {answer.earnedPoints ?? (answer.isCorrect ? answer.points ?? 0 : 0)}/{answer.maxPoints ?? answer.points} pts
                    </span>
                  )}
                </div>
                {answer.aiFeedback && <p className="mt-2 pl-10 text-sm text-ink-600">{answer.aiFeedback}</p>}
              </div>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3 justify-center pb-8">
          <button
            onClick={() => navigate(`/quizzes/${quizId}/attempt${retakeQuery}`, { state: { roadmapId, returnTo } })}
            className="px-6 py-2 border border-primary-500 text-primary-600 rounded-lg hover:bg-primary-50 transition-colors font-medium"
          >
            Retake quiz
          </button>
          <button
            onClick={goBack}
            className="px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors font-medium"
          >
            Go Back
          </button>
        </div>
      </div>
    </div>
  );
};

export default QuizResultPage;
