import type { QuizAnswerPayload, QuestionAttempt } from "../../../types/dto/quiz";
export function updateQuizAnswer(answers: Record<string, QuizAnswerPayload> | undefined, question: QuestionAttempt | undefined, questionId: string, value: string) {
  const next = { ...answers };
  if (question?.questionType === "SHORT_ANSWER") {
    if (!value.trim()) delete next[questionId];
    else next[questionId] = { questionId, textAnswer: value };
  } else next[questionId] = { questionId, selectedOptionId: value };
  return next;
}
