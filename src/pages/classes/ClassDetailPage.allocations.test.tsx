import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ClassDetailPage from "./ClassDetailPage";
import { classroomService } from "../../features/classes/class.service";
import { allocationService, type Allocation } from "../../features/classes/allocation.service";
import { RoadmapService } from "../../service/roadmap.service";

vi.mock("../../features/classes/class.service", () => ({ classroomService: { get: vi.fn(), allocations: vi.fn(), publishedAllocation: vi.fn() }, classError: (e: Error) => e.message }));
vi.mock("../../features/classes/allocation.service", () => ({ allocationService: { list: vi.fn() } }));
vi.mock("../../service/roadmap.service", () => ({ RoadmapService: { getMyRoadmap: vi.fn(), getCurrentPublishedRoadmap: vi.fn() } }));
vi.mock("../../features/classes/ClassDashboard", () => ({ default: () => null }));
vi.mock("../../features/classes/ClassLearningAlerts", () => ({ default: () => null }));
vi.mock("../../features/classes/ClassForm", () => ({ default: () => null }));
vi.mock("../../features/classes/ClassGroups", () => ({ default: () => null }));
vi.mock("../../features/classes/ClassAnnouncements", () => ({ default: () => null }));
vi.mock("../../features/classes/ClassActivityPlacementPanel", () => ({ default: () => null }));
vi.mock("../../features/classes/ClassRoadmapChangeHistory", () => ({ default: () => null }));
vi.mock("../../features/classes/ClassRedoRequirementsPanel", () => ({ default: () => null }));

const existing = { classId: "class-02", allocationId: "old-a", roadmapId: "r1", versionId: "v1", name: "Java cơ bản",
  completionRequirements: "Học Java", started: true, schedule: { startsAt: "2026-01-01T00:00:00Z", deadline: null, nodeDeadlines: {} } } as Allocation;
const route = () => render(<MemoryRouter initialEntries={["/classes/class-02"]}><Routes>
  <Route path="/classes/:classId" element={<ClassDetailPage />} />
</Routes></MemoryRouter>);
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(classroomService.get).mockResolvedValue({ classId: "class-02", name: "Class-02", owner: false, studentCount: 1, students: [] } as never);
  vi.mocked(classroomService.allocations).mockResolvedValue([]);
  vi.mocked(allocationService.list).mockResolvedValue([existing]);
});
afterEach(cleanup);

it("shows the student's existing assignment even when the current allocation list is empty", async () => {
  route();
  await screen.findByText("Java cơ bản");
  expect(screen.queryByText("No roadmaps assigned yet.")).toBeNull();
  expect(screen.getByRole("link", { name: "Open roadmap" }).getAttribute("href"))
    .toBe("/roadmap/r1?classId=class-02&allocationId=old-a&legacyAllocation=true");
  expect(allocationService.list).toHaveBeenCalledWith("class-02");
  expect(RoadmapService.getMyRoadmap).not.toHaveBeenCalled();
  expect(RoadmapService.getCurrentPublishedRoadmap).not.toHaveBeenCalled();
});

it("retains both allocation identities when the same roadmap is assigned through both paths", async () => {
  vi.mocked(classroomService.allocations).mockResolvedValue([{ allocationId: "new-a", classId: "class-02", roadmapId: "r1" }] as never);
  vi.mocked(classroomService.publishedAllocation).mockResolvedValue({ published: { name: "Java hiện hành" } } as never);
  route();
  await screen.findByText("Java hiện hành");
  expect(screen.getByText("Java cơ bản")).toBeTruthy();
  const links = screen.getAllByRole("link", { name: "Open roadmap" }).map(link => link.getAttribute("href"));
  expect(links).toContain("/roadmap/r1?classId=class-02&allocationId=new-a");
  expect(links).toContain("/roadmap/r1?classId=class-02&allocationId=old-a&legacyAllocation=true");
  expect(classroomService.publishedAllocation).toHaveBeenCalledWith("class-02", "new-a");
});

it("shows the empty state only after both lists are loaded", async () => {
  let resolve: (rows: Allocation[]) => void = () => {};
  vi.mocked(allocationService.list).mockReturnValue(new Promise(done => { resolve = done; }));
  route();
  await screen.findByText("Đang tải roadmap của lớp…");
  expect(screen.queryByText("No roadmaps assigned yet.")).toBeNull();
  resolve([]);
  await screen.findByText("No roadmaps assigned yet.");
});

it("reports a failed allocation request without claiming the class has no assignments", async () => {
  vi.mocked(allocationService.list).mockRejectedValue(new Error("Không tải được lần giao"));
  route();
  await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Không tải được lần giao"));
  expect(screen.queryByText("No roadmaps assigned yet.")).toBeNull();
});
