import type { QuestionType } from "../../../types/dto/quiz";
import type { KnowledgeCheckItem } from "./knowledge-check-draft";

export function toQuizQuestionCopies(items: KnowledgeCheckItem[]) {
  return items.map((item) => ({
    questionText: item.prompt,
    questionType: item.type as QuestionType,
    explanation: item.explanation,
    correctAnswer: item.options.length
      ? item.options.find((option) => option.correct)?.text ?? ""
      : item.answer,
    points: 1,
    options: item.options.map((option, orderIndex) => ({
      optionText: option.text,
      isCorrect: option.correct,
      orderIndex,
    })),
  }));
}
