import type { Question } from "../../../types/dto/quiz";
import type { KnowledgeCheckItem } from "./knowledge-check-draft";

export function toQuizQuestion(item: KnowledgeCheckItem, draftId: string): Question {
  if (item.type !== "MULTIPLE_CHOICE" && item.type !== "TRUE_FALSE") throw new Error("Choice type required");
  return {
    id: item.id, quizId: draftId, questionText: item.prompt, questionType: item.type,
    orderIndex: 0, points: 1, explanation: item.explanation,
    correctAnswer: item.options.find((option) => option.correct)?.text ?? "",
    options: item.options.map((option, index) => ({ id: option.id, optionText: option.text, isCorrect: option.correct, orderIndex: index })),
  };
}

export function fromQuizQuestion(item: KnowledgeCheckItem, question: Question): KnowledgeCheckItem {
  return {
    ...item, prompt: question.questionText, explanation: question.explanation ?? "",
    answer: question.options.find((option) => option.isCorrect)?.id ?? "",
    options: question.options.map((option) => ({ id: option.id, text: option.optionText, correct: option.isCorrect })),
  };
}
