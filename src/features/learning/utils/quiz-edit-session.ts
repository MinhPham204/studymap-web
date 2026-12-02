import type { Question, Quiz } from "../../../types/dto/quiz";

export type QuizSettingsDraft = {
  title: string;
  description: string;
  durationMinutes: string;
  passingScore: string;
  maxAttempts: string;
  startDate: string;
  endDate: string;
};

export function toQuizSettingsDraft(quiz: Quiz): QuizSettingsDraft {
  return {
    title: quiz.title ?? "",
    description: quiz.description ?? "",
    durationMinutes: quiz.durationMinutes?.toString() ?? "",
    passingScore: String(quiz.passingScore ?? 80),
    maxAttempts: quiz.maxAttempts?.toString() ?? "",
    startDate: toDateTimeInputValue(quiz.startDate),
    endDate: toDateTimeInputValue(quiz.endDate),
  };
}

function toDateTimeInputValue(value?: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function numberOrNull(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function dateOrNull(value: string): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toISOString();
}

/** Stable representation used to detect meaningful Quiz editor changes. */
export function normalizeQuizEditSession(settings: QuizSettingsDraft, questions: Question[]): string {
  const normalizedQuestions = questions
    .map((question) => ({
      orderIndex: Number(question.orderIndex) || 0,
      questionText: question.questionText ?? "",
      questionType: question.questionType,
      codeSnippet: question.codeSnippet ?? null,
      imageUrl: question.imageUrl ?? null,
      explanation: question.explanation ?? null,
      correctAnswer: question.correctAnswer ?? "",
      points: Number(question.points) || 0,
      options: (Array.isArray(question.options) ? question.options : [])
        .map((option) => ({
          orderIndex: Number(option.orderIndex) || 0,
          optionText: option.optionText ?? "",
          imageUrl: option.imageUrl ?? null,
          isCorrect: Boolean(option.isCorrect),
        }))
        .sort((left, right) => left.orderIndex - right.orderIndex),
    }))
    .sort((left, right) => left.orderIndex - right.orderIndex);

  return JSON.stringify({
    title: settings.title.trim(),
    description: settings.description.trim() || null,
    durationMinutes: numberOrNull(settings.durationMinutes),
    passingScore: numberOrNull(settings.passingScore),
    maxAttempts: numberOrNull(settings.maxAttempts),
    startDate: dateOrNull(settings.startDate),
    endDate: dateOrNull(settings.endDate),
    questions: normalizedQuestions,
  });
}
