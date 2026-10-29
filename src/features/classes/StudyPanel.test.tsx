import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import StudyPanel from "./StudyPanel";
import { studyService, type Evidence, type Progress, type StudyPlan } from "./study.service";
import type { Allocation } from "./allocation.service";
import { classroomService } from "./class.service";

const heartbeat = vi.hoisted(() => ({ evidence: undefined as ((e: Evidence) => void) | undefined }));
vi.mock("./study.service", () => ({ studyContext: () => "study-context", studyService: { plan: vi.fn(), save: vi.fn(), progress: vi.fn(), confirm: vi.fn() } }));
vi.mock("./class.service", () => ({ classroomService: { get: vi.fn() }, classError: (e: Error) => e.message }));
vi.mock("./useStudyHeartbeat", () => ({ default: (_a: unknown, _key: unknown, _active: unknown, onEvidence: (e: Evidence) => void) => { heartbeat.evidence = onEvidence; return vi.fn(); } }));
const allocation: Allocation = { allocationId: "a1", classId: "c1", roadmapId: "r1", versionId: "v1", name: "Java", groupId: null, contents: [], completionRequirements: "Read", revision: 0, started: true, overdue: false,
  schedule: { startsAt: "2026-01-01T00:00:00Z", deadline: null, nodeDeadlines: {} }, nodes: [{ nodeId: "n1", label: "Lesson", content: "<p>Actual lesson</p>" }] };
const plan: StudyPlan = { id: "a1:v1", configured: true, revision: 0, activities: [{ key: "LESSON:n1", kind: "DOCUMENT", nodeId: "n1", title: "Lesson", url: null, required: true, durationSeconds: 0, quizIds: [] }] };
const progress: Progress = { studentId: "s1", configured: true, totalNodes: 1, completedNodes: 0, percent: 0, activeMillis: 0, lastActiveAt: null, nodes: [], activities: [] };
const evidence: Evidence = { openedAt: "2026-01-01T00:00:00Z", confirmedAt: null, readingMillis: 0, coveredSeconds: 0, satisfied: false };
beforeEach(() => {
  vi.resetAllMocks(); heartbeat.evidence = undefined;
  vi.mocked(studyService.plan).mockResolvedValue(plan); vi.mocked(studyService.progress).mockResolvedValue(progress);
  vi.mocked(classroomService.get).mockResolvedValue({ classId: "c1", ownerId: "t1", owner: true, name: "Class", description: "", studentCount: 1, createdAt: "", updatedAt: "", students: [{ userId: "s1", displayName: "Student One", joinedAt: "" }] });
});
afterEach(cleanup);
describe("scoped learning evidence UI", () => {
  it("lets the owner attach roadmap-level quiz and flashcards before saving required activities", async () => {
    const contents = [
      { kind: "QUIZ" as const, contentId: "q1", nodeId: null, title: "Roadmap quiz" },
      { kind: "FLASHCARD" as const, contentId: "f1", nodeId: null, title: "Roadmap cards" },
    ];
    const activities = contents.map(c => ({ key: `${c.kind}:${c.contentId}`, kind: c.kind,
      nodeId: null, title: c.title, url: null, required: true, durationSeconds: 0, quizIds: [] }));
    vi.mocked(studyService.plan).mockResolvedValue({ ...plan, activities });
    vi.mocked(studyService.save).mockImplementation(async (_allocation, saved) => saved);
    render(<StudyPanel allocation={{ ...allocation, contents }} owner />);
    fireEvent.click(screen.getByRole("button", { name: "Yêu cầu & tiến độ học" }));
    fireEvent.click(await screen.findByRole("button", { name: "Cấu hình hoạt động bắt buộc" }));
    fireEvent.change(screen.getByLabelText("Bài học cho Roadmap quiz"), { target: { value: "n1" } });
    fireEvent.change(screen.getByLabelText("Bài học cho Roadmap cards"), { target: { value: "n1" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu yêu cầu học" }));
    await waitFor(() => expect(studyService.save).toHaveBeenCalledWith({ ...allocation, contents }, {
      ...plan, activities: activities.map(a => ({ ...a, nodeId: "n1" })),
    }));
  });
  it("keeps confirmation disabled until server evidence reaches 30 seconds", async () => {
    vi.mocked(studyService.confirm).mockResolvedValue({ ...evidence, readingMillis: 30000, satisfied: true, confirmedAt: "2026-01-01T00:00:30Z" });
    render(<StudyPanel allocation={allocation} owner={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Yêu cầu & tiến độ học" }));
    fireEvent.click(await screen.findByRole("button", { name: "Đọc: Lesson" }));
    expect(screen.getByText("Actual lesson")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Tôi đã học xong tài liệu" }) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => heartbeat.evidence?.({ ...evidence, readingMillis: 29999 }));
    expect((screen.getByRole("button", { name: "Tôi đã học xong tài liệu" }) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => heartbeat.evidence?.({ ...evidence, readingMillis: 30000 }));
    fireEvent.click(screen.getByRole("button", { name: "Tôi đã học xong tài liệu" }));
    await screen.findByRole("button", { name: "Đã xác nhận học xong" });
    expect(studyService.confirm).toHaveBeenCalledWith(allocation, "LESSON:n1");
  });
  it("preserves reader evidence and reports a failed confirmation without claiming completion", async () => {
    vi.mocked(studyService.confirm).mockRejectedValue(new Error("Server rejected stale evidence"));
    render(<StudyPanel allocation={allocation} owner={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Yêu cầu & tiến độ học" }));
    fireEvent.click(await screen.findByRole("button", { name: "Đọc: Lesson" }));
    await act(async () => heartbeat.evidence?.({ ...evidence, readingMillis: 30000 }));
    fireEvent.click(screen.getByRole("button", { name: "Tôi đã học xong tài liệu" }));
    await screen.findByText("Server rejected stale evidence");
    expect(screen.queryByText("Đã xác nhận học xong")).toBeNull();
    expect(screen.queryByRole("button", { name: "Cấu hình hoạt động bắt buộc" })).toBeNull();
  });
  it("lets only the owner change activity requirements and keeps failed edits", async () => {
    vi.mocked(studyService.save).mockRejectedValue(new Error("Conflict"));
    render(<StudyPanel allocation={allocation} owner />);
    fireEvent.click(screen.getByRole("button", { name: "Yêu cầu & tiến độ học" }));
    fireEvent.click(await screen.findByRole("button", { name: "Cấu hình hoạt động bắt buộc" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Bắt buộc: Lesson" }));
    fireEvent.click(screen.getByRole("button", { name: "Lưu yêu cầu học" }));
    await screen.findByText("Conflict");
    expect((screen.getByRole("checkbox", { name: "Bắt buộc: Lesson" }) as HTMLInputElement).checked).toBe(false);
    expect(studyService.save).toHaveBeenCalledWith(allocation, { ...plan, activities: [{ ...plan.activities[0], required: false }] });
  });
  it("loads another student's progress only through the owner's explicit selection", async () => {
    render(<StudyPanel allocation={allocation} owner />);
    fireEvent.click(screen.getByRole("button", { name: "Yêu cầu & tiến độ học" }));
    fireEvent.change(await screen.findByLabelText("Xem tiến độ học sinh"), { target: { value: "s1" } });
    await waitFor(() => expect(studyService.progress).toHaveBeenCalledWith(allocation, "s1"));
  });
});
