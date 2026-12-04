import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AssignmentService from "../../service/assignment.service";
import { classroomService } from "../../features/classes/class.service";
import TeacherAssignmentsWorkspacePage from "./TeacherAssignmentsWorkspacePage";

vi.mock("../../service/assignment.service", () => ({
  default: { getTeacherWorkspace: vi.fn(), mapAssignments: vi.fn((items: unknown[]) => items) },
}));
vi.mock("../../features/classes/class.service", () => ({
  classroomService: { assignmentCompose: vi.fn(), saveAssignmentDraft: vi.fn(), publishAssignment: vi.fn(), placements: vi.fn(), addPlacement: vi.fn(), publishedAllocation: vi.fn().mockResolvedValue({ published: { nodes: [] } }), learningItems: vi.fn().mockResolvedValue([]) },
  classError: (error: Error) => error.message,
}));
vi.mock("../../service/content-library.service", () => ({
  ContentLibraryService: { list: vi.fn(async () => ({ result: { data: [{ id: "library-1", title: "Library exercise" }] } })) },
}));

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(AssignmentService.getTeacherWorkspace).mockResolvedValue({ result: { data: [] } } as never);
});

const draft = { id: "draft-1", revision: 2, content: {
  title: "Existing draft", description: "Original instructions", type: "TEXT_SUBMISSION" as const, deadlineAt: null,
} };
const destination = { className: "Class A", roadmapId: "roadmap-1", roadmapName: "Java", audience: "Group A" };

function openClass() {
  render(<MemoryRouter initialEntries={["/assignments/teacher?classId=class-1&allocationId=allocation-1&roadmapId=roadmap-1"]}>
    <Routes>
      <Route path="/assignments/teacher" element={<TeacherAssignmentsWorkspacePage />} />
      <Route path="/roadmap/:roadmapId/assignments/:assignmentId/submissions" element={<h1>Submission review</h1>} />
    </Routes>
  </MemoryRouter>);
}

it("shows a published placement without offering to edit its underlying hidden asset", async () => {
  vi.mocked(AssignmentService.getTeacherWorkspace).mockResolvedValue({
    result: { data: [{
      id: "assignment-1", roadmapId: "roadmap-1", allocationId: "allocation-1",
      logicalActivityId: "activity-1", canGrade: true, visibility: "hidden",
      title: "Roadmap exercise", description: "Read and respond", type: "text",
    }] },
  } as never);

  render(<MemoryRouter initialEntries={["/assignments/teacher?allocationId=allocation-1"]}>
    <TeacherAssignmentsWorkspacePage />
  </MemoryRouter>);

  expect(await screen.findByText("Published", { exact: true })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /^Edit$/ })).toBeNull();
  expect(screen.getByRole("button", { name: "Review" })).toBeTruthy();
});

it("loads the group, saves and reopens a draft, and retries publication without changing its request ID", async () => {
  vi.mocked(classroomService.assignmentCompose).mockResolvedValue({ destination, drafts: [draft] });
  vi.mocked(classroomService.saveAssignmentDraft).mockResolvedValue({
    ...draft, revision: 3, content: { ...draft.content, title: "Updated exercise" },
  });
  vi.mocked(classroomService.publishAssignment).mockRejectedValueOnce(new Error("Connection lost"))
    .mockResolvedValueOnce({ assignmentId: "new-1", logicalActivityId: "activity-2", effectiveDeadlineAt: null });
  openClass();

  expect(await screen.findByText("Java · Group A")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Continue draft" }));
  fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Updated exercise" } });
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
  await screen.findByText("Draft saved.");
  expect(classroomService.saveAssignmentDraft).toHaveBeenCalledWith("class-1", "allocation-1",
    expect.objectContaining({ draftId: "draft-1", revision: 2 }));
  fireEvent.click(screen.getByRole("button", { name: /^Close$/ }));
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "New assignment" }));
  fireEvent.click(screen.getByRole("button", { name: "Continue draft" }));
  fireEvent.click(screen.getByRole("button", { name: "Publish and assign" }));
  await screen.findByText("Connection lost");
  expect(screen.getByLabelText("Title")).toHaveProperty("value", "Updated exercise");
  fireEvent.click(screen.getByRole("button", { name: "Publish and assign" }));
  await screen.findByText("Assignment published and assigned.");
  expect(vi.mocked(classroomService.publishAssignment).mock.calls[0][2]).toEqual(
    vi.mocked(classroomService.publishAssignment).mock.calls[1][2]);
  expect(screen.queryByRole("button", { name: "Continue draft" })).toBeNull();
});

it("shows load failure and offers retry without exposing an unauthorized composer", async () => {
  vi.mocked(classroomService.assignmentCompose).mockRejectedValueOnce(new Error("Access denied"))
    .mockResolvedValueOnce({ destination: { ...destination, audience: "Whole class" }, drafts: [] });
  openClass();
  await screen.findByText("Access denied");
  expect(screen.queryByRole("button", { name: "New assignment" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByText("Java · Whole class")).toBeTruthy();
  expect(screen.getByRole("button", { name: "New assignment" })).toBeTruthy();
});

it("keeps publication errors in the library and filters assigned rows", async () => {
  vi.mocked(classroomService.assignmentCompose).mockResolvedValue({ destination, drafts: [] });
  vi.mocked(classroomService.placements).mockResolvedValue([]);
  vi.mocked(classroomService.addPlacement).mockRejectedValue(new Error("Publish this activity first"));
  vi.mocked(AssignmentService.getTeacherWorkspace).mockResolvedValue({ result: { data: [
    { id: "1", roadmapId: "roadmap-1", allocationId: "allocation-1", logicalActivityId: "logical-1", title: "Shared exercise", description: "", type: "text", assignmentSource: "PUBLISHED_ROADMAP" },
    { id: "2", roadmapId: "roadmap-1", allocationId: "allocation-1", logicalActivityId: "logical-2", title: "Assigned exercise", description: "", type: "text", assignmentSource: "CLASS_PLACEMENT" },
  ] } } as never);
  openClass();
  fireEvent.click(await screen.findByRole("button", { name: "Assign from library" }));
  const picker = await screen.findByRole("region", { name: "Assign an existing assignment" });
  await within(picker).findByRole("option", { name: "Library exercise" });
  fireEvent.change(within(picker).getByLabelText("Assignment"), { target: { value: "ASSIGNMENT:library-1" } });
  fireEvent.click(within(picker).getByRole("button", { name: "Assign" }));
  expect(await within(picker).findByText("Publish this activity first")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /^Assigned$/ }));
  expect(screen.queryByText("Shared exercise")).toBeNull();
  expect(screen.getByText("Assigned exercise")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Review" }));
  expect(await screen.findByRole("heading", { name: "Submission review" })).toBeTruthy();
});

it("offers class navigation when a class allocation is missing", async () => {
  render(<MemoryRouter initialEntries={["/assignments/teacher"]}><TeacherAssignmentsWorkspacePage /></MemoryRouter>);
  expect(screen.getByRole("link", { name: "choose a class" }).getAttribute("href")).toBe("/classes");
  await waitFor(() => expect(AssignmentService.getTeacherWorkspace).toHaveBeenCalled());
  expect(classroomService.assignmentCompose).not.toHaveBeenCalled();
});
