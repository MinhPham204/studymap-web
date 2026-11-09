import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import QuestionEditor from "./QuestionEditor";
import type { Question } from "../../../types/dto/quiz";

vi.mock("../hooks/useAuthenticatedImage", () => ({ useAuthenticatedImage: (url?: string) => url ?? "" }));

const question: Question = {
  id: "q1", quizId: "quiz1", questionText: "Choose a language", questionType: "MULTIPLE_CHOICE",
  orderIndex: 0, correctAnswer: "Java", points: 1,
  options: [
    { id: "o1", optionText: "Java", isCorrect: true, orderIndex: 0 },
    { id: "o2", optionText: "Ruby", isCorrect: false, orderIndex: 1 },
  ],
};

describe("QuestionEditor", () => {
  it("supports Short Answer and clears choice options", () => {
    const onUpdate = vi.fn();
    render(<QuestionEditor question={question} onUpdate={onUpdate} />);

    fireEvent.change(screen.getByLabelText("Question type"), { target: { value: "SHORT_ANSWER" } });

    expect(onUpdate).toHaveBeenLastCalledWith(expect.objectContaining({
      questionType: "SHORT_ANSWER", options: [], correctAnswer: "",
    }));
  });

  it("keeps the correct answer synchronized with its option text", () => {
    const onUpdate = vi.fn();
    render(<QuestionEditor question={question} onUpdate={onUpdate} />);

    fireEvent.change(screen.getByDisplayValue("Java"), { target: { value: "Kotlin" } });

    expect(onUpdate).toHaveBeenLastCalledWith(expect.objectContaining({
      correctAnswer: "Kotlin", options: expect.arrayContaining([expect.objectContaining({ optionText: "Kotlin", isCorrect: true })]),
    }));
  });

  it("reorders answer options locally and gives newly added options temporary IDs", () => {
    const onUpdate = vi.fn();
    render(<QuestionEditor question={question} onUpdate={onUpdate} />);
    fireEvent.click(screen.getByRole("button", { name: "Move option 2 up" }));
    expect(onUpdate).toHaveBeenLastCalledWith(expect.objectContaining({ options: [
      expect.objectContaining({ optionText: "Ruby", orderIndex: 0 }),
      expect.objectContaining({ optionText: "Java", orderIndex: 1 }),
    ] }));

    onUpdate.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Add option" }));
    expect(onUpdate.mock.lastCall?.[0].options.at(-1).id).toMatch(/^temp-o/);
  });
});
