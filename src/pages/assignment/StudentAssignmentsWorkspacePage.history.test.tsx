import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import StudentAssignmentsWorkspacePage from "./StudentAssignmentsWorkspacePage";
import AssignmentService from "../../service/assignment.service";
import type { AssignmentListItem } from "../../types/dto/assignment";

vi.mock("../../service/assignment.service", () => ({
  default: { getStudentWorkspace: vi.fn(), mapAssignments: vi.fn((items: unknown[]) => items) },
}));

function CurrentLocation() {
  const location = useLocation();
  return <output aria-label="Current route">{location.pathname + location.search}</output>;
}

function assignment(overrides: Partial<AssignmentListItem> = {}): AssignmentListItem {
  return {
    id: "assignment-v1",
    roadmapId: "roadmap-1",
    roadmapVersionId: "version-1",
    roadmapName: "Java roadmap",
    title: "Version one assignment",
    description: "Write a short reflection",
    type: "text",
    visibility: "visible",
    startDate: "2026-10-01T00:00:00Z",
    endDate: "2026-12-01T00:00:00Z",
    createdAt: "2026-10-01T00:00:00Z",
    updatedAt: "2026-10-01T00:00:00Z",
    createdBy: "teacher-1",
    submissionCount: 0,
    totalStudents: 1,
    workspaceStatus: "ACTIVE",
    ...overrides,
  };
}

function openHistory() {
  return render(
    <MemoryRouter initialEntries={["/assignments?roadmapId=roadmap-1&classId=class-1&allocationId=allocation-1&roadmapVersionId=version-1"]}>
      <Routes>
        <Route path="/assignments" element={<StudentAssignmentsWorkspacePage />} />
        <Route path="/roadmap/:roadmapId/assignments/:assignmentId/submit" element={<CurrentLocation />} />
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("historical assignment workspace", () => {
  it("continues an existing unsubmitted V1 submission with its version identity", async () => {
    vi.mocked(AssignmentService.getStudentWorkspace).mockResolvedValue({ result: { data: [assignment({
      submissionId: "submission-v1", canEditSubmission: true, workspaceStatus: "ACTIVE",
    })] } } as never);

    openHistory();
    fireEvent.click(await screen.findByRole("button", { name: "Continue submission" }));

    expect((await screen.findByLabelText("Current route")).textContent).toBe(
      "/roadmap/roadmap-1/assignments/assignment-v1/submit?allocationId=allocation-1&roadmapVersionId=version-1&historyReadOnly=false",
    );
    expect(AssignmentService.getStudentWorkspace).toHaveBeenCalledWith(expect.objectContaining({
      allocationId: "allocation-1", roadmapVersionId: "version-1",
    }));
  });

  it("keeps a historical assignment with no existing submission disabled", async () => {
    vi.mocked(AssignmentService.getStudentWorkspace).mockResolvedValue({ result: { data: [assignment()] } } as never);
    openHistory();
    expect((await screen.findByRole("button", { name: "No submission to continue" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Published · sion-1")).toBeTruthy();
  });

  it("opens a submitted or graded historical submission read-only", async () => {
    vi.mocked(AssignmentService.getStudentWorkspace).mockResolvedValue({ result: { data: [assignment({
      submissionId: "submission-v1", submittedAt: "2026-10-20T10:00:00Z", grade: 85,
      feedback: "Good work", workspaceStatus: "REVIEWED",
    })] } } as never);
    openHistory();
    fireEvent.click(await screen.findByRole("button", { name: "View submission" }));
    expect((await screen.findByLabelText("Current route")).textContent).toContain("historyReadOnly=true");
  });

  it("shows empty and loading states for the selected history version", async () => {
    let resolveWorkspace: ((value: unknown) => void) | undefined;
    vi.mocked(AssignmentService.getStudentWorkspace).mockReturnValueOnce(new Promise((resolve) => { resolveWorkspace = resolve; }) as never);
    openHistory();
    expect(screen.getByText("Loading assignments…")).toBeTruthy();
    resolveWorkspace?.({ result: { data: [] } });
    expect(await screen.findByText("No assignments match")).toBeTruthy();
  });

  it("shows a retry action after a load error", async () => {
    vi.mocked(AssignmentService.getStudentWorkspace)
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ result: { data: [assignment({ submissionId: "submission-v1", canEditSubmission: true })] } } as never);
    openHistory();
    expect((await screen.findByRole("alert")).textContent).toContain("Unable to load assignments");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Continue submission" })).toBeTruthy());
  });
});
