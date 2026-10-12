import { useState } from "react";
import {
  FaCheckCircle,
  FaTimesCircle,
  FaChevronDown,
  FaChevronUp,
} from "react-icons/fa";
import type { QuizResultAnswer } from "../../../types/dto/quiz";

interface QuizAnswerReviewProps {
  answers: QuizResultAnswer[];
}

function AnswerItem({
  answer,
  index,
}: {
  answer: QuizResultAnswer;
  index: number;
}) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div
      className={`p-4 rounded-lg border-2 ${
        answer.isCorrect
          ? "border-green-200 bg-green-50"
          : "border-red-200 bg-red-50"
      }`}
    >
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3">
          {answer.isCorrect ? (
            <FaCheckCircle className="text-green-600 mt-1" />
          ) : (
            <FaTimesCircle className="text-red-600 mt-1" />
          )}
          <div>
            <p className="font-medium text-ink-800">
              Question {index + 1}:{" "}
              {answer.questionText || `Question ${answer.questionId}`}
            </p>
            <p className="text-sm text-ink-600 mt-1">
              Your answer:{" "}
              <span className="font-medium">{answer.userAnswer}</span>
            </p>
            {!answer.isCorrect && answer.correctAnswer && (
              <p className="text-sm text-green-700 mt-1">
                Correct answer:{" "}
                <span className="font-medium">{answer.correctAnswer}</span>
              </p>
            )}
            {answer.points !== undefined && (
              <p className="text-sm text-ink-500 mt-1">
                Points: {answer.points}
              </p>
            )}
          </div>
        </div>
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="text-ink-500 hover:text-ink-700"
        >
          {isExpanded ? <FaChevronUp /> : <FaChevronDown />}
        </button>
      </div>
      {isExpanded && !answer.isCorrect && (
        <div className="mt-3 pl-8">
          <p className="text-sm text-ink-600">
            <span className="font-medium">Explanation:</span> Review the correct
            answer and understand why it is the right choice.
          </p>
        </div>
      )}
    </div>
  );
}

export default function QuizAnswerReview({ answers }: QuizAnswerReviewProps) {
  return (
    <div className="bg-white rounded-xl shadow-lg p-6">
      <h2 className="text-xl font-bold text-ink-800 mb-4">Answer Review</h2>
      <div className="space-y-3">
        {answers.map((answer, index) => (
          <AnswerItem key={answer.id || index} answer={answer} index={index} />
        ))}
      </div>
    </div>
  );
}
