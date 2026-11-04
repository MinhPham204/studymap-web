// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import KnowledgeCheckChoiceEditor from "./KnowledgeCheckChoiceEditor";
import { fromQuizQuestion, toQuizQuestion } from "./knowledge-check-question-mapper";
import type { KnowledgeCheckItem } from "./knowledge-check-draft";
import type { QuestionEditorProps } from "../components/QuestionEditor";

vi.mock("../components/QuestionEditor", () => ({ default: ({ question, onUpdate, mode }: QuestionEditorProps) => <button
  onClick={() => onUpdate({ ...question, options: question.options.map((option) => ({ ...option, isCorrect: option.id === "b" })) })}>Editor {mode}</button> }));
afterEach(cleanup);
const item: KnowledgeCheckItem = {
  id: "q", type: "MULTIPLE_CHOICE", prompt: "Q", answer: "a", explanation: "Why",
  options: [{ id: "a", text: "Yes", correct: true }, { id: "b", text: "No", correct: false }],
};
describe("Reusing QuestionEditor for private choice drafts", () => {
  it("maps option text in the legacy model back to the correct option ID", () => {
    const question = toQuizQuestion(item, "d1");
    expect(question.correctAnswer).toBe("Yes");
    const edited = { ...question, correctAnswer: "irrelevant legacy text", options: question.options.map((option) => ({ ...option, isCorrect: option.id === "b" })) };
    expect(fromQuizQuestion(item, edited).answer).toBe("b");
    expect(item.answer).toBe("a");
  });
  it("uses existing editor text mode without image/code/point fields", async () => {
    const onChange = vi.fn();
    render(<KnowledgeCheckChoiceEditor item={item} draftId="d1" onChange={onChange} />);
    fireEvent.click(await screen.findByRole("button", { name: "Editor text" }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ id: "q", answer: "b", type: "MULTIPLE_CHOICE" }));
  });
});
