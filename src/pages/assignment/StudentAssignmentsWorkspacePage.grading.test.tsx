import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import StudentAssignmentsWorkspacePage from "./StudentAssignmentsWorkspacePage";
import AssignmentService from "../../service/assignment.service";
import type { AssignmentListItem } from "../../types/dto/assignment";

vi.mock("../../service/assignment.service", () => ({
  default: { getStudentWorkspace: vi.fn(), mapAssignments: vi.fn((items: unknown[]) => items) },
}));

function assignment(overrides: Record<string, unknown> = {}): AssignmentListItem {
  return {
    id: "assignment-1",
    roadmapId: "roadmap-1",
    roadmapName: "Java roadmap",
    title: "Reflection",
    description: "Write a short reflection",
    type: "text",
    visibility: "visible",
    startDate: "2026-10-01T00:00:00Z",
    endDate: "2026-12-01T00:00:00Z",
    createdAt: "2026-10-01T00:00:00Z",
    updatedAt: "2026-10-01T00:00:00Z",
    createdBy: "teacher-1",
    submissionCount: 1,
    totalStudents: 1,
    workspaceStatus: "SUBMITTED",
    ...overrides,
  } as AssignmentListItem;
}

function open(item: AssignmentListItem) {
  vi.mocked(AssignmentService.getStudentWorkspace).mockResolvedValue({ result: { data: [item] } } as never);
  return render(
    <MemoryRouter initialEntries={["/assignments?status=ALL"]}>
      <Routes>
        <Route path="/assignments" element={<StudentAssignmentsWorkspacePage />} />
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("student assignment grading display", () => {
  it("shows a submitted assignment that is waiting for review with no score and no pass/fail", async () => {
    open(assignment({ grade: null }));

    expect(await screen.findByText("Reflection")).toBeTruthy();
    expect(screen.getByText("SUBMITTED")).toBeTruthy();
    expect(screen.queryByText(/\/100/)).toBeNull(); // pending is not shown as a score, not even 0
    expect(screen.queryByText(/pass|fail/i)).toBeNull();
  });

  it("shows the score once the submission is graded", async () => {
    open(assignment({ workspaceStatus: "REVIEWED", grade: 90 }));

    expect(await screen.findByText("Reflection")).toBeTruthy();
    expect(screen.getByText("REVIEWED")).toBeTruthy();
    expect(screen.getByText(/90\/100/)).toBeTruthy();
  });

  it("still shows a real score of zero, so a missing grade and a grade of 0 are different things", async () => {
    open(assignment({ workspaceStatus: "REVIEWED", grade: 0 }));

    expect(await screen.findByText("Reflection")).toBeTruthy();
    expect(screen.getByText(/0\/100/)).toBeTruthy();
  });
});

it("loads all pages, prioritizes overdue work and opens the selected class allocation", async () => {
  const shared = { logicalActivityId: "logical-1", canSubmit: true };
  vi.mocked(AssignmentService.getStudentWorkspace)
    .mockResolvedValueOnce({ result: { totalPages: 2, data: [
      assignment({ ...shared, title: "Upcoming deadline", classId: "a", className: "Class A", allocationId: "alloc-a", workspaceStatus: "OPEN" }),
      assignment({ title: "Already reviewed", workspaceStatus: "REVIEWED" }),
    ] } } as never)
    .mockResolvedValueOnce({ result: { totalPages: 2, data: [
      assignment({ ...shared, title: "Overdue deadline", classId: "b", className: "Class B", allocationId: "alloc-b", workspaceStatus: "OVERDUE" }),
    ] } } as never);

  function CurrentRoute() {
    return <output>{useLocation().search}</output>;
  }

  render(<MemoryRouter initialEntries={["/assignments/student"]}>
    <Routes>
      <Route path="/assignments/student" element={<StudentAssignmentsWorkspacePage />} />
      <Route path="/roadmap/:roadmapId/assignments/:assignmentId/submit" element={<CurrentRoute />} />
    </Routes>
  </MemoryRouter>);

  const cards = await screen.findAllByRole("article");
  expect(cards).toHaveLength(2);
  expect(within(cards[0]).getByText("Overdue deadline")).toBeTruthy();
  expect(screen.queryByText("Already reviewed")).toBeNull();
  fireEvent.change(screen.getByRole("combobox", { name: "Filter by class" }), { target: { value: "b" } });
  expect(screen.getAllByRole("article")).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Start submission" }));
  expect(screen.getByText("?allocationId=alloc-b&logicalActivityId=logical-1")).toBeTruthy();
});
