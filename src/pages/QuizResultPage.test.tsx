import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QuizService } from "../service/quiz.service";
import QuizResultPage from "./QuizResultPage";

vi.mock("../service/quiz.service", () => ({
  QuizService: { getResultById: vi.fn() },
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
});
