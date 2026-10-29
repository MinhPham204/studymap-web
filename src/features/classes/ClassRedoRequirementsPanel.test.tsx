import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ClassRedoRequirementsPanel from "./ClassRedoRequirementsPanel";

const { getClass, placements, redoRequirements, requestRedo, published, activityResultHistory } = vi.hoisted(() => ({
  getClass: vi.fn(), placements: vi.fn(), redoRequirements: vi.fn(), requestRedo: vi.fn(), published: vi.fn(), activityResultHistory: vi.fn(),
}));
vi.mock("./class.service", () => ({
  classroomService: { get: getClass, placements, redoRequirements, requestRedo, activityResultHistory },
  classError: (error: unknown) => String(error),
}));
vi.mock("../../service/roadmap.service", () => ({ RoadmapService: { getCurrentPublishedRoadmap: published } }));

beforeEach(() => {
  vi.resetAllMocks();
  redoRequirements.mockResolvedValue([]);
  getClass.mockResolvedValue({ classId: "class-1", students: [{ userId: "student-1", displayName: "Student One" }] });
  placements.mockResolvedValue([]);
  published.mockResolvedValue({ result: { publishEventId: "event-2", attachments: [
    { logicalActivityId: "activity-1", assetType: "QUIZ", assetId: "quiz-2", scope: "NODE", nodeId: "node-1" },
    { logicalActivityId: "activity-flash", assetType: "FLASHCARD", assetId: "set-1", scope: "ROADMAP" },
  ], lastPublishChanges: [{ type: "ACTIVITY_UPDATED", logicalId: "activity-1" }] } });
  requestRedo.mockResolvedValue([]);
  activityResultHistory.mockResolvedValue([]);
});
afterEach(cleanup);

describe("ClassRedoRequirementsPanel", () => {
  it("lets a teacher request redo for a changed quiz and selected student", async () => {
    render(<ClassRedoRequirementsPanel classId="class-1" allocationId="allocation-1" roadmapId="roadmap-1" audience="teacher" />);
    fireEvent.change(await screen.findByLabelText("Quiz/Assignment"), { target: { value: "Published roadmap:activity-1" } });
    fireEvent.change(screen.getByLabelText("Học sinh"), { target: { value: "student-1" } });
    fireEvent.change(screen.getByLabelText("Lý do"), { target: { value: "Đáp án đã được cập nhật" } });
    fireEvent.click(screen.getByRole("button", { name: "Gửi yêu cầu làm lại" }));
    await waitFor(() => expect(requestRedo).toHaveBeenCalledWith("class-1", "allocation-1", {
      logicalActivityId: "activity-1", changeEventId: "event-2", assetId: "quiz-2", assetType: "QUIZ",
      studentIds: ["student-1"], reason: "Đáp án đã được cập nhật",
    }));
  });

  it("does not offer unchanged attachments or flashcards as redo targets", async () => {
    render(<ClassRedoRequirementsPanel classId="class-1" allocationId="allocation-1" roadmapId="roadmap-1" audience="teacher" />);
    const select = await screen.findByLabelText("Quiz/Assignment") as HTMLSelectElement;
    expect(select.options).toHaveLength(2);
    expect(select.options[1].textContent).toContain("QUIZ");
    expect(select.textContent).not.toContain("FLASHCARD");
  });

  it("shows old and new result rounds together for the same activity", async () => {
    redoRequirements.mockResolvedValue([{ id: "redo-1", logicalActivityId: "activity-1", assetType: "QUIZ", studentId: "student-1", status: "PENDING", reason: "Updated questions", notificationStatus: "SENT" }]);
    activityResultHistory.mockResolvedValue([
      { resultId: "attempt-old", assetType: "QUIZ", assetId: "quiz-old", title: "Old quiz", status: "SUBMITTED", score: "7", round: 1, recordedAt: "2026-10-01T10:00:00Z" },
      { resultId: "attempt-new", assetType: "QUIZ", assetId: "quiz-new", title: "Updated quiz", status: "SUBMITTED", score: "9", round: 2, recordedAt: "2026-10-02T10:00:00Z" },
    ]);
    render(<ClassRedoRequirementsPanel classId="class-1" allocationId="allocation-1" roadmapId="roadmap-1" audience="student" />);
    expect(await screen.findByText(/Đã làm trước cập nhật · Cần làm lại/)).toBeTruthy();
    expect(await screen.findByText(/Old quiz/)).toBeTruthy();
    expect(await screen.findByText(/Updated quiz/)).toBeTruthy();
  });
});
