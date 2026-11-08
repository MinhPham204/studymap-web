import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { toast } from "react-toastify";
import QuizQuestionsPage from "./QuizQuestionsPage";
import { QuizService } from "../service/quiz.service";

vi.mock("../service/quiz.service", () => ({
  QuizService: {
    getQuizById: vi.fn(),
    getQuestions: vi.fn(),
    deleteQuestion: vi.fn(),
    updateQuestion: vi.fn(),
    createQuestion: vi.fn(),
  },
}));
vi.mock("react-toastify", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
  ToastContainer: () => null,
  Bounce: {},
}));
/* eslint-disable @typescript-eslint/no-explicit-any */
vi.mock("../features/learning/components/QuestionSidebar", () => ({
  default: (p: any) => (
    <div>
      {p.questionUIList.map((q: any) => (
        <div key={q.id}>
          <span>{q.questionText}</span>
          <button onClick={() => p.onDeleteQuestion(q.id)}>Delete {q.id}</button>
        </div>
      ))}
    </div>
  ),
}));
vi.mock("../features/learning/components/QuestionEditor", () => ({
  default: (p: any) => (
    <div>
      <span>editor:{p.question.questionText}</span>
      <button onClick={() => p.onUpdate({ ...p.question, questionText: "Edited text" })}>Edit {p.question.id}</button>
    </div>
  ),
}));
vi.mock("../features/learning/components/QuizQuestionsHeader", () => ({
  default: (p: any) => (
    <div>
      <button onClick={p.onSave}>Save all</button>
      <span>unsaved:{p.unsavedCount}</span>
    </div>
  ),
}));

const IMMUTABLE = {
  code: 3620,
  message: "This learning asset is attached to Published content or a class allocation. Duplicate it to make changes.",
};
const question = { id: "q1", questionText: "Original text", questionType: "SHORT_ANSWER", points: 1, orderIndex: 1, correctAnswer: "A", options: [] };

const mount = () =>
  render(
    <MemoryRouter initialEntries={["/quiz/quiz-1/questions"]}>
      <Routes>
        <Route path="/quiz/:quizId/questions" element={<QuizQuestionsPage />} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(QuizService.getQuizById).mockResolvedValue({ code: 1000, result: { id: "quiz-1", title: "Java", visible: false, roadmapId: "r" } } as never);
  vi.mocked(QuizService.getQuestions).mockResolvedValue({ code: 1000, result: [question] } as never);
});
afterEach(cleanup);

it("tells the teacher to duplicate when saving an edited question is refused as immutable, and keeps the edit", async () => {
  vi.mocked(QuizService.updateQuestion).mockRejectedValue(IMMUTABLE);
  mount();
  fireEvent.click(await screen.findByRole("button", { name: "Edit q1" }));
  await screen.findByText("unsaved:1");

  fireEvent.click(screen.getByRole("button", { name: "Save all" }));

  await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/Duplicate it to make changes/)));
  expect(toast.success).not.toHaveBeenCalled();
  expect(screen.getByText("editor:Edited text")).toBeTruthy(); // the typed change is still there
  expect(screen.getByText("unsaved:1")).toBeTruthy(); // and is still reported as unsaved
});

it("recognises the shared-enum code 1041 only when its message is the immutable one", async () => {
  vi.mocked(QuizService.updateQuestion).mockRejectedValue({ ...IMMUTABLE, code: 1041 });
  mount();
  fireEvent.click(await screen.findByRole("button", { name: "Edit q1" }));
  fireEvent.click(screen.getByRole("button", { name: "Save all" }));
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/Duplicate it to make changes/)));
});

it("does not turn the placement-reconciliation 1041 into the duplicate hint", async () => {
  vi.mocked(QuizService.updateQuestion).mockRejectedValue({ code: 1041, message: "Resolve class-only activities on nodes removed from this Draft before publishing." });
  mount();
  fireEvent.click(await screen.findByRole("button", { name: "Edit q1" }));
  fireEvent.click(screen.getByRole("button", { name: "Save all" }));
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Resolve class-only activities on nodes removed from this Draft before publishing."));
  expect(toast.error).not.toHaveBeenCalledWith(expect.stringMatching(/Duplicate it to make changes/));
});

it("keeps the question listed and explains why when deleting an immutable quiz question fails", async () => {
  vi.mocked(QuizService.deleteQuestion).mockRejectedValue(IMMUTABLE);
  mount();
  fireEvent.click(await screen.findByRole("button", { name: "Delete q1" }));
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/Duplicate it to make changes/)));
  expect(toast.success).not.toHaveBeenCalled();
  expect(screen.getByText("Original text")).toBeTruthy();
});

it("still reports success when saving works", async () => {
  vi.mocked(QuizService.updateQuestion).mockResolvedValue({ code: 1000, result: { ...question, questionText: "Edited text" } } as never);
  mount();
  fireEvent.click(await screen.findByRole("button", { name: "Edit q1" }));
  fireEvent.click(screen.getByRole("button", { name: "Save all" }));
  await waitFor(() => expect(toast.success).toHaveBeenCalledWith("All questions saved successfully!"));
  expect(toast.error).not.toHaveBeenCalled();
});
