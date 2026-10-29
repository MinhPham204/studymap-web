import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import ContentView from "./ContentView";
import { RoadmapService } from "../../../../../service/roadmap.service";
import { QuizService } from "../../../../../service/quiz.service";

vi.mock("../../../../../store/hooks", () => ({
  useAppSelector: (selector: (state: unknown) => unknown) => selector({
    roadmap: { view: { roadmapId: "roadmap-1" } },
    auth: { user: { profile: { role: "STUDENT" } } },
  }),
}));
vi.mock("../../../hooks/useComments", () => ({ default: () => ({
  getCommentsForNode: () => [], isNodeCommentsLoading: () => false,
  openNodeComments: vi.fn(), addNodeComment: vi.fn(), toggleNodeReaction: vi.fn(),
}) }));
vi.mock("../../../../../service/roadmap.service", () => ({ RoadmapService: { updateNodeTracking: vi.fn() } }));
vi.mock("../../../../../service/quiz.service", () => ({ QuizService: {
  getQuizzesByNodeId: vi.fn(), getActiveQuizAttempt: vi.fn(), getStudentAttemptsForQuiz: vi.fn(), getQuizAttempts: vi.fn(),
} }));
vi.mock("../../quizz/CreateQuizModal", () => ({ CreateQuizModal: () => null }));
vi.mock("./AIChatPanel", () => ({ default: () => null }));
vi.mock("../../../../../components/Comments/NodeCommentSection", () => ({ default: () => null }));

function CurrentLocation() {
  return <output aria-label="Current route">{useLocation().pathname + useLocation().search}</output>;
}

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("read-only published roadmap history", () => {
  it("hides progress and new-activity controls and resumes the exact saved attempt", async () => {
    vi.mocked(QuizService.getQuizzesByNodeId).mockResolvedValue({ code: 1000, result: [{
      id: "quiz-1", title: "Version one quiz", teacherId: "teacher-1", visible: true,
      questionCount: 1, statusTakeQuiz: "START",
    }] } as never);
    vi.mocked(QuizService.getActiveQuizAttempt).mockResolvedValue({ code: 1000, result: {
      mode: "CONTINUE", QuizAttemptStatus: { attemptId: "attempt-v1" },
    } } as never);

    render(<MemoryRouter initialEntries={["/roadmap/roadmap-1?allocationId=allocation-1&roadmapVersionId=version-1"]}>
      <Routes>
        <Route path="/roadmap/:id" element={<><ContentView id="node-1" content="Study notes" setOpenContent={vi.fn()} nodeTitle="Node 1" historyReadOnly /><CurrentLocation /></>} />
        <Route path="/quizzes/:quizId/attempt" element={<CurrentLocation />} />
      </Routes>
    </MemoryRouter>);

    expect(screen.getByText(/previous Published version is read-only/i)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Learning status:/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Start" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Create Quiz" })).toBeNull();
    expect(RoadmapService.updateNodeTracking).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "View existing quiz attempts" }));
    fireEvent.click(await screen.findByRole("button", { name: "Continue saved attempt" }));
    await waitFor(() => expect(screen.getByLabelText("Current route").textContent)
      .toBe("/quizzes/quiz-1/attempt?allocationId=allocation-1&attemptId=attempt-v1"));
    expect(QuizService.getActiveQuizAttempt).toHaveBeenCalledWith("quiz-1", "allocation-1", "version-1");
  });

  it("does not start a new quiz from history when there is no active attempt", async () => {
    vi.mocked(QuizService.getQuizzesByNodeId).mockResolvedValue({ code: 1000, result: [{
      id: "quiz-1", title: "Version one quiz", teacherId: "teacher-1", visible: true,
      questionCount: 1, statusTakeQuiz: "START",
    }] } as never);
    vi.mocked(QuizService.getActiveQuizAttempt).mockRejectedValue(new Error("No active attempt"));

    render(<MemoryRouter initialEntries={["/roadmap/roadmap-1?allocationId=allocation-1&roadmapVersionId=version-1"]}>
      <Routes><Route path="/roadmap/:id" element={<ContentView id="node-1" content="Study notes" setOpenContent={vi.fn()} nodeTitle="Node 1" historyReadOnly />} /></Routes>
    </MemoryRouter>);

    fireEvent.click(screen.getByRole("button", { name: "View existing quiz attempts" }));
    expect(await screen.findByText("No in-progress attempt for this version")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Start" })).toBeNull();
    expect(QuizService.getActiveQuizAttempt).toHaveBeenCalledWith("quiz-1", "allocation-1", "version-1");
  });

  it("labels completed quiz attempts with their saved Published version", async () => {
    vi.mocked(QuizService.getQuizzesByNodeId).mockResolvedValue({ code: 1000, result: [{
      id: "quiz-1", title: "Version one quiz", teacherId: "teacher-1", visible: true,
      questionCount: 1, statusTakeQuiz: "START", userStatus: { hasAttempted: true, attemptsCount: 1 },
    }] } as never);
    vi.mocked(QuizService.getStudentAttemptsForQuiz).mockResolvedValue({ code: 1000, result: [{
      id: "attempt-result-v1", quizId: "quiz-1", score: 80, attemptNumber: 1,
      isPassed: true, roadmapVersionId: "version-1",
    }] } as never);

    render(<MemoryRouter initialEntries={["/roadmap/roadmap-1?allocationId=allocation-1&roadmapVersionId=version-1"]}>
      <Routes><Route path="/roadmap/:id" element={<ContentView id="node-1" content="Study notes" setOpenContent={vi.fn()} nodeTitle="Node 1" historyReadOnly />} /></Routes>
    </MemoryRouter>);

    fireEvent.click(screen.getByRole("button", { name: "View existing quiz attempts" }));
    fireEvent.click(await screen.findByRole("button", { name: /History/ }));
    expect(await screen.findByText("Published · sion-1")).toBeTruthy();
    expect(QuizService.getStudentAttemptsForQuiz).toHaveBeenCalledWith("quiz-1", "allocation-1");
  });
});
