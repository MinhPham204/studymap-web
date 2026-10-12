import { useNavigate } from "react-router-dom";
import type { QuizAttemptHistory } from "../../../../types/dto/quiz";

// History Item Component
export function HistoryItem({
  attempt,
  index,
  passScore,
  quizId,
}: {
  attempt: QuizAttemptHistory;
  index: number;
  passScore: number;
  quizId: string;
}) {
  const navigate = useNavigate();
  const isPassed = attempt.score >= passScore;

  return (
    <div
      className="flex items-center justify-between text-sm bg-ink-50 rounded-lg p-2 cursor-pointer hover:bg-ink-100 transition-colors"
      onClick={() => navigate(`/quizzes/${quizId}/results/${attempt.attemptId}`)}
      title="View attempt details"
    >
      <div className="flex items-center gap-2">
        <span className="text-ink-500 font-medium">#{index}</span>
        <span className="text-ink-600">
          {new Date(attempt.submittedAt).toLocaleDateString()}
        </span>
        <span className="text-ink-400">
          {new Date(attempt.submittedAt).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-ink-500">{attempt.durationTaken}m</span>
        <span
          className={`font-medium px-2 py-0.5 rounded ${
            isPassed ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
          }`}
        >
          {attempt.score}%
        </span>
        <span className="text-primary-500 text-xs">Details →</span>
      </div>
    </div>
  );
}
