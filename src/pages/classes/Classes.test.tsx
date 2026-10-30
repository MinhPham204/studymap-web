vi.mock("../../features/classes/ClassDashboard", () => ({ default: () => null }));
vi.mock("../../features/classes/ClassLearningAlerts", () => ({ default: () => null }));
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ClassesPage from "./ClassesPage";
import ClassDetailPage from "./ClassDetailPage";
import JoinClassPage from "./JoinClassPage";
import { classroomService, type Classroom } from "../../features/classes/class.service";
import { RoadmapService } from "../../service/roadmap.service";
import { allocationService } from "../../features/classes/allocation.service";

const auth = vi.hoisted(() => ({ keycloak: { tokenParsed: { realm_access: { roles: ["TEACHER"] } } } }));
vi.mock("../../lib/keycloak-provider", () => ({ useKeycloak: () => auth }));
vi.mock("../../features/classes/class.service", () => ({
  classroomService: { list: vi.fn(), get: vi.fn(), create: vi.fn(), edit: vi.fn(), preview: vi.fn(), join: vi.fn(), leave: vi.fn(), remove: vi.fn(), groups: vi.fn(), createGroup: vi.fn(), editGroup: vi.fn(), deleteGroup: vi.fn(), announcements: vi.fn(), announce: vi.fn(), retryAnnouncement: vi.fn(), allocations: vi.fn(), createAllocation: vi.fn(), publishedAllocation: vi.fn(), placements: vi.fn(), addPlacement: vi.fn(), changeHistory: vi.fn(), redoRequirements: vi.fn(), requestRedo: vi.fn() },
  classError: (e: Error) => e.message,
}));
vi.mock("../../service/roadmap.service", () => ({ RoadmapService: { getMyRoadmap: vi.fn(), getCurrentPublishedRoadmap: vi.fn() } }));
vi.mock("../../service/quiz.service", () => ({ QuizService: { getQuizzes: vi.fn().mockResolvedValue({ result: { data: [] } }) } }));
vi.mock("../../service/assignment.service", () => ({ AssignmentService: { getTeacherWorkspace: vi.fn().mockResolvedValue({ result: { data: [] } }) } }));
vi.mock("../../features/classes/allocation.service", () => ({ allocationService: { list: vi.fn().mockResolvedValue([]) } }));

const classroom: Classroom = {
  classId: "class-1", name: "Java A", description: "Learn together", ownerId: "teacher-1", owner: true,
  studentCount: 1, joinCode: "invite-code", createdAt: "2026-10-22T00:00:00Z", updatedAt: "2026-10-22T00:00:00Z",
  students: [{ userId: "s1", displayName: "Student One", joinedAt: "2026-10-22T00:00:00Z" }],
};
function open(path: string) {
  return render(<MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/classes" element={<ClassesPage />} />
    <Route path="/classes/join" element={<JoinClassPage />} />
    <Route path="/classes/:classId" element={<ClassDetailPage />} />
  </Routes></MemoryRouter>);
}

beforeEach(() => {
  vi.resetAllMocks();
  auth.keycloak.tokenParsed.realm_access.roles = ["TEACHER"];
  vi.mocked(classroomService.list).mockResolvedValue([]);
  vi.mocked(classroomService.get).mockResolvedValue(classroom);
  vi.mocked(classroomService.groups).mockResolvedValue([]);
  vi.mocked(classroomService.announcements).mockResolvedValue([]);
  vi.mocked(classroomService.allocations).mockResolvedValue([]);
  vi.mocked(classroomService.placements).mockResolvedValue([]);
  vi.mocked(classroomService.changeHistory).mockResolvedValue([]);
  vi.mocked(classroomService.redoRequirements).mockResolvedValue([]);
  vi.mocked(RoadmapService.getMyRoadmap).mockResolvedValue({ code: 1000, result: { data: [] } } as never);
  vi.mocked(RoadmapService.getCurrentPublishedRoadmap).mockResolvedValue({ code: 1000, result: { roadmapId: "roadmap-1", name: "Java basics", nodes: [], edges: [], category: null } } as never);
  vi.mocked(allocationService.list).mockResolvedValue([]);
});
afterEach(cleanup);

describe("class management", () => {
  it("creates a class and opens the persisted detail", async () => {
    vi.mocked(classroomService.create).mockResolvedValue(classroom);
    open("/classes");
    fireEvent.click(screen.getByRole("button", { name: "Create class" }));
    fireEvent.change(screen.getByLabelText("Class name"), { target: { value: " Java A " } });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Learn together" } });
    fireEvent.click(screen.getByRole("button", { name: "Save class" }));
    await screen.findByRole("heading", { name: "Java A" });
    expect(classroomService.create).toHaveBeenCalledWith({ name: "Java A", description: "Learn together" });
    fireEvent.click(screen.getByRole("link", { name: "Students & groups" }));
    expect(await screen.findByText("Student One")).toBeTruthy();
  });

  it("prevents blank class creation", async () => {
    open("/classes");
    await screen.findByText("No classes yet");
    fireEvent.click(screen.getByRole("button", { name: "Create class" }));
    fireEvent.change(screen.getByLabelText("Class name"), { target: { value: "   " } });
    expect((screen.getByRole("button", { name: "Save class" }) as HTMLButtonElement).disabled).toBe(true);
    expect(classroomService.create).not.toHaveBeenCalled();
  });

  it("shows errors and retries loading classes", async () => {
    vi.mocked(classroomService.list).mockRejectedValueOnce(new Error("Service unavailable"));
    open("/classes");
    expect((await screen.findByRole("alert")).textContent).toContain("Service unavailable");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByText("No classes yet");
    expect(classroomService.list).toHaveBeenCalledTimes(2);
  });

  it("shows student actions without create or invite controls", async () => {
    auth.keycloak.tokenParsed.realm_access.roles = ["STUDENT"];
    vi.mocked(classroomService.list).mockResolvedValue([{ ...classroom, owner: false, joinCode: undefined }]);
    open("/classes");
    await screen.findByRole("heading", { name: "Java A" });
    expect(screen.getByRole("link", { name: "Join a class" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Create class" })).toBeNull();
  });

  it("filters classes by name and description and clears an unmatched query", async () => {
    vi.mocked(classroomService.list).mockResolvedValue([
      classroom,
      { ...classroom, classId: "class-2", name: "Python B", description: "Data structures" },
    ]);
    open("/classes");
    const classLink = await screen.findByRole("link", { name: /Java A/ });
    expect(classLink.getAttribute("href")).toBe("/classes/class-1");
    const search = await screen.findByRole("searchbox", { name: "Find a class" });
    fireEvent.change(search, { target: { value: "python" } });
    expect(screen.getByRole("heading", { name: "Python B" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Java A" })).toBeNull();
    fireEvent.change(search, { target: { value: "missing" } });
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(screen.getByRole("heading", { name: "Java A" })).toBeTruthy();
  });

  it("edits a class and replaces the visible detail with the server response", async () => {
    vi.mocked(classroomService.edit).mockResolvedValue({ ...classroom, name: "Java B" });
    open("/classes/class-1");
    fireEvent.click(await screen.findByRole("button", { name: "Edit class" }));
    fireEvent.change(screen.getByLabelText("Class name"), { target: { value: "Java B" } });
    fireEvent.click(screen.getByRole("button", { name: "Save class" }));
    await screen.findByRole("heading", { name: "Java B" });
    expect(classroomService.edit).toHaveBeenCalledWith("class-1", { name: "Java B", description: "Learn together" });
  });

  it("restores the requested detail section from the URL", async () => {
    open("/classes/class-1?section=people");
    await screen.findByRole("heading", { name: "Students (1)" });
    expect(screen.getByRole("link", { name: "Students & groups" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Roadmaps" }).getAttribute("aria-current")).toBeNull();
  });

  it("keeps section navigation keyboard focusable with a visible focus style", async () => {
    open("/classes/class-1");
    const sectionLink = await screen.findByRole("link", { name: "Students & groups" });
    sectionLink.focus();
    expect(document.activeElement).toBe(sectionLink);
    expect(sectionLink.className).toContain("focus-visible:outline");
  });

  it("shows the current Published roadmap for an allocation without a version switcher", async () => {
    const allocation = { allocationId: "allocation-1", classId: "class-1", roadmapId: "roadmap-1", roadmapVersionId: null, assignedBy: "teacher-1", createdAt: "2026-10-22", updatedAt: "2026-10-22" };
    vi.mocked(classroomService.allocations).mockResolvedValue([allocation]);
    vi.mocked(RoadmapService.getCurrentPublishedRoadmap).mockResolvedValue({ code: 1000, result: { roadmapId: "roadmap-1", name: "Java current", nodes: [], edges: [], category: null } } as never);
    open("/classes/class-1");

    await screen.findByText("Java current");
    expect(screen.getByText("Current Published")).toBeTruthy();
    expect(screen.queryByRole("combobox", { name: "Published version" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Switch version" })).toBeNull();
    expect(screen.getByRole("link", { name: "Class assignments" }).getAttribute("href")).toContain("allocationId=allocation-1");
    expect(screen.getByRole("link", { name: "Open roadmap" }).getAttribute("href")).toContain("classId=class-1");
    expect(screen.getByRole("link", { name: "Open roadmap" }).getAttribute("href")).toContain("allocationId=allocation-1");
    fireEvent.click(screen.getByRole("button", { name: "Details" }));
    expect(screen.getByRole("button", { name: "Hide details" })).toBeTruthy();
  });

  it("expands allocation details independently and preserves both IDs in links", async () => {
    const allocations = ["allocation-1", "allocation-2"].map((allocationId) => ({
      allocationId, classId: "class-1", roadmapId: "roadmap-shared", roadmapVersionId: null,
      assignedBy: "teacher-1", createdAt: "2026-10-22", updatedAt: "2026-10-22",
    }));
    vi.mocked(classroomService.allocations).mockResolvedValue(allocations);
    vi.mocked(RoadmapService.getCurrentPublishedRoadmap).mockImplementation(async (id: string) => ({
      code: 1000, result: { roadmapId: id, name: `Course ${id}`, nodes: [], edges: [], category: null },
    } as never));
    open("/classes/class-1");
    await screen.findAllByText("Course roadmap-shared");

    const details = screen.getAllByRole("button", { name: "Details" });
    fireEvent.click(details[0]);
    expect(screen.getAllByRole("button", { name: "Hide details" })).toHaveLength(1);
    expect(details[1].getAttribute("aria-expanded")).toBe("false");

    const openLinks = screen.getAllByRole("link", { name: "Open roadmap" });
    expect(openLinks[0].getAttribute("href")).toContain("classId=class-1");
    expect(openLinks[0].getAttribute("href")).toContain("allocationId=allocation-1");
    expect(openLinks[1].getAttribute("href")).toContain("allocationId=allocation-2");
  });

  it("limits allocation management controls for a student", async () => {
    auth.keycloak.tokenParsed.realm_access.roles = ["STUDENT"];
    vi.mocked(classroomService.get).mockResolvedValue({ ...classroom, owner: false, joinCode: undefined });
    vi.mocked(classroomService.allocations).mockResolvedValue([{
      allocationId: "student-allocation", classId: "class-1", roadmapId: "roadmap-1", roadmapVersionId: "version-1",
      assignedBy: "teacher-1", createdAt: "2026-10-22", updatedAt: "2026-10-22",
    }]);
    open("/classes/class-1");
    await screen.findByText("Java basics");
    expect(screen.queryByRole("button", { name: "Assign roadmap" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Details" }));
    expect(screen.queryByText("Activities for this class only")).toBeNull();
    expect(await screen.findByText("Roadmap change history (0)")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Class assignments" }).getAttribute("href")).toContain("/assignments/student?");
    expect(screen.getByRole("link", { name: "Class assignments" }).getAttribute("href")).toContain("allocationId=student-allocation");
  });

  it("requires confirmation before removing a student and reloads the roster", async () => {
    vi.mocked(classroomService.remove).mockResolvedValue({ code: 1000 });
    open("/classes/class-1");
    fireEvent.click(await screen.findByRole("link", { name: "Students & groups" }));
    fireEvent.click(await screen.findByRole("button", { name: "Remove Student One" }));
    expect(classroomService.remove).not.toHaveBeenCalled();
    vi.mocked(classroomService.get).mockResolvedValue({ ...classroom, studentCount: 0, students: [] });
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await screen.findByText("No students have joined yet.");
    expect(classroomService.remove).toHaveBeenCalledWith("class-1", "s1");
  });

  it("lets a student leave after confirmation and returns to the class list", async () => {
    auth.keycloak.tokenParsed.realm_access.roles = ["STUDENT"];
    vi.mocked(classroomService.get).mockResolvedValue({ ...classroom, owner: false, joinCode: undefined });
    vi.mocked(classroomService.leave).mockResolvedValue({ code: 1000 });
    open("/classes/class-1");
    await screen.findByRole("heading", { name: "Java A" });
    fireEvent.click(await screen.findByRole("button", { name: "Leave class" }));
    expect(screen.queryByText("Invite students")).toBeNull();
    expect(screen.queryByRole("button", { name: "Edit class" })).toBeNull();
    expect(classroomService.leave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await screen.findByRole("heading", { name: "My classes" });
    expect(classroomService.leave).toHaveBeenCalledWith("class-1");
  });

  it("does not expose a roster when the API denies access", async () => {
    vi.mocked(classroomService.get).mockRejectedValue(new Error("Forbidden"));
    open("/classes/private");
    expect((await screen.findByRole("alert")).textContent).toContain("Forbidden");
    expect(screen.queryByText("Student One")).toBeNull();
    expect(screen.queryByText("Invite students")).toBeNull();
  });
});

describe("code and link enrollment", () => {
  beforeEach(() => {
    auth.keycloak.tokenParsed.realm_access.roles = ["STUDENT"];
    vi.mocked(classroomService.preview).mockResolvedValue({ name: "Java A", description: "Learn together", joined: false });
    vi.mocked(classroomService.join).mockResolvedValue({ ...classroom, owner: false, joinCode: undefined });
  });

  it("previews a link without enrolling until explicit confirmation", async () => {
    open("/classes/join?code=invite-code");
    await screen.findByText("You have not joined this class yet.");
    expect(classroomService.preview).toHaveBeenCalledWith("invite-code");
    expect(classroomService.join).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Confirm and join" }));
    fireEvent.click(await screen.findByRole("link", { name: "Students & groups" }));
    await screen.findByText("Student One");
    expect(classroomService.join).toHaveBeenCalledWith("invite-code");
  });

  it("reviews a typed code and invalidates preview when the code changes", async () => {
    open("/classes/join");
    fireEvent.change(screen.getByLabelText("Class code"), { target: { value: "invite-code" } });
    fireEvent.click(screen.getByRole("button", { name: "Review invitation" }));
    await screen.findByText("You have not joined this class yet.");
    fireEvent.change(screen.getByLabelText("Class code"), { target: { value: "another-code" } });
    expect(screen.queryByRole("button", { name: "Confirm and join" })).toBeNull();
    expect(classroomService.join).not.toHaveBeenCalled();
  });

  it("shows already joined status and opens the existing class", async () => {
    vi.mocked(classroomService.preview).mockResolvedValue({ name: "Java A", description: "", joined: true });
    open("/classes/join?code=invite-code");
    await screen.findByText("You have already joined this class.");
    fireEvent.click(screen.getByRole("button", { name: "Open class" }));
    fireEvent.click(await screen.findByRole("link", { name: "Students & groups" }));
    fireEvent.click(await screen.findByRole("link", { name: "Students & groups" }));
    await screen.findByText("Student One");
    expect(classroomService.join).toHaveBeenCalledTimes(1);
  });

  it("shows an invalid invitation error without enrollment controls", async () => {
    vi.mocked(classroomService.preview).mockRejectedValue(new Error("Class invitation not found"));
    open("/classes/join?code=bad-code");
    expect((await screen.findByRole("alert")).textContent).toContain("Class invitation not found");
    expect(screen.queryByRole("button", { name: "Confirm and join" })).toBeNull();
    await waitFor(() => expect(classroomService.join).not.toHaveBeenCalled());
  });
});
