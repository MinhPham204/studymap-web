import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ClassAllocations from "./ClassAllocations";
import { allocationService, type Allocation, type Version } from "./allocation.service";
import { classroomService } from "./class.service";

vi.mock("./allocation.service", () => ({
  contentKey: (c: { kind: string; contentId: string }) => `${c.kind}:${c.contentId}`,
  allocationService: Object.fromEntries(["list", "sources", "versions", "publish", "create", "schedule", "switchVersion", "retry", "startQuiz", "quizResults", "submitQuiz", "assignment", "submissions", "submission", "submitAssignment", "grade"].map(k => [k, vi.fn()])),
}));
vi.mock("./class.service", () => ({ classroomService: { groups: vi.fn() }, classError: (e: Error) => e.message }));
vi.mock("../../service/storage.service", () => ({ storageService: { upload: vi.fn() } }));

const quiz = { kind: "QUIZ" as const, contentId: "q1", nodeId: "n1", title: "Java quiz" };
const v1: Version = { versionId: "version-one", roadmapId: "r1", name: "Java", publishedAt: "2026-10-01T00:00:00Z", contents: [quiz] };
const v2: Version = { ...v1, versionId: "version-two", publishedAt: "2026-10-02T00:00:00Z" };
const a: Allocation = {
  allocationId: "a1", classId: "c1", roadmapId: "r1", versionId: v1.versionId, groupId: null, name: "Java",
  contents: [quiz], completionRequirements: "Học bài Java", revision: 0, started: true, overdue: true,
  schedule: { startsAt: "2026-10-01T00:00:00Z", deadline: "2026-10-02T00:00:00Z", nodeDeadlines: { n1: "2026-10-03T00:00:00Z" } },
  nodes: [{ nodeId: "n1", label: "Java basics", content: "<p>Published content</p>" }],
};
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(allocationService.list).mockResolvedValue([a]);
  vi.mocked(allocationService.sources).mockResolvedValue([{ roadmapId: "r1", name: "Java", contents: [quiz] }, { roadmapId: "r2", name: "Python", contents: [] }]);
  vi.mocked(allocationService.versions).mockResolvedValue([v2, v1]);
  vi.mocked(classroomService.groups).mockResolvedValue([{ groupId: "g1", classId: "c1", name: "Team One", members: [], createdAt: "", updatedAt: "" }]);
});
afterEach(cleanup);

describe("class allocations", () => {
  it("shows pinned content and effective deadlines without automatically switching", async () => {
    render(<ClassAllocations classId="c1" owner />);
    await screen.findByRole("heading", { name: "Java" });
    expect(screen.queryByText("Published content")).toBeNull();
    expect(screen.getByRole("link", { name: "Mở roadmap" }).getAttribute("href")).toBe("/roadmap/r1?classId=c1&allocationId=a1&legacyAllocation=true");
    expect(allocationService.switchVersion).not.toHaveBeenCalled();
    expect(screen.getByText(/Đã qua hạn chung/)).toBeTruthy();
  });

  it("keeps student controls scoped to their allocation", async () => {
    vi.mocked(allocationService.startQuiz).mockResolvedValue({ attemptId: "attempt-a", attemptStatus: "IN_PROGRESS", questions: [{ id: "question", questionText: "Java?", questionType: "MULTIPLE_CHOICE", options: [{ id: "correct", optionText: "Yes" }] }] });
    vi.mocked(allocationService.submitQuiz).mockResolvedValue({ id: "attempt-a", score: 100 });
    vi.mocked(allocationService.quizResults).mockResolvedValue([{ id: "attempt-a", score: 100, submittedAt: "2026-10-29T00:00:00Z", late: true }]);
    render(<ClassAllocations classId="c1" owner={false} />);
    await screen.findByRole("link", { name: "Mở roadmap" });
    expect(screen.queryByRole("button", { name: "Bắt đầu / tiếp tục quiz" })).toBeNull();
    expect(allocationService.startQuiz).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Giao roadmap" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Sửa lịch học" })).toBeNull();
  });

  it("creates a group allocation using selected published content", async () => {
    vi.mocked(allocationService.create).mockResolvedValue({ ...a, allocationId: "a2", name: "Second assignment", groupId: "g1" });
    render(<ClassAllocations classId="c1" owner />);
    fireEvent.click(await screen.findByRole("button", { name: "Giao roadmap" }));
    fireEvent.change(await screen.findByLabelText("Roadmap"), { target: { value: "r1" } });
    await screen.findAllByRole("option", { name: /version-/ });
    fireEvent.change(screen.getByLabelText("Phiên bản xuất bản"), { target: { value: v1.versionId } });
    fireEvent.change(screen.getByLabelText("Đối tượng"), { target: { value: "g1" } });
    fireEvent.change(screen.getByLabelText("Yêu cầu hoàn thành"), { target: { value: "Read Java" } });
    fireEvent.click(screen.getByRole("button", { name: "Giao nội dung" }));
    await screen.findByRole("heading", { name: "Second assignment" });
    expect(allocationService.create).toHaveBeenCalledWith("c1", expect.objectContaining({ roadmapId: "r1", versionId: v1.versionId, groupId: "g1", contentKeys: ["QUIZ:q1"], completionRequirements: "Read Java" }));
  });

  it("requires approval before publication and preserves the form on server failure", async () => {
    vi.mocked(allocationService.publish).mockRejectedValue(new Error("Invalid source content"));
    render(<ClassAllocations classId="c1" owner />);
    fireEvent.click(await screen.findByRole("button", { name: "Giao roadmap" }));
    fireEvent.change(await screen.findByLabelText("Roadmap"), { target: { value: "r1" } });
    const publish = await screen.findByRole("button", { name: "Duyệt và xuất bản snapshot" });
    expect((publish as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("checkbox", { name: /Tôi đã kiểm tra/ }));
    fireEvent.click(publish);
    await screen.findByText("Invalid source content");
    expect((screen.getByLabelText("Roadmap") as HTMLSelectElement).value).toBe("r1");
  });

  it("switches versions only after explicit confirmation", async () => {
    vi.mocked(allocationService.switchVersion).mockResolvedValue({ ...a, versionId: v2.versionId, revision: 1 });
    render(<ClassAllocations classId="c1" owner />);
    fireEvent.click(await screen.findByRole("button", { name: "Chuyển phiên bản" }));
    await screen.findByRole("option", { name: /version-/ });
    fireEvent.change(screen.getByLabelText("Phiên bản mới"), { target: { value: v2.versionId } });
    expect(allocationService.switchVersion).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận chuyển phiên bản" }));
    await screen.findByText(/Phiên bản version-/);
    expect(allocationService.switchVersion).toHaveBeenCalledWith(a, v2, ["QUIZ:q1"]);
  });

  it("removes node and allocation deadlines and keeps edits when saving fails", async () => {
    vi.mocked(allocationService.schedule).mockRejectedValueOnce(new Error("Conflict: reload before saving"))
      .mockResolvedValue({ ...a, revision: 1, schedule: { ...a.schedule, deadline: null, nodeDeadlines: {} } });
    render(<ClassAllocations classId="c1" owner />);
    fireEvent.click(await screen.findByRole("button", { name: "Sửa lịch học" }));
    fireEvent.change(screen.getByLabelText("Hạn chung"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Hạn: Java basics"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu lịch học" }));
    await screen.findByText("Conflict: reload before saving");
    expect((screen.getByLabelText("Hạn chung") as HTMLInputElement).value).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Lưu lịch học" }));
    await screen.findByRole("button", { name: "Sửa lịch học" });
    expect(allocationService.schedule).toHaveBeenLastCalledWith(a, { startsAt: new Date(a.schedule.startsAt).toISOString(), deadline: null, nodeDeadlines: {} });
  });

  it("isolates two allocations of the same roadmap in the learner UI", async () => {
    vi.mocked(allocationService.list).mockResolvedValue([a, { ...a, allocationId: "a2", name: "Java second" }]);
    vi.mocked(allocationService.quizResults).mockResolvedValue([]);
    render(<ClassAllocations classId="c1" owner={false} />);
    const second = (await screen.findByRole("heading", { name: "Java second" })).closest("article")!;
    expect(within(second).getByRole("link", { name: "Mở roadmap" }).getAttribute("href")).toBe("/roadmap/r1?classId=c1&allocationId=a2&legacyAllocation=true");
    expect(allocationService.quizResults).not.toHaveBeenCalled();
  });

  it("does not expose learning actions before the start date", async () => {
    vi.mocked(allocationService.list).mockResolvedValue([{ ...a, started: false, nodes: [] }]);
    render(<ClassAllocations classId="c1" owner={false} />);
    await screen.findByText("Chưa đến ngày bắt đầu.");
    expect(screen.queryByRole("button", { name: "Bắt đầu / tiếp tục quiz" })).toBeNull();
    expect(screen.queryByText("Published content")).toBeNull();
  });
});
