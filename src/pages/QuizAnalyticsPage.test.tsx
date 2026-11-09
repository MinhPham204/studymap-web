import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import QuizAnalyticsPage from "./QuizAnalyticsPage";
import { QuizService } from "../service/quiz.service";
import type { QuizAnalytics } from "../types/dto/quiz";

vi.mock("../service/quiz.service", () => ({ QuizService: { getAnalytics: vi.fn() } }));

function analytics(overrides: Partial<QuizAnalytics> = {}): QuizAnalytics {
  return {
    quizId: "quiz-1",
    quizTitle: "Java basics",
    scope: { allocationId: "alloc-A", classId: "class-AAAAAA" },
    rule: { studentScore: "LATEST_SUBMITTED_ATTEMPT", questionStats: "ALL_SUBMITTED_ATTEMPTS" },
    studentCount: 2,
    submittedAttemptCount: 3,
    averageScore: 70,
    students: [
      { studentId: "s1", studentName: "Student One", score: 80, attemptNumber: 2, submittedAt: "2026-11-01T08:05:00" },
      { studentId: "s2", studentName: "Student Two", score: 60, attemptNumber: 1, submittedAt: "2026-11-01T08:02:00" },
    ],
    questions: [
      { questionId: "q1", variant: 1, questionText: "What is a JVM?", questionType: "SHORT_ANSWER", attempts: 3, wrong: 2, wrongRate: 0.6667 },
      { questionId: "q2", variant: 2, questionText: "Reworded question", questionType: "SHORT_ANSWER", attempts: 1, wrong: 0, wrongRate: 0 },
    ],
    availableScopes: [
      { allocationId: null, classId: null, submittedAttempts: 1 },
      { allocationId: "alloc-A", classId: "class-AAAAAA", submittedAttempts: 3 },
      { allocationId: "alloc-B", classId: "class-BBBBBB", submittedAttempts: 5 },
    ],
    ...overrides,
  };
}

function Search() {
  return <output aria-label="Search">{useLocation().search}</output>;
}

function open(path = "/quizzes/quiz-1/analytics?allocationId=alloc-A") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/quizzes/:quizId/analytics"
          element={
            <>
              <QuizAnalyticsPage />
              <Search />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.mocked(QuizService.getAnalytics).mockResolvedValue({ code: 1000, result: analytics() } as never);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("quiz analytics page", () => {
  it("asks the server for the allocation in the address and shows the denominators", async () => {
    open();

    expect(await screen.findByText("Java basics")).toBeTruthy();
    expect(QuizService.getAnalytics).toHaveBeenCalledWith("quiz-1", "alloc-A");
    expect(screen.getByText(/3 submitted attempts/)).toBeTruthy();
    expect(screen.getByText("Students who submitted")).toBeTruthy();
    expect(screen.getByText(/Across 2 students/)).toBeTruthy();
    expect(screen.getByText("Average score").closest("div")?.parentElement?.textContent).toContain("70%");
    expect(screen.getByText(/2 of 3 attempts wrong or blank/)).toBeTruthy();
    expect(screen.getByText(/Students who have not submitted are not\s+counted as 0/)).toBeTruthy();
  });

  it("marks a question whose content changed between attempts as a separate version", async () => {
    open();
    await screen.findByText("Java basics");
    expect(screen.getByText("Version 2")).toBeTruthy();
    expect(screen.getByText("Reworded question", { exact: false })).toBeTruthy();
  });

  it("never shows pass/fail wording", async () => {
    open();
    await screen.findByText("Java basics");
    expect(screen.queryByText(/passed|failed|pass rate|pass threshold/i)).toBeNull();
  });

  it("reloads with the chosen scope and keeps the address in step", async () => {
    open();
    await screen.findByText("Java basics");
    const picker = screen.getByLabelText("Scope") as HTMLSelectElement;
    expect(picker.value).toBe("alloc-A");

    fireEvent.change(picker, { target: { value: "alloc-B" } });
    await waitFor(() => expect(QuizService.getAnalytics).toHaveBeenLastCalledWith("quiz-1", "alloc-B"));
    expect(screen.getByLabelText("Search").textContent).toContain("allocationId=alloc-B");

    fireEvent.change(screen.getByLabelText("Scope"), { target: { value: "" } });
    await waitFor(() => expect(QuizService.getAnalytics).toHaveBeenLastCalledWith("quiz-1", undefined));
    expect(screen.getByLabelText("Search").textContent).not.toContain("allocationId");
  });

  it("shows an explicit empty state instead of zeros when nobody has submitted", async () => {
    vi.mocked(QuizService.getAnalytics).mockResolvedValue({
      code: 1000,
      result: analytics({ studentCount: 0, submittedAttemptCount: 0, averageScore: null, students: [], questions: [] }),
    } as never);
    open();

    expect(await screen.findByText("No submitted attempts in this scope")).toBeTruthy();
    expect(screen.getByText(/not counted as 0/)).toBeTruthy();
    expect(screen.queryByText("Average score")).toBeNull();
  });

  it("shows the server's reason and no numbers when access is refused", async () => {
    vi.mocked(QuizService.getAnalytics).mockRejectedValue({ code: 1004, message: "You cannot access this roadmap" });
    open();

    expect((await screen.findByRole("alert")).textContent).toContain("cannot access");
    expect(screen.queryByText("Students who submitted")).toBeNull();
  });
});
