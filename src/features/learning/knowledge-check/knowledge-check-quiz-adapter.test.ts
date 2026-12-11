import { describe, expect, it } from "vitest";
import { toQuizQuestionCopies } from "./knowledge-check-quiz-adapter";

describe("AI Quiz question adapter", () => {
  it("maps correct option text and preserves short answers as temporary Quiz question data", () => {
    expect(toQuizQuestionCopies([
      { id: "mc", type: "MULTIPLE_CHOICE", prompt: "Choose", answer: "opt-b", explanation: "Because", options: [
        { id: "opt-a", text: "Wrong", correct: false }, { id: "opt-b", text: "Right", correct: true },
      ] },
      { id: "sa", type: "SHORT_ANSWER", prompt: "Define", answer: "Definition", explanation: "Details", options: [] },
    ])).toEqual([
      { questionText: "Choose", questionType: "MULTIPLE_CHOICE", explanation: "Because", correctAnswer: "Right", points: 1,
        options: [{ optionText: "Wrong", isCorrect: false, orderIndex: 0 }, { optionText: "Right", isCorrect: true, orderIndex: 1 }] },
      { questionText: "Define", questionType: "SHORT_ANSWER", explanation: "Details", correctAnswer: "Definition", points: 1, options: [] },
    ]);
  });
});
