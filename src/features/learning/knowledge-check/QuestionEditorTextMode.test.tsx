// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import QuestionEditor from "../components/QuestionEditor";
import { toQuizQuestion } from "./knowledge-check-question-mapper";

vi.mock("../../../service/storage.service", () => ({ storageService: {} }));
afterEach(cleanup);

it("edits prompt, correct choice and explanation using existing editor text mode only", () => {
  const question = toQuizQuestion({ id: "q", type: "TRUE_FALSE", prompt: "Q", answer: "a", explanation: "Why",
    options: [{ id: "a", text: "Yes", correct: true }, { id: "b", text: "No", correct: false }] }, "d1");
  const onUpdate = vi.fn();
  render(<QuestionEditor mode="text" question={question} onUpdate={onUpdate} />);
  fireEvent.change(screen.getByLabelText("Question"), { target: { value: "Edited" } });
  expect(onUpdate).toHaveBeenLastCalledWith(expect.objectContaining({ questionText: "Edited" }));
  fireEvent.click(screen.getByLabelText("Correct 2"));
  expect(onUpdate).toHaveBeenLastCalledWith(expect.objectContaining({ correctAnswer: "No",
    options: [expect.objectContaining({ id: "a", isCorrect: false }), expect.objectContaining({ id: "b", isCorrect: true })] }));
  fireEvent.change(screen.getByLabelText("Explanation"), { target: { value: "New explanation" } });
  expect(onUpdate).toHaveBeenLastCalledWith(expect.objectContaining({ explanation: "New explanation" }));
  expect(screen.queryByText("Points")).toBeNull();
  expect(screen.queryByText("Illustration")).toBeNull();
  expect(screen.queryByText("Add code snippet")).toBeNull();
});
