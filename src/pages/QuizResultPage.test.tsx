import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { QuizService } from "../service/quiz.service";
import { useAuthenticatedImage } from "../features/learning/hooks/useAuthenticatedImage";
import QuizResultPage from "./QuizResultPage";

vi.mock("../service/quiz.service", () => ({
  QuizService: { getResultById: vi.fn() },
}));

vi.mock("../features/learning/hooks/useAuthenticatedImage", () => ({
  useAuthenticatedImage: vi.fn((sourceUrl: string | undefined) => sourceUrl
    ? { sourceUrl, status: "loaded", objectUrl: `blob:${sourceUrl}` }
    : { sourceUrl: undefined, status: "idle" }),
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function renderResult() {
  return render(
    <MemoryRouter initialEntries={["/quiz/quiz-1/result/result-1"]}>
      <Routes>
        <Route path="/quiz/:quizId/result/:resultId" element={<QuizResultPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

function RouteProbe(){const location=useLocation();return <output aria-label="Current route">{location.pathname}{location.search}|{JSON.stringify(location.state)}</output>;}

const result = {
  id: "result-1",
  studentId: "student-1",
  quizId: "quiz-1",
  completionTime: "00:30",
  attemptNumber: 1,
  score: 100,
  isPassed: true,
  quizTitle: "PLC quiz",
  answers: [],
};

describe("QuizResultPage roadmap version identity", () => {
  it("shows the Published version attached to a quiz result", async () => {
    vi.mocked(QuizService.getResultById).mockResolvedValue({
      ...result,
      allocationId: "allocation-1",
      roadmapVersionId: "published-version-123456",
    });

    renderResult();

    expect(await screen.findByText("Published · 123456")).toBeTruthy();
  });

  it("identifies legacy allocation results whose version is unknown", async () => {
    vi.mocked(QuizService.getResultById).mockResolvedValue({
      ...result,
      allocationId: "allocation-1",
      roadmapVersionId: null,
    });

    renderResult();

    expect(await screen.findByText("Version unknown (legacy)")).toBeTruthy();
  });

  it("retakes in the same allocation and logical activity, then returns to the original workspace", async () => {
    vi.mocked(QuizService.getResultById).mockResolvedValue({
      ...result,
      allocationId: "allocation-1",
      logicalActivityId: "logical-1",
    });
    render(
      <MemoryRouter initialEntries={[{ pathname: "/quizzes/quiz-1/results/result-1", search: "?allocationId=allocation-1&logicalActivityId=logical-1", state: { roadmapId: "roadmap-1", returnTo: "/roadmap/roadmap-1?allocationId=allocation-1&workspaceNodeId=node-1&workspaceSection=activities" } }]}>
        <RouteProbe />
        <Routes>
          <Route path="/quizzes/:quizId/results/:resultId" element={<QuizResultPage />} />
          <Route path="/quizzes/:quizId/attempt" element={<RouteProbe />} />
          <Route path="/roadmap/:roadmapId" element={<RouteProbe />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Retake quiz" }));
    expect(screen.getAllByLabelText("Current route").some((node) => node.textContent?.includes("/quizzes/quiz-1/attempt?allocationId=allocation-1&logicalActivityId=logical-1"))).toBe(true);
  });

  it("back navigation restores the exact workspace route from result history", async () => {
    vi.mocked(QuizService.getResultById).mockResolvedValue(result);
    const returnTo = "/roadmap/roadmap-1?allocationId=allocation-1&workspaceNodeId=node-1&workspaceSection=activities";
    render(
      <MemoryRouter initialEntries={[{ pathname: "/quizzes/quiz-1/results/result-1", state: { roadmapId: "roadmap-1", returnTo } }]}>
        <RouteProbe />
        <Routes>
          <Route path="/quizzes/:quizId/results/:resultId" element={<QuizResultPage />} />
          <Route path="/roadmap/:roadmapId" element={<RouteProbe />} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Go Back" }));
    expect(screen.getAllByLabelText("Current route").some((node) => node.textContent === `${returnTo}|null`)).toBe(true);
  });

  it("loads question and answer illustrations through authenticated storage using the attempt id", async () => {
    vi.mocked(useAuthenticatedImage).mockImplementation((sourceUrl: string | undefined) => sourceUrl
      ? { sourceUrl, status: "loaded", objectUrl: `blob:${sourceUrl}` }
      : { sourceUrl: undefined, status: "idle" });
    vi.mocked(QuizService.getResultById).mockResolvedValue({
      ...result,
      answers: [{
        id: "answer-1", questionId: "question-1", questionText: "Identify the diagram", userAnswer: "Option A",
        isCorrect: false, correctAnswer: "Option B", questionImageUrl: "/file/question-image/access",
        userAnswerImageUrl: "/file/option-a/access", correctAnswerImageUrl: "/file/option-b/access",
      }],
    });

    renderResult();

    expect(await screen.findByRole("img", { name: "Question 1 illustration" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "Your answer to question 1 illustration" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "Correct answer to question 1 illustration" })).toBeTruthy();
    expect(vi.mocked(useAuthenticatedImage)).toHaveBeenCalledWith("/file/question-image/access", "result-1");
    expect(vi.mocked(useAuthenticatedImage)).toHaveBeenCalledWith("/file/option-a/access", "result-1");
    expect(vi.mocked(useAuthenticatedImage)).toHaveBeenCalledWith("/file/option-b/access", "result-1");
  });
});
