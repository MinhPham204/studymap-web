type QuizQuestionInput = {
  questionText: string;
  questionType: "MULTIPLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER";
  correctAnswer: string;
  points: number;
  options: ReadonlyArray<{ optionText: string; isCorrect: boolean }>;
};

export type QuizQuestionValidation = { valid: true } | { valid: false; message: string };

export function validateQuizQuestions(questions: readonly QuizQuestionInput[]): QuizQuestionValidation {
  if (questions.length === 0) return { valid: false, message: "Add and complete at least one question before saving this Quiz." };
  for (const [index, question] of questions.entries()) {
    const label = `Question ${index + 1}`;
    if (!question.questionText.trim() || !Number.isFinite(question.points) || question.points < 1) {
      return { valid: false, message: `${label} needs question text and at least 1 point.` };
    }
    const options = question.options ?? [];
    const correctOptions = options.filter((option) => option.isCorrect);
    if (question.questionType === "MULTIPLE_CHOICE" && (options.length < 2 || options.length > 6
      || options.some((option) => !option.optionText.trim()) || correctOptions.length !== 1
      || question.correctAnswer.trim() !== correctOptions[0]?.optionText.trim())) {
      return { valid: false, message: `${label} needs 2–6 filled options and exactly one correct answer.` };
    }
    if (question.questionType === "TRUE_FALSE" && (options.length !== 2
      || options.some((option) => !option.optionText.trim()) || correctOptions.length !== 1
      || question.correctAnswer.trim() !== correctOptions[0]?.optionText.trim())) {
      return { valid: false, message: `${label} needs two filled options and exactly one correct answer.` };
    }
    if (question.questionType === "SHORT_ANSWER" && !question.correctAnswer.trim()) {
      return { valid: false, message: `${label} needs a correct answer.` };
    }
  }
  return { valid: true };
}
