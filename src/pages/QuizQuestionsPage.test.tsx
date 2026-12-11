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
  getAssetUsage: vi.fn(), createAndReplaceDraftQuiz: vi.fn(),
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
  submitLabel?: string; explanation?: string;
  onCreate: (data: { title: string; description?: string }) => Promise<void>;
  onClose: () => void;
}) => props.isOpen ? <div role="dialog" aria-label="Create Quiz"><p>{props.explanation}</p><input aria-label="New Quiz title" defaultValue={props.initialData?.title} /><button onClick={props.onClose}>Cancel</button><button onClick={() => {
  void props.onCreate({
    title: document.querySelector<HTMLInputElement>('[aria-label="New Quiz title"]')?.value ?? "New Quiz",
    description: props.initialData?.description,
  }).catch(() => undefined);
}}>{props.submitLabel ?? "Create copy"}</button></div> : null }));

const quiz = { id: "q1", title: "Source Quiz", description: "Quiz notes", teacherId: "teacher", visible: false, questionCount: 1 };
const question = { id: "question-1", quizId: "q1", questionText: "Prompt", questionType: "MULTIPLE_CHOICE" as const,
  orderIndex: 1, correctAnswer: "A", points: 1, options: [{ id: "option-1", optionText: "A", isCorrect: true, orderIndex: 0 }] };

function LocationProbe() { const location = useLocation(); return <output data-testid="location">{location.pathname}{location.search}</output>; }
function mount() {
  return mountAt("/quizzes/q1/questions?returnTo=%2Fcontent-library");
}
function mountAt(entry: string) {
  const router = createMemoryRouter([
    { path: "/quizzes/:quizId/questions", element: <><QuizQuestionsPage /><LocationProbe /></> },
    { path: "/content-library", element: <p>Library returned</p> },
  ], { initialEntries: [entry] });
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
  vi.mocked(RoadmapService.createAndReplaceDraftQuiz).mockResolvedValue({ result: { assetId: "q2", title: "Updated Quiz" } } as never);
  vi.mocked(QuizService.saveContent).mockResolvedValue({ result: { quiz, questions: [question] } } as never);
  vi.mocked(ContentLibraryService.createQuizWithQuestions).mockResolvedValue({ result: { id: "q2" } } as never);
});
afterEach(cleanup);

describe("QuizQuestionsPage edit session", () => {
  it("keeps AI quiz content temporary until Save, then creates it in the selected scope", async () => {
    // A routed AI handoff carries only browser state; it has not created a saved asset.
    const router = createMemoryRouter([
      { path: "/quizzes/:quizId/questions", element: <><QuizQuestionsPage /><LocationProbe /></> },
      { path: "/content-library", element: <p>Library returned</p> },
    ], { initialEntries: [{ pathname: "/quizzes/new/questions", state: {
      pendingQuizCreation: { context: "LIBRARY", requestId: "request-1", quiz: { title: "AI Quiz", durationMinutes: 20, maxAttempts: 1, visible: false } },
      copyQuizQuestions: [{ questionText: "AI prompt", questionType: "MULTIPLE_CHOICE", correctAnswer: "Correct", points: 1,
        options: [{ optionText: "Correct", isCorrect: true, orderIndex: 0 }, { optionText: "Wrong", isCorrect: false, orderIndex: 1 }] }],
    } }] });
    render(<RouterProvider router={router} />);
    expect(await screen.findByText("AI prompt")).toBeTruthy();
    expect(ContentLibraryService.createQuizWithQuestions).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(ContentLibraryService.createQuizWithQuestions).toHaveBeenCalledWith(expect.objectContaining({
      requestId: "request-1", title: "AI Quiz", questions: [expect.objectContaining({
        questionText: "AI prompt", correctAnswer: "Correct", options: expect.arrayContaining([expect.objectContaining({ optionText: "Correct", isCorrect: true })]),
      })],
    })));
  });

  it("discards a temporary AI Quiz without creating an asset or roadmap attachment", async () => {
    const router = createMemoryRouter([
      { path: "/quizzes/:quizId/questions", element: <QuizQuestionsPage /> },
      { path: "/content-library", element: <p>Library returned</p> },
    ], { initialEntries: [{ pathname: "/quizzes/new/questions", state: {
      pendingQuizCreation: { context: "LIBRARY", requestId: "request-discard", quiz: { title: "AI Quiz", visible: false } },
      copyQuizQuestions: [{ questionText: "Temporary prompt", questionType: "SHORT_ANSWER", correctAnswer: "Answer", points: 1, options: [] }],
    } }] });
    render(<RouterProvider router={router} />);
    expect(await screen.findByText("Temporary prompt")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    fireEvent.click(await screen.findByRole("button", { name: "Keep editing" }));
    expect(screen.getByText("Temporary prompt")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    fireEvent.click(await screen.findByRole("button", { name: "Discard changes" }));
    expect(await screen.findByText("Library returned")).toBeTruthy();
    expect(ContentLibraryService.createQuizWithQuestions).not.toHaveBeenCalled();
    expect(RoadmapService.createAndReplaceDraftQuiz).not.toHaveBeenCalled();
  });

  it("opens from Content Library and does not call Save for a no-op", async () => {
    mount();
    await screen.findByRole("heading", { name: "Source Quiz" });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(QuizService.saveContent).not.toHaveBeenCalled());
    expect(screen.getByTestId("location").textContent).toContain("returnTo=%2Fcontent-library");
  });

  it("shows the reuse prompt after creation without opening the unsaved-changes dialog", async () => {
    const router = createMemoryRouter([
      { path: "/quizzes/:quizId/questions", element: <QuizQuestionsPage /> },
    ], { initialEntries: [{
      pathname: "/quizzes/q1/questions",
      state: { pendingLibraryPrompt: { id: "q1", title: "Source Quiz", roadmapId: "roadmap-1", nodeId: "node-1" } },
    }] });
    render(<RouterProvider router={router} />);

    expect(await screen.findByText("Reuse this activity")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Keep only here" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add to library" })).toBeTruthy();
    expect(screen.queryByText("Discard unsaved changes?")).toBeNull();
  });

  it("keeps both discard actions legible and responsive", async () => {
    mount();
    await screen.findByRole("heading", { name: "Source Quiz" });
    fireEvent.click(screen.getByRole("button", { name: "Attach answer illustration" }));
    fireEvent.click(screen.getByRole("button", { name: "Back" }));

    const keep = await screen.findByRole("button", { name: "Keep editing" });
    const discard = screen.getByRole("button", { name: "Discard changes" });
    expect(keep.className).toContain("bg-[var(--surface)]");
    expect(discard.className).toContain("bg-danger-600");
    expect(discard.className).toContain("text-white");
    expect(discard.className).toContain("sm:w-auto");
    fireEvent.click(keep);
    expect(screen.queryByText("Discard unsaved changes?")).toBeNull();
    expect(screen.getByTestId("option-image").textContent).toBe("/storage/answer.png");

    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    fireEvent.click(await screen.findByRole("button", { name: "Discard changes" }));
    expect(await screen.findByText("Library returned")).toBeTruthy();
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
    fireEvent.click(screen.getByRole("button", { name: "Create new Quiz" }));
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

  it("creates and replaces only the contextual Draft Quiz, without creating a Library asset", async () => {
    vi.mocked(RoadmapService.getAssetUsage).mockResolvedValue({ result: [{ state: "PUBLISHED" }] } as never);
    const query = new URLSearchParams({
      returnTo: "/roadmap/edt/roadmap-1", editSource: "ROADMAP_DRAFT", draftRoadmapId: "roadmap-1",
      draftNodeId: "node-1", logicalActivityId: "activity-1", expectedAssetId: "q1",
      expectedCheckpointId: "checkpoint-1", expectedCheckpointSequence: "4",
    });
    mountAt(`/quizzes/q1/questions?${query.toString()}`);
    await screen.findByRole("heading", { name: "Source Quiz" });
    fireEvent.click(screen.getByRole("button", { name: "Attach answer illustration" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByRole("dialog", { name: "Create Quiz" });
    expect(screen.getByText(/already used by protected learning data/)).toBeTruthy();
    expect(screen.getByText(/only in this node of the current Draft/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Create new Quiz" }));

    await waitFor(() => expect(RoadmapService.createAndReplaceDraftQuiz).toHaveBeenCalledWith("roadmap-1", "activity-1", expect.objectContaining({
      expectedAssetId: "q1", expectedCheckpointId: "checkpoint-1", expectedCheckpointSequence: 4,
      expectedNodeId: "node-1",
      quiz: expect.objectContaining({ title: "Source Quiz (Copy)" }),
      questions: [expect.objectContaining({ options: [expect.objectContaining({ imageUrl: "/storage/answer.png" })] })],
    })));
    expect(ContentLibraryService.createQuizWithQuestions).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByTestId("location").textContent).toContain("/quizzes/q2/questions"));
    expect(screen.getByTestId("location").textContent).toContain("expectedAssetId=q2");
    expect(screen.queryByText("Discard unsaved changes?")).toBeNull();
  });

  it("keeps the Library copy behavior when the edit has no Draft origin", async () => {
    vi.mocked(RoadmapService.getAssetUsage).mockResolvedValue({ result: [{ state: "ALLOCATION_SHARED" }] } as never);
    mount();
    await screen.findByRole("heading", { name: "Source Quiz" });
    fireEvent.click(screen.getByRole("button", { name: "Attach answer illustration" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByRole("dialog", { name: "Create Quiz" });
    expect(screen.getByText(/saved to your Content Library/)).toBeTruthy();
    expect(screen.getByText(/will not replace any Quiz currently in use/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Create new Quiz" }));
    await waitFor(() => expect(ContentLibraryService.createQuizWithQuestions).toHaveBeenCalled());
    expect(RoadmapService.createAndReplaceDraftQuiz).not.toHaveBeenCalled();
  });

  it("offers a contextual copy when an existing attempt makes the Quiz immutable", async () => {
    vi.mocked(RoadmapService.getAssetUsage).mockResolvedValue({ result: [] } as never);
    vi.mocked(QuizService.saveContent).mockRejectedValue({ response: { data: { code: 1049, message: "Immutable" } } });
    mount();
    await screen.findByRole("heading", { name: "Source Quiz" });
    fireEvent.click(screen.getByRole("button", { name: "Attach answer illustration" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("dialog", { name: "Create Quiz" })).toBeTruthy();
    expect(ContentLibraryService.createQuizWithQuestions).not.toHaveBeenCalled();
  });

  it("keeps the Quiz edit and copy panel open when Draft replacement fails", async () => {
    vi.mocked(RoadmapService.getAssetUsage).mockResolvedValue({ result: [{ state: "PUBLISHED" }] } as never);
    vi.mocked(RoadmapService.createAndReplaceDraftQuiz).mockRejectedValue(new Error("Draft checkpoint changed"));
    const query = new URLSearchParams({
      returnTo: "/roadmap/edt/roadmap-1", editSource: "ROADMAP_DRAFT", draftRoadmapId: "roadmap-1",
      draftNodeId: "node-1", logicalActivityId: "activity-1", expectedAssetId: "q1",
      expectedCheckpointId: "checkpoint-1", expectedCheckpointSequence: "4",
    });
    mountAt(`/quizzes/q1/questions?${query.toString()}`);
    await screen.findByRole("heading", { name: "Source Quiz" });
    fireEvent.click(screen.getByRole("button", { name: "Attach answer illustration" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByRole("dialog", { name: "Create Quiz" });
    fireEvent.click(screen.getByRole("button", { name: "Create new Quiz" }));
    await waitFor(() => expect(RoadmapService.createAndReplaceDraftQuiz).toHaveBeenCalled());
    expect(screen.getByRole("dialog", { name: "Create Quiz" })).toBeTruthy();
    expect(screen.getByTestId("option-image").textContent).toBe("/storage/answer.png");
  });
});
