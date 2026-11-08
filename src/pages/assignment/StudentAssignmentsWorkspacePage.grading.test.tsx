import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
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
    <MemoryRouter initialEntries={["/assignments"]}>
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
