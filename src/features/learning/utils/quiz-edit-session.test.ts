import { describe, expect, it } from "vitest";
import type { Question } from "../../../types/dto/quiz";
import { normalizeQuizEditSession } from "./quiz-edit-session";

const settings = { title: "Quiz", description: "Notes", durationMinutes: "15", passingScore: "80", maxAttempts: "2", startDate: "", endDate: "" };
const question = (id: string, optionId: string, flipKeys = false): Question => ({
  id,
  quizId: "quiz",
  questionText: "Prompt",
  questionType: "MULTIPLE_CHOICE",
  orderIndex: 1,
  correctAnswer: "Yes",
  points: 5,
  options: [{ id: optionId, optionText: "Yes", isCorrect: true, orderIndex: 0, ...(flipKeys ? { imageUrl: undefined } : {}) }],
});

describe("normalizeQuizEditSession", () => {
  it("ignores question and option UI IDs and equivalent numeric formatting", () => {
    expect(normalizeQuizEditSession(settings, [question("q1", "o1")]))
      .toBe(normalizeQuizEditSession({ ...settings, durationMinutes: "15.0" }, [question("temp-1", "temp-o1")]));
  });

  it("includes question order, option illustration and quiz settings in the comparison", () => {
    const baseline = normalizeQuizEditSession(settings, [question("q1", "o1")]);
    expect(normalizeQuizEditSession({ ...settings, title: "Changed" }, [question("q1", "o1")])).not.toBe(baseline);
    expect(normalizeQuizEditSession({ ...settings, passingScore: "70" }, [question("q1", "o1")])).not.toBe(baseline);
    expect(normalizeQuizEditSession(settings, [{ ...question("q1", "o1"), imageUrl: "/files/q.png" }])).not.toBe(baseline);
    expect(normalizeQuizEditSession(settings, [{ ...question("q1", "o1"), options: [{ ...question("q1", "o1").options[0], imageUrl: "/files/o.png" }] }])).not.toBe(baseline);
  });

  it("ignores object key order and transient UI fields, but tracks reordering and content", () => {
    const first = question("q1", "o1");
    const reorderedKeys = { ...first, options: [{ orderIndex: 0, isCorrect: true, optionText: "Yes", id: "other-id" }] } as Question;
    expect(normalizeQuizEditSession(settings, [first])).toBe(normalizeQuizEditSession(settings, [reorderedKeys]));
    expect(normalizeQuizEditSession(settings, [{ ...first, questionText: "Changed" }])).not.toBe(normalizeQuizEditSession(settings, [first]));
    const second = { ...question("q2", "o2"), orderIndex: 2, questionText: "Second" };
    expect(normalizeQuizEditSession(settings, [first, second])).not.toBe(normalizeQuizEditSession(settings, [
      { ...second, orderIndex: 1 }, { ...first, orderIndex: 2 },
    ]));
  });
});
