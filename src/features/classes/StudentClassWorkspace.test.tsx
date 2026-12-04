import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import StudentClassWorkspace from "./StudentClassWorkspace";
import { classroomService, type ActivityResultHistoryItem, type AllocationActivity, type ClassRoadmapAllocation } from "./class.service";

vi.mock("./class.service", async importOriginal => {
  const actual = await importOriginal<typeof import("./class.service")>();
  return { ...actual, classroomService: { ...actual.classroomService } };
});

const allocation: ClassRoadmapAllocation = { allocationId: "allocation-1", classId: "class-1", roadmapId: "roadmap-1", assignedBy: "teacher-1", createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z" };
const assignment: AllocationActivity = { logicalActivityId: "activity-1", assetType: "ASSIGNMENT", assetId: "assignment-1", title: "Essay 1", required: true, effectiveDeadlineAt: "2026-01-10T00:00:00Z" };
const roadmapQuiz: AllocationActivity = { logicalActivityId: "quiz-activity-1", assetType: "QUIZ", assetId: "quiz-1", title: "Java Basics", required: true, effectiveDeadlineAt: "2026-01-10T00:00:00Z" };
const progress = { scope: "PERSONAL" as const, completed: 2, total: 5, calculatedAt: "2026-01-01T00:00:00Z" };

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function mount(section: "overview" | "deadlines" | "submissions" = "deadlines") {
  return render(<MemoryRouter><StudentClassWorkspace classId="class-1" section={section} progress={progress} progressLoading={false} progressError="" retryProgress={() => undefined} /></MemoryRouter>);
}

describe("StudentClassWorkspace", () => {
  it("keeps a late submission visible after its soft deadline", async () => {
    const history: ActivityResultHistoryItem = { resultId: "submission-1", assetType: "ASSIGNMENT", assetId: "assignment-1", title: "Essay 1", status: "GRADED", score: "88", round: 2, recordedAt: "2026-01-11T00:00:00Z" };
    vi.spyOn(classroomService, "allocations").mockResolvedValue([allocation]);
    vi.spyOn(classroomService, "learningItems").mockResolvedValue([assignment]);
    vi.spyOn(classroomService, "activityResultHistory").mockResolvedValue([history]);

    mount("deadlines");

    expect(await screen.findByText("Deadline của lớp")).toBeTruthy();
    expect(screen.getByText(/Bạn vẫn có thể học và nộp bài sau hạn/)).toBeTruthy();
    expect(screen.getByText(/Đã nộp muộn/)).toBeTruthy();
  });

  it("shows required assignments without a submission as missing", async () => {
    vi.spyOn(classroomService, "allocations").mockResolvedValue([allocation]);
    vi.spyOn(classroomService, "learningItems").mockResolvedValue([assignment]);
    vi.spyOn(classroomService, "activityResultHistory").mockResolvedValue([]);

    mount("deadlines");

    expect(await screen.findByText("Essay 1")).toBeTruthy();
    expect(screen.getAllByText("Chưa nộp").length).toBeGreaterThan(0);
    expect(screen.getByText("Quá hạn chưa nộp")).toBeTruthy();
  });

  it("opens a class roadmap quiz with its allocation activity identity", async () => {
    vi.spyOn(classroomService, "allocations").mockResolvedValue([allocation]);
    vi.spyOn(classroomService, "learningItems").mockResolvedValue([roadmapQuiz]);
    vi.spyOn(classroomService, "activityResultHistory").mockResolvedValue([]);

    mount("deadlines");

    const link = await screen.findByRole("link", { name: "Làm quiz" });
    expect(link.getAttribute("href")).toBe("/quizzes/quiz-1/attempt?allocationId=allocation-1&logicalActivityId=quiz-activity-1");
  });
});
