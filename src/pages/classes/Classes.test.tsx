import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ClassesPage from "./ClassesPage";
import ClassDetailPage from "./ClassDetailPage";
import JoinClassPage from "./JoinClassPage";
import { classroomService, type Classroom } from "../../features/classes/class.service";
import { RoadmapService } from "../../service/roadmap.service";

const auth = vi.hoisted(() => ({ keycloak: { tokenParsed: { sub: "s1", realm_access: { roles: ["TEACHER"] } } } }));
vi.mock("../../components/Header/MainHeader", () => ({ default: ({ children }: { children: React.ReactNode }) => <header>{children}</header> }));
vi.mock("../../lib/keycloak-provider", () => ({ useKeycloak: () => auth }));
vi.mock("../../features/classes/class.service", () => ({
  classroomService: { progress: vi.fn(), upcoming: vi.fn(), recentContent: vi.fn(), list: vi.fn(), get: vi.fn(), create: vi.fn(), edit: vi.fn(), preview: vi.fn(), join: vi.fn(), leave: vi.fn(), remove: vi.fn(), groups: vi.fn(), createGroup: vi.fn(), editGroup: vi.fn(), deleteGroup: vi.fn(), announcements: vi.fn(), announcementPage: vi.fn(), announce: vi.fn(), retryAnnouncement: vi.fn(), allocations: vi.fn(), createAllocation: vi.fn(), publishedAllocation: vi.fn(), placements: vi.fn(), addPlacement: vi.fn(), changeHistory: vi.fn(), redoRequirements: vi.fn(), requestRedo: vi.fn(), learningItems: vi.fn() },
  classError: (e: Error) => e.message,
}));
vi.mock("../../service/roadmap.service", () => ({ RoadmapService: { getMyRoadmap: vi.fn(), getAccessibleRoadmaps: vi.fn(), getCurrentPublishedRoadmap: vi.fn() } }));
vi.mock("../../service/quiz.service", () => ({ QuizService: { getQuizzes: vi.fn().mockResolvedValue({ result: { data: [] } }) } }));
vi.mock("../../service/assignment.service", () => ({ AssignmentService: { getTeacherWorkspace: vi.fn().mockResolvedValue({ result: { data: [] } }) } }));
vi.mock("../../service/content-library.service", () => ({ ContentLibraryService: { list: vi.fn().mockResolvedValue({ result: { data: [] } }) } }));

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
  vi.mocked(classroomService.progress).mockResolvedValue({});
  vi.mocked(classroomService.upcoming).mockResolvedValue({ items: [], nextByClass: {} });
  vi.mocked(classroomService.recentContent).mockResolvedValue([]);
  vi.mocked(classroomService.get).mockResolvedValue(classroom);
  vi.mocked(classroomService.groups).mockResolvedValue([]);
  vi.mocked(classroomService.announcements).mockResolvedValue([]);
  vi.mocked(classroomService.announcementPage).mockResolvedValue({ items: [] });
  vi.mocked(classroomService.allocations).mockResolvedValue([]);
  vi.mocked(classroomService.placements).mockResolvedValue([]);
  vi.mocked(classroomService.learningItems).mockResolvedValue([]);
  vi.mocked(classroomService.changeHistory).mockResolvedValue([]);
  vi.mocked(classroomService.redoRequirements).mockResolvedValue([]);
  vi.mocked(RoadmapService.getMyRoadmap).mockResolvedValue({ code: 1000, result: { data: [] } } as never);
  vi.mocked(RoadmapService.getCurrentPublishedRoadmap).mockResolvedValue({ code: 1000, result: { roadmapId: "roadmap-1", name: "Java basics", nodes: [], edges: [], category: null } } as never);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("counts newly posted announcements and remembers opening the section", async () => {
  const storageKey = "memap:class-announcements-seen:s1:class-1";
  const storage = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
  const item = { announcementId: "a1", classId: "class-1", title: "Class update", body: "Hello", createdAt: "2026-10-23T00:00:00Z" };
  vi.mocked(classroomService.get).mockResolvedValue({ ...classroom, owner: false });
  vi.mocked(classroomService.announcements).mockResolvedValue([item]);
  vi.mocked(classroomService.announcementPage).mockResolvedValue({ items: [item] });
  const firstVisit = open("/classes/class-1");
  fireEvent.click(await screen.findByRole("link", { name: "Announcements, 1 new" }));
  await screen.findByText("Class update");
  await waitFor(() => expect(storage.get(storageKey)).toBe(String(Date.parse(item.createdAt))));
  firstVisit.unmount();

  vi.mocked(classroomService.announcements).mockResolvedValue([
    item, { ...item, announcementId: "a2", createdAt: "2026-10-24T00:00:00Z" },
  ]);
  open("/classes/class-1");
  await screen.findByRole("link", { name: "Announcements, 1 new" });
});

describe("Classes overview", () => {
  it("shows class cards without progress or a progress request", async () => {
    auth.keycloak.tokenParsed.realm_access.roles = ["TEACHER", "STUDENT"];
    vi.mocked(classroomService.list).mockResolvedValue([classroom,
      { ...classroom, classId: "class-2", name: "Python B", owner: false }]);
    open("/classes");
    await screen.findByRole("link", { name: "Open class Java A" });
    expect(screen.getByRole("link", { name: "Open class Python B" })).toBeTruthy();
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(classroomService.progress).not.toHaveBeenCalled();
  });
  it("links to the precise assignment position and keeps the class card available on a recent-content error", async () => {
    auth.keycloak.tokenParsed.realm_access.roles = ["STUDENT"];
    vi.mocked(classroomService.list).mockResolvedValue([{ ...classroom, owner: false, teacherProfile: { displayName: "Cô Lan" } }]);
    const item = { classId: classroom.classId, className: classroom.name, roadmapId: "roadmap",
      allocationId: "allocation", logicalActivityId: "topic-activity", assignmentId: "assignment",
      title: "Bài thực hành", dueAt: "2026-11-30T12:00:00Z", status: "OPEN" };
    vi.mocked(classroomService.upcoming).mockResolvedValue({ items: [item], nextByClass: { [item.classId]: item } });
    vi.mocked(classroomService.recentContent).mockRejectedValueOnce(new Error("recent error"));
    open("/classes");
    expect((await screen.findByRole("link", { name: /^Bài thực hành/ })).getAttribute("href"))
      .toBe("/roadmap/roadmap/assignments/assignment/submit?classId=class-1&allocationId=allocation&logicalActivityId=topic-activity");
    expect(screen.getByText("Cô Lan")).toBeTruthy();
    expect(screen.getByText(/Unable to load recent content/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("No recent resources or roadmaps.")).toBeTruthy();
  });

  it("uses an avatar fallback and preserves the allocation and resource in a recent-content link", async () => {
    vi.mocked(classroomService.list).mockResolvedValue([{ ...classroom,
      teacherProfile: { displayName: "Cô Lan", avatarUrl: "/missing-avatar.png" } }]);
    vi.mocked(classroomService.recentContent).mockResolvedValue([{
      type: "RESOURCE_PUBLISHED", classId: classroom.classId, className: classroom.name,
      roadmapId: "roadmap", allocationId: "allocation", title: "Resource Java",
      occurredAt: "2026-11-18T06:00:00Z", nodeId: "topic", resourceId: "pdf",
    }]);
    const { container } = open("/classes");
    const link = await screen.findByRole("link", { name: /^Resource Java/ });
    expect(link.getAttribute("href")).toBe("/roadmap/roadmap?classId=class-1&allocationId=allocation&nodeId=topic&resourceId=pdf");
    await screen.findByText("Cô Lan");
    const avatar = container.querySelector('img[src="/missing-avatar.png"]');
    expect(avatar).not.toBeNull();
    fireEvent.error(avatar!);
    expect(container.querySelector('img[src="/missing-avatar.png"]')).toBeNull();
  });

  it("renders a long assigned roadmap title when there are no recent resources", async () => {
    const title = "Roadmaps học Java và thiết kế hệ thống ".repeat(8).trim();
    vi.mocked(classroomService.recentContent).mockResolvedValue([{
      type: "ROADMAP_ASSIGNED", classId: classroom.classId, className: classroom.name,
      roadmapId: "roadmap", allocationId: "allocation", title, occurredAt: "2026-11-18T06:00:00Z",
    }]);
    open("/classes");
    expect(screen.getByText("Loading recent content…")).toBeTruthy();
    const roadmap = await screen.findByText(title);
    expect(roadmap.closest("a")?.getAttribute("href")).toBe("/roadmap/roadmap?classId=class-1&allocationId=allocation");
    expect(roadmap.classList.contains("wrap-anywhere")).toBe(true);
  });

  it("shows both role types when a profile is missing and retries an upcoming request independently", async () => {
    auth.keycloak.tokenParsed.realm_access.roles = ["TEACHER", "STUDENT"];
    vi.mocked(classroomService.list).mockResolvedValue([classroom,
      { ...classroom, classId: "class-2", name: "Python B", owner: false }]);
    vi.mocked(classroomService.upcoming).mockRejectedValueOnce(new Error("upcoming error"));
    open("/classes");
    expect(screen.getByText("Loading assignments…")).toBeTruthy();
    await screen.findByText(/Unable to load upcoming assignments/);
    expect(screen.getAllByText("Class teacher")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Open class Java A" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Open class Python B" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("You have no upcoming assignments.")).toBeTruthy();
  });

  it("does not request student assignments for a teacher", async () => {
    open("/classes");
    await screen.findByText("No recent resources or roadmaps.");
    expect(classroomService.upcoming).not.toHaveBeenCalled();
  });

  it("paginates upcoming assignments three at a time and keeps their order", async () => {
    auth.keycloak.tokenParsed.realm_access.roles = ["STUDENT"];
    const items = Array.from({ length: 5 }, (_, index) => ({
      classId: "class-1", className: "Java A", roadmapId: "roadmap", allocationId: "allocation",
      assignmentId: `assignment-${index}`, logicalActivityId: `activity-${index}`,
      title: `Upcoming ${index + 1}`, dueAt: `2026-12-0${index + 1}T12:00:00Z`, status: "OPEN",
    }));
    vi.mocked(classroomService.upcoming).mockResolvedValue({ items, nextByClass: {} });
    open("/classes");
    const section = within(screen.getByRole("region", { name: "Upcoming assignments" }));
    await section.findByRole("link", { name: /^Upcoming 1/ });
    expect(section.getAllByRole("link")).toHaveLength(3);
    expect(section.queryByRole("link", { name: /^Upcoming 4/ })).toBeNull();
    fireEvent.click(section.getByRole("button", { name: "Next page" }));
    expect(section.getAllByRole("link")).toHaveLength(2);
    expect(section.getByRole("link", { name: /^Upcoming 4/ })).toBeTruthy();
    expect(section.getByRole("button", { name: "Next page" })).toHaveProperty("disabled", true);
    fireEvent.click(section.getByRole("button", { name: "Previous page" }));
    expect(section.getByRole("link", { name: /^Upcoming 1/ })).toBeTruthy();
  });
});

describe("class management", () => {
  it("does not request Published for known drafts and explains an existing unpublished allocation", async () => {
    vi.mocked(RoadmapService.getMyRoadmap).mockResolvedValue({ code: 1000, result: { data: [
      { id: "draft-roadmap", name: "Unpublished course", ownerId: "teacher-1", hasPublished: false },
      { id: "published-roadmap", name: "Published course", hasPublished: true },
    ] } } as never);
    vi.mocked(classroomService.allocations).mockResolvedValue([
      { allocationId: "allocation-1", classId: "class-1", roadmapId: "draft-roadmap", assignedBy: "teacher-1", createdAt: "", updatedAt: "" },
    ]);
    open("/classes/class-1");
    await screen.findByText("No Published content");
    expect(screen.getByText(/Ask its owner to open the editor and publish it/)).toBeTruthy();
    expect(screen.queryByRole("option", { name: "Unpublished course" })).toBeNull();
    expect(screen.getByRole("option", { name: "Published course" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Open roadmap" }).getAttribute("href")).toBe("/roadmap/draft-roadmap");
    expect(screen.queryByRole("link", { name: "Open editor to publish" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Details" }));
    expect(screen.queryByRole("button", { name: "Save schedule" })).toBeNull();
    expect(RoadmapService.getCurrentPublishedRoadmap).not.toHaveBeenCalled();
    expect(classroomService.learningItems).not.toHaveBeenCalled();
  });

  it("loads Published once for repeated allocations and handles a missing snapshot", async () => {
    vi.mocked(classroomService.allocations).mockResolvedValue(["one", "two"].map(allocationId => ({
      allocationId, classId: "class-1", roadmapId: "missing", assignedBy: "teacher-1", createdAt: "", updatedAt: "",
    })));
    vi.mocked(RoadmapService.getCurrentPublishedRoadmap).mockRejectedValue({ response: { status: 404 } });
    open("/classes/class-1");
    await screen.findAllByText("No Published content");
    expect(RoadmapService.getCurrentPublishedRoadmap).toHaveBeenCalledTimes(1);
  });

  it("assigns a Published roadmap to the selected group and retains errors on failure", async () => {
    const group = { groupId: "group-1", classId: "class-1", name: "Group one", members: [], createdAt: "", updatedAt: "" };
    vi.mocked(classroomService.groups).mockResolvedValue([group]);
    vi.mocked(RoadmapService.getMyRoadmap).mockResolvedValue({ code: 1000, result: { data: [{ id: "roadmap-1" }] } } as never);
    vi.mocked(classroomService.createAllocation).mockRejectedValueOnce(new Error("Allocation failed"));
    open("/classes/class-1");
    await screen.findByRole("option", { name: "Java basics" });
    fireEvent.change(screen.getByLabelText("Published roadmap"), { target: { value: "roadmap-1" } });
    fireEvent.change(screen.getByLabelText("Assign to"), { target: { value: "group-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Assign roadmap" }));
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Allocation failed");
    expect(classroomService.createAllocation).toHaveBeenCalledWith("class-1", "roadmap-1", "group-1");
    expect((screen.getByLabelText("Published roadmap") as HTMLSelectElement).value).toBe("roadmap-1");
  });
  it("creates a class and opens the persisted detail", async () => {
    vi.mocked(classroomService.create).mockResolvedValue(classroom);
    open("/classes");
    fireEvent.click(screen.getByRole("button", { name: "Create class" }));
    fireEvent.change(screen.getByLabelText("Class name"), { target: { value: " Java A " } });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Learn together" } });
    fireEvent.click(screen.getByRole("button", { name: "Save class" }));
    await screen.findByRole("heading", { name: "Java A" });
    expect(classroomService.create).toHaveBeenCalledWith({ name: "Java A", description: "Learn together", bannerId: "mathematics" });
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
    expect(screen.getByRole("button", { name: "Join a class" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Create class" })).toBeNull();
  });

  it("opens join in a dialog and clears the code after closing", async () => {
    auth.keycloak.tokenParsed.realm_access.roles = ["STUDENT"];
    open("/classes");
    screen.getByRole("button", { name: "Join a class" }).focus();
    fireEvent.click(screen.getByRole("button", { name: "Join a class" }));
    await screen.findByRole("dialog", { name: "Join a class" });
    const input = screen.getByLabelText("Class code");
    expect(document.activeElement).toBe(input);
    fireEvent.change(input, { target: { value: "unused-code" } });
    fireEvent.click(screen.getByRole("button", { name: "Close join class" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Join a class" }));
    fireEvent.click(screen.getByRole("button", { name: "Join a class" }));
    expect((await screen.findByLabelText("Class code") as HTMLInputElement).value).toBe("");
    expect(classroomService.join).not.toHaveBeenCalled();
  });

  it("reviews and joins a class through the dialog without a separate join page", async () => {
    auth.keycloak.tokenParsed.realm_access.roles = ["STUDENT"];
    vi.mocked(classroomService.preview).mockResolvedValue({ name: "Java A", description: "", joined: false });
    vi.mocked(classroomService.join).mockResolvedValue({ ...classroom, owner: false });
    open("/classes");
    fireEvent.click(screen.getByRole("button", { name: "Join a class" }));
    fireEvent.change(await screen.findByLabelText("Class code"), { target: { value: " invite-code " } });
    fireEvent.click(screen.getByRole("button", { name: "Review invitation" }));
    await screen.findByText("You have not joined this class yet.");
    expect(classroomService.join).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Confirm and join" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await screen.findByRole("heading", { name: "Java A" });
    expect(classroomService.join).toHaveBeenCalledWith("invite-code");
    expect(screen.queryByRole("dialog")).toBeNull();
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
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByRole("heading", { name: "Java A" })).toBeTruthy();
  });

  it("edits a class and replaces the visible detail with the server response", async () => {
    vi.mocked(classroomService.edit).mockResolvedValue({ ...classroom, name: "Java B" });
    open("/classes/class-1");
    fireEvent.click(await screen.findByRole("button", { name: "Edit class" }));
    fireEvent.change(screen.getByLabelText("Class name"), { target: { value: "Java B" } });
    fireEvent.click(screen.getByRole("button", { name: "Save class" }));
    await screen.findByRole("heading", { name: "Java B" });
    expect(classroomService.edit).toHaveBeenCalledWith("class-1", { name: "Java B", description: "Learn together", academicTerm: "", expectedRevision: 0, requestId: expect.any(String) });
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
    expect(screen.queryByRole("button", { name: "Assign assignment" })).toBeNull();
    expect(screen.getByRole("link", { name: "Open roadmap" }).getAttribute("href")).toContain("classId=class-1");
    expect(screen.getByRole("link", { name: "Open roadmap" }).getAttribute("href")).toContain("allocationId=allocation-1");
    fireEvent.click(screen.getByRole("button", { name: "Details" }));
    expect(screen.getByRole("button", { name: "Hide details" })).toBeTruthy();
  });

  it("shows the assigned group name for each group allocation", async () => {
    vi.mocked(classroomService.groups).mockResolvedValue([{ groupId: "group-1", classId: "class-1", name: "Nhóm Alpha", members: [], createdAt: "", updatedAt: "" }]);
    vi.mocked(classroomService.allocations).mockResolvedValue([{ allocationId: "allocation-1", classId: "class-1", roadmapId: "roadmap-1", groupId: "group-1", assignedBy: "teacher-1", createdAt: "", updatedAt: "" }]);
    open("/classes/class-1");
    expect(await screen.findByText("Nhóm Alpha", { selector: "span" })).toBeTruthy();
    expect(screen.queryByText("Whole class", { selector: "p" })).toBeNull();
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
    vi.mocked(RoadmapService.getCurrentPublishedRoadmap).mockRejectedValue({ response: { status: 403 } });
    vi.mocked(RoadmapService.getAccessibleRoadmaps)
      .mockResolvedValueOnce({ code: 1000, result: { totalPages: 2, data: [
        { id: "roadmap-1", classId: "other-class", allocationId: "other-allocation", name: "Other class roadmap" },
      ] } } as never)
      .mockResolvedValueOnce({ code: 1000, result: { totalPages: 2, data: [
        { id: "roadmap-1", classId: "class-1", allocationId: "student-allocation", name: "Java basics assigned in class", hasPublished: true },
      ] } } as never);
    open("/classes/class-1");
    await screen.findByText("Java basics assigned in class");
    expect(RoadmapService.getAccessibleRoadmaps).toHaveBeenLastCalledWith({ page: 2, size: 100 });
    expect(RoadmapService.getCurrentPublishedRoadmap).not.toHaveBeenCalled();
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

  it("renders the student roster and groups with distinct React keys", async () => {
    auth.keycloak.tokenParsed.realm_access.roles = ["STUDENT"];
    vi.mocked(classroomService.get).mockResolvedValue({ ...classroom, owner: false, joinCode: undefined });
    vi.mocked(classroomService.groups).mockResolvedValue([]);
    const consoleError = vi.spyOn(console, "error");
    try {
      open("/classes/class-1");
      fireEvent.click(await screen.findByRole("link", { name: "Students & groups" }));
      await screen.findByText("Student One");
      await waitFor(() => expect(classroomService.groups).toHaveBeenCalledWith("class-1"));
      expect(consoleError.mock.calls.flat().join(" ")).not.toContain("same key");
    } finally {
      consoleError.mockRestore();
    }
  });

  it("lets a student leave after confirmation and returns to the class list", async () => {
    auth.keycloak.tokenParsed.realm_access.roles = ["STUDENT"];
    vi.mocked(classroomService.get).mockResolvedValue({ ...classroom, owner: false, joinCode: undefined });
    vi.mocked(classroomService.leave).mockResolvedValue({ code: 1000 });
    open("/classes/class-1");
    await screen.findByRole("heading", { name: "Java A" });
    expect(screen.queryByRole("button", { name: "Leave class" })).toBeNull();
    fireEvent.click(screen.getByRole("link", { name: "Settings" }));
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
