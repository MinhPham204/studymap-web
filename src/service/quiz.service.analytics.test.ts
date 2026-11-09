import { beforeEach, describe, expect, it, vi } from "vitest";
import axiosInstance from "./axios-instance";
import { QuizService } from "./quiz.service";

vi.mock("./axios-instance", () => ({ default: { get: vi.fn() } }));

beforeEach(() => {
  vi.resetAllMocks();
});

describe("QuizService.getAnalytics", () => {
  it("asks for the self-study scope when no allocation is given, without an empty parameter", async () => {
    vi.mocked(axiosInstance.get).mockResolvedValue({ code: 1000, result: null });

    await QuizService.getAnalytics("quiz-1");
    await QuizService.getAnalytics("quiz-1", "");
    await QuizService.getAnalytics("quiz-1", null);

    expect(axiosInstance.get).toHaveBeenNthCalledWith(1, "/roadmap/api/v1/quizzes/quiz-1/analytics", undefined);
    expect(axiosInstance.get).toHaveBeenNthCalledWith(2, "/roadmap/api/v1/quizzes/quiz-1/analytics", undefined);
    expect(axiosInstance.get).toHaveBeenNthCalledWith(3, "/roadmap/api/v1/quizzes/quiz-1/analytics", undefined);
  });

  it("passes the allocation as a query parameter and encodes the quiz id", async () => {
    vi.mocked(axiosInstance.get).mockResolvedValue({ code: 1000, result: null });

    await QuizService.getAnalytics("quiz/1", "alloc-A");

    expect(axiosInstance.get).toHaveBeenCalledWith("/roadmap/api/v1/quizzes/quiz%2F1/analytics", {
      params: { allocationId: "alloc-A" },
    });
  });

  it("returns the response envelope untouched", async () => {
    const body = { code: 1000, result: { quizId: "quiz-1", studentCount: 2 } };
    vi.mocked(axiosInstance.get).mockResolvedValue(body);

    await expect(QuizService.getAnalytics("quiz-1", "alloc-A")).resolves.toBe(body);
  });
});
