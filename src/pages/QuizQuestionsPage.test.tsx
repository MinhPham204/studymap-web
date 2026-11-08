import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router-dom";
import QuizQuestionsPage from "./QuizQuestionsPage";
import { QuizService } from "../service/quiz.service";
import { RoadmapService } from "../service/roadmap.service";
import { ContentLibraryService } from "../service/content-library.service";

const NativeRequest = globalThis.Request;

vi.mock("../service/quiz.service", () => ({ QuizService: {
  getQuizById: vi.fn(), getQuestions: vi.fn(), saveContent: vi.fn(),
} }));
vi.mock("../service/roadmap.service", () => ({ RoadmapService: {
  getAssetUsage: vi.fn(),
} }));
vi.mock("../service/content-library.service", () => ({ ContentLibraryService: {
  createQuizWithQuestions: vi.fn(), setListed: vi.fn(),
} }));
vi.mock("react-toastify", () => ({
  Bounce: {}, toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() }, ToastContainer: () => null,
}));
vi.mock("../features/learning/components/QuizQuestionsHeader", () => ({ default: (props: {
  quizTitle: string; unsavedCount: number; onSave: () => void; onExit: () => void;
}) => <header><h1>{props.quizTitle}</h1><span>{props.unsavedCount} unsaved</span><button onClick={props.onSave}>Save</button><button onClick={props.onExit}>Back</button></header> }));
vi.mock("../features/learning/components/QuestionSidebar", () => ({ default: () => <aside>Question list</aside> }));
vi.mock("../features/learning/components/QuestionEditor", () => ({ default: (props: {
  question: { questionText: string; options: Array<{ id: string; imageUrl?: string }> };
  onUpdate: (next: { questionText: string; options: Array<{ id: string; imageUrl?: string }> }) => void;
}) => <section><p>{props.question.questionText}</p><button onClick={() => props.onUpdate({
  ...props.question, options: props.question.options.map((option) => ({ ...option, imageUrl: "/storage/answer.png" })),
})}>Attach answer illustration</button><output data-testid="option-image">{props.question.options[0]?.imageUrl}</output></section> }));
vi.mock("../features/roadmap/components/quizz/CreateQuizModal", () => ({ CreateQuizModal: (props: {
  isOpen: boolean; initialData?: { title?: string; description?: string };
  onCreate: (data: { title: string; description?: string }) => Promise<void>;
  onClose: () => void;
}) => props.isOpen ? <div role="dialog" aria-label="Create Quiz"><input aria-label="New Quiz title" defaultValue={props.initialData?.title} /><button onClick={props.onClose}>Cancel</button><button onClick={() => void props.onCreate({
  title: (document.querySelector<HTMLInputElement>('[aria-label="New Quiz title"]')?.value ?? "New Quiz"),
  description: props.initialData?.description,
})}>Create copy</button></div> : null }));

const quiz = { id: "q1", title: "Source Quiz", description: "Quiz notes", teacherId: "teacher", visible: false, questionCount: 1 };
const question = { id: "question-1", quizId: "q1", questionText: "Prompt", questionType: "MULTIPLE_CHOICE" as const,
  orderIndex: 1, correctAnswer: "A", points: 1, options: [{ id: "option-1", optionText: "A", isCorrect: true, orderIndex: 0 }] };

function LocationProbe() { const location = useLocation(); return <output data-testid="location">{location.pathname}{location.search}</output>; }
function mount() {
  const router = createMemoryRouter([
    { path: "/quizzes/:quizId/questions", element: <><QuizQuestionsPage /><LocationProbe /></> },
    { path: "/content-library", element: <p>Library returned</p> },
  ], { initialEntries: ["/quizzes/q1/questions?returnTo=%2Fcontent-library"] });
  return render(<RouterProvider router={router} />);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("Request", class extends NativeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) { super(input, { ...init, signal: undefined }); }
  });
  vi.mocked(QuizService.getQuizById).mockResolvedValue({ result: quiz } as never);
  vi.mocked(QuizService.getQuestions).mockResolvedValue({ result: [question] } as never);
  vi.mocked(RoadmapService.getAssetUsage).mockResolvedValue({ result: [] } as never);
  vi.mocked(QuizService.saveContent).mockResolvedValue({ result: { quiz, questions: [question] } } as never);
  vi.mocked(ContentLibraryService.createQuizWithQuestions).mockResolvedValue({ result: { id: "q2" } } as never);
});
afterEach(cleanup);

describe("QuizQuestionsPage edit session", () => {
  it("opens from Content Library and does not call Save for a no-op", async () => {
    mount();
    await screen.findByRole("heading", { name: "Source Quiz" });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(QuizService.saveContent).not.toHaveBeenCalled());
    expect(screen.getByTestId("location").textContent).toContain("returnTo=%2Fcontent-library");
  });

  it("saves option illustration in the shared edit session", async () => {
    mount();
    await screen.findByRole("heading", { name: "Source Quiz" });
    fireEvent.click(screen.getByRole("button", { name: "Attach answer illustration" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(QuizService.saveContent).toHaveBeenCalledWith("q1", expect.objectContaining({
      questions: [expect.objectContaining({ options: [expect.objectContaining({ imageUrl: "/storage/answer.png" })] })],
    })));
  });

  it("opens Save as New for used quizzes and keeps the working option image", async () => {
    vi.mocked(RoadmapService.getAssetUsage).mockResolvedValue({ result: [{ state: "DRAFT" }] } as never);
    mount();
    await screen.findByRole("heading", { name: "Source Quiz" });
    fireEvent.click(screen.getByRole("button", { name: "Attach answer illustration" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    const dialog = await screen.findByRole("dialog", { name: "Create Quiz" });
    expect(dialog.querySelector("input")?.getAttribute("value")).toBe("Source Quiz (Copy)");
    fireEvent.change(screen.getByRole("textbox", { name: "New Quiz title" }), { target: { value: "Source Quiz - revised" } });
    fireEvent.click(screen.getByRole("button", { name: "Create copy" }));
    await waitFor(() => expect(ContentLibraryService.createQuizWithQuestions).toHaveBeenCalledWith(expect.objectContaining({
      title: "Source Quiz - revised",
      questions: [expect.objectContaining({ options: [expect.objectContaining({ imageUrl: "/storage/answer.png" })] })],
    })));
    await waitFor(() => expect(screen.getByTestId("location").textContent).toContain("/quizzes/q2/questions"));
  });

  it("keeps local option illustration edits when Save as New is cancelled", async () => {
    vi.mocked(RoadmapService.getAssetUsage).mockResolvedValue({ result: [{ state: "DRAFT" }] } as never);
    mount();
    await screen.findByRole("heading", { name: "Source Quiz" });
    fireEvent.click(screen.getByRole("button", { name: "Attach answer illustration" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByRole("dialog", { name: "Create Quiz" });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Create Quiz" })).toBeNull());
    expect(screen.getByTestId("option-image").textContent).toBe("/storage/answer.png");
  });
});
