import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ClassDashboard from "./ClassDashboard";
import { dashboardService, type ClassReport } from "./dashboard.service";
import { classroomService } from "./class.service";
vi.mock("./dashboard.service", () => ({ dashboardService: { report: vi.fn(), compare: vi.fn(), export: vi.fn() } }));
vi.mock("./class.service", () => ({ classroomService: { list: vi.fn() }, classError: (e: Error) => e.message }));
const report: ClassReport = { classId: "c1", className: "Java A", scope: "CLASS", window: "ALL_TIME", generatedAt: "2026-11-01T00:00:00Z", rosterSize: 2, progressDenominator: 2, quizContributors: 1, averageProgress: 50, averageQuizScore: 80, sources: [{ allocationId: "a1", roadmapId: "r1", versionId: "v1", groupId: null }],
  students: [{ studentId: "s1", displayName: "Student One", joinedAt: "", totalNodes: 1, completedNodes: 1, progressPercent: 100, averageQuizScore: 80, activeMillis: 30000, lastActiveAt: null, inactive: false, allocations: [] }, { studentId: "s2", displayName: "Student Two", joinedAt: "", totalNodes: 1, completedNodes: 0, progressPercent: 0, averageQuizScore: null, activeMillis: 0, lastActiveAt: null, inactive: true, allocations: [] }],
  assessments: [{ allocationId: "a1", versionId: "v1", activityKey: "ASSIGNMENT:x", title: "Homework", kind: "ASSIGNMENT", submittedStudents: 1, scoredStudents: 0, pendingStudents: 1, averageScore: null }], questions: [] };
beforeEach(() => {
  vi.resetAllMocks(); vi.mocked(dashboardService.report).mockResolvedValue(report);
  vi.mocked(classroomService.list).mockResolvedValue([{ classId: "c2", name: "Java B", ownerId: "t1", owner: true, description: "", studentCount: 1, createdAt: "", updatedAt: "" }]);
});
afterEach(cleanup);
describe("class dashboard", () => {
  it("shows score and progress denominators separately and preserves pending as no score", async () => {
    render(<ClassDashboard classId="c1" owner />); fireEvent.click(screen.getByRole("button", { name: "Dashboard học tập" }));
    await screen.findByRole("heading", { name: "Java A · Toàn lớp" });
    expect(screen.getByText("Mẫu số tiến độ: 2 học sinh")).toBeTruthy();
    expect(screen.getByText(/HIGHEST · 1 người/)).toBeTruthy(); expect(screen.getByText(/Homework.*Chưa có điểm.*Chờ chấm 1/)).toBeTruthy();
    expect(screen.getByText("Ngừng hoạt động ≥7 ngày")).toBeTruthy();
  });
  it("keeps student controls private and never requests the teacher's class list", async () => {
    vi.mocked(dashboardService.report).mockResolvedValue({ ...report, scope: "SELF", rosterSize: 1, students: [report.students[0]], questions: [] });
    render(<ClassDashboard classId="c1" owner={false} />); fireEvent.click(screen.getByRole("button", { name: "Dashboard học tập" }));
    await screen.findByText("Student One"); expect(screen.queryByText("Student Two")).toBeNull();
    expect(screen.queryByRole("button", { name: "Xuất CSV" })).toBeNull(); expect(screen.queryByText("Lớp so sánh")).toBeNull(); expect(classroomService.list).not.toHaveBeenCalled();
  });
  it("compares two explicitly selected owned classes without merging versions", async () => {
    vi.mocked(dashboardService.compare).mockResolvedValue({ left: report, right: { ...report, classId: "c2", className: "Java B", sources: [{ ...report.sources[0], versionId: "v2" }] } });
    render(<ClassDashboard classId="c1" owner />); fireEvent.click(screen.getByRole("button", { name: "Dashboard học tập" }));
    await screen.findByRole("option", { name: "Java B" }); fireEvent.change(screen.getByLabelText("Lớp so sánh"), { target: { value: "c2" } });
    fireEvent.click(screen.getByRole("button", { name: "So sánh hai lớp" })); await screen.findByRole("heading", { name: "Java B · Toàn lớp" });
    expect(dashboardService.compare).toHaveBeenCalledWith("c1", "c2"); expect(screen.getByText(/version v2/)).toBeTruthy();
  });
  it("retries loading and reports an export failure while keeping the report", async () => {
    vi.mocked(dashboardService.report).mockRejectedValueOnce(new Error("Unavailable")); vi.mocked(dashboardService.export).mockRejectedValue(new Error("Export denied"));
    render(<ClassDashboard classId="c1" owner />); fireEvent.click(screen.getByRole("button", { name: "Dashboard học tập" })); await screen.findByText("Unavailable");
    fireEvent.click(screen.getByRole("button", { name: "Tải lại dashboard" })); await screen.findByText("Student One"); fireEvent.click(screen.getByRole("button", { name: "Xuất CSV" }));
    await screen.findByText("Export denied"); expect(screen.getByText("Student One")).toBeTruthy();
  });
});
