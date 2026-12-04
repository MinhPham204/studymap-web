import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ClassLearningProgress from "./ClassLearningProgress";
import { classroomService, type ClassLearningProgress as ProgressData, type ClassRoadmapAllocation } from "./class.service";

vi.mock("./StudentLearningPlan", () => ({ default: ({ studentId, readOnly }: { studentId: string; readOnly: boolean }) => <p>{`Teacher plan ${studentId} ${readOnly ? "read only" : "editable"}`}</p> }));
vi.mock("../../pages/classes/StudentLearningDetail", () => ({ default: ({ allocationId }: { allocationId: string }) => <p>{`Activity detail ${allocationId}`}</p> }));

const allocations: ClassRoadmapAllocation[] = [{ allocationId: "a1", classId: "c1", roadmapId: "r1", assignedBy: "t1", createdAt: "", updatedAt: "" }];
const overview: ProgressData = {
  classId: "c1", calculatedAt: "2026-01-01T00:00:00Z", classProgress: { completed: 1, total: 2, status: "AVAILABLE" },
  allocations: [{ allocationId: "a1", roadmapId: "r1", title: "Published Plan", status: "AVAILABLE", eligibleStudents: 1, completed: 1, total: 2, overdue: 0 }],
  allocation: null, page: 0, size: 25, totalStudents: 0,
};
const detail: ProgressData = {
  ...overview, allocation: {
    allocationId: "a1", roadmapId: "r1", roadmapVersionId: "v1", title: "Published Plan", status: "AVAILABLE", eligibleStudents: 1,
    progress: { completed: 1, total: 2, status: "AVAILABLE" },
    nodes: [
      { nodeId: "n1", label: "Topic 1", eligible: 1, completed: 0, inProgress: 1, notStarted: 0, overdue: 0 },
      { nodeId: "n2", label: "Topic 2", eligible: 1, completed: 1, inProgress: 0, notStarted: 0, overdue: 0 },
    ],
    students: [{ studentId: "s1", studentName: "Student One", completed: 1, total: 2, progressPercent: 50, learningStatus: "IN_PROGRESS", overdue: 0, lastLearningActivityAt: "2026-11-30T10:15:00Z",
      cells: [
        { nodeId: "n1", learningStatus: "IN_PROGRESS", deadlineStatus: "NO_DEADLINE" },
        { nodeId: "n2", learningStatus: "COMPLETED", deadlineStatus: "UNKNOWN" },
      ] }],
  }, totalStudents: 1,
};

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("ClassLearningProgress", () => {
  it("opens the first allocation on Nodes, shows per-node completion and reviews a learner", async () => {
    const query = vi.spyOn(classroomService, "classLearningProgress").mockResolvedValue(detail);
    render(<MemoryRouter><ClassLearningProgress classId="c1" allocations={allocations} /></MemoryRouter>);
    expect(await screen.findByText("50%")).toBeTruthy();
    expect(screen.queryByLabelText("Select allocation")).toBeNull();
    expect(screen.getByRole("button", { name: /Topic 1/ }).getAttribute("aria-pressed")).toBe("false");
    expect(query).toHaveBeenCalledWith("c1", expect.objectContaining({ allocationId: "a1", page: 0 }));
    fireEvent.click(screen.getByRole("button", { name: /Topic 1/ }));
    const dialog = await screen.findByRole("dialog", { name: /Topic 1 · learners/ });
    expect(within(dialog).getByRole("region", { name: "Pending learners" })).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: /Student One/ })).toBeTruthy();
    expect(screen.getByRole("list", { name: "Roadmap node timeline" })).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: "Close modal" })).toBeTruthy();
    expect(within(dialog).getByText("Select a learner from the list to view their learning outline and activity.")).toBeTruthy();
    expect(screen.queryByText("Class overview")).toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: /Student One/ }));
    expect(await screen.findByText("Teacher plan s1 read only")).toBeTruthy();
    expect(screen.getByText("Activity detail a1")).toBeTruthy();
    expect(screen.getAllByText(/Topic 1/).length).toBeGreaterThan(0);
    expect(query).toHaveBeenLastCalledWith("c1", expect.objectContaining({ allocationId: "a1", page: 0 }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Back to learners" }));
    expect(within(dialog).getByText("Select a learner from the list to view their learning outline and activity.")).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("combines search, status and overdue filters and paginates the batch response", async () => {
    const query = vi.spyOn(classroomService, "classLearningProgress").mockImplementation(async (_classId, params) => ({
      ...detail, page: params?.page ?? 0, size: 25, totalStudents: 30,
    }));
    render(<MemoryRouter><ClassLearningProgress classId="c1" allocations={allocations} /></MemoryRouter>);
    await screen.findByRole("button", { name: /Topic 1/ });
    fireEvent.change(screen.getByLabelText("Search learners"), { target: { value: "Student" } });
    await screen.findByLabelText("Filter learning status");
    fireEvent.change(screen.getByLabelText("Filter learning status"), { target: { value: "IN_PROGRESS" } });
    await screen.findByLabelText("Overdue only");
    fireEvent.click(screen.getByLabelText("Overdue only"));
    await waitFor(() => expect(query).toHaveBeenLastCalledWith("c1", expect.objectContaining({
      allocationId: "a1", q: "Student", learningStatus: "IN_PROGRESS", overdue: true, page: 0, size: 25,
    })));
    expect(screen.getByText("Page 1 of 2 · 30 learners")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(query).toHaveBeenLastCalledWith("c1", expect.objectContaining({
      allocationId: "a1", q: "Student", learningStatus: "IN_PROGRESS", overdue: true, page: 1, size: 25,
    })));
    expect(screen.getByText("Page 2 of 2 · 30 learners")).toBeTruthy();
  });

  it("keeps only the node timeline in Learning Progress", async () => {
    vi.spyOn(classroomService, "classLearningProgress").mockResolvedValue(detail);
    render(<MemoryRouter><ClassLearningProgress classId="c1" allocations={allocations} /></MemoryRouter>);
    expect(await screen.findByRole("button", { name: /Topic 1/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Students" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Matrix" })).toBeNull();
  });

  it("shows a clear empty state when no roadmap allocation exists", async () => {
    const query = vi.spyOn(classroomService, "classLearningProgress");
    render(<MemoryRouter><ClassLearningProgress classId="c1" allocations={[]} /></MemoryRouter>);
    expect(await screen.findByText("This class has no roadmap allocations yet.")).toBeTruthy();
    expect(query).not.toHaveBeenCalled();
  });
});
