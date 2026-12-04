import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ClassesPage from "./ClassesPage";
import ClassDetailPage from "./ClassDetailPage";
import ClassAllocationWorkspacePage from "./ClassAllocationWorkspacePage";
import JoinClassPage from "./JoinClassPage";
import { classroomService, type Classroom } from "../../features/classes/class.service";
import { RoadmapService } from "../../service/roadmap.service";

const auth = vi.hoisted(() => ({ keycloak: { tokenParsed: { sub: "s1", realm_access: { roles: ["TEACHER"] } } } }));
vi.mock("../../components/Header/MainHeader", () => ({ default: ({ children }: { children: React.ReactNode }) => <header>{children}</header> }));
vi.mock("../../lib/keycloak-provider", () => ({ useKeycloak: () => auth }));
vi.mock("../../features/classes/class.service", () => ({
  classroomService: { progress: vi.fn(), upcoming: vi.fn(), recentContent: vi.fn(), submissions: vi.fn(), studentLearning: vi.fn(), leaderboard: vi.fn().mockResolvedValue([]), dashboard: vi.fn(), studentLeaderboard: vi.fn(), setStudentLeaderboard: vi.fn(), list: vi.fn(), get: vi.fn(), create: vi.fn(), edit: vi.fn(), preview: vi.fn(), join: vi.fn(), leave: vi.fn(), remove: vi.fn(), groups: vi.fn(), createGroup: vi.fn(), editGroup: vi.fn(), deleteGroup: vi.fn(), announcements: vi.fn(), announcementPage: vi.fn(), announce: vi.fn(), retryAnnouncement: vi.fn(), allocations: vi.fn(), createAllocation: vi.fn(), publishedAllocation: vi.fn(), placements: vi.fn(), addPlacement: vi.fn(), changeHistory: vi.fn(), redoRequirements: vi.fn(), requestRedo: vi.fn(), learningItems: vi.fn(), activityResultHistory: vi.fn() },
  classError: (e: Error) => e.message,
}));
vi.mock("../../service/roadmap.service", () => ({ RoadmapService: { getMyRoadmap: vi.fn(), getCurrentPublishedRoadmap: vi.fn() } }));
vi.mock("../../features/classes/StudentLearningPlan", () => ({ default: ({ allocationId, studentId, readOnly }: { allocationId: string; studentId: string; readOnly: boolean }) => <p>{`Teacher outline for ${studentId} at ${allocationId}${readOnly ? " (read-only)" : ""}`}</p> }));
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
    <Route path="/classes/:classId/roadmaps/:allocationId" element={<ClassAllocationWorkspacePage />} />
    <Route path="/classes/:classId" element={<ClassDetailPage />} />
  </Routes><RouteLocation /></MemoryRouter>);
}
function RouteLocation() { const location = useLocation(); return <output data-testid="route-location">{location.pathname}{location.search}</output>; }

beforeEach(() => {
  vi.resetAllMocks();
  auth.keycloak.tokenParsed.realm_access.roles = ["TEACHER"];
  vi.mocked(classroomService.list).mockResolvedValue([]);
  vi.mocked(classroomService.progress).mockResolvedValue({});
  vi.mocked(classroomService.leaderboard).mockResolvedValue([]);
  vi.mocked(classroomService.dashboard).mockResolvedValue({ studentCount: 1, progress: { completed: 0, total: 0, status: "NO_DATA" }, roadmaps: [], upcomingDeadlines: [], pendingReviewCount: 0, overdueStudents: 0 });
  vi.mocked(classroomService.submissions).mockResolvedValue([]);
  vi.mocked(classroomService.studentLearning).mockResolvedValue({ studentId: "s1", studentName: "Student One", roadmaps: [], submissions: [], activityHistory: [] });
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
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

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

  it("shows the teacher profile and preserves the allocation and resource in a recent-content link", async () => {
    vi.mocked(classroomService.list).mockResolvedValue([{ ...classroom,
      teacherProfile: { displayName: "Cô Lan", avatarUrl: "/missing-avatar.png" } }]);
    vi.mocked(classroomService.recentContent).mockResolvedValue([{
      type: "RESOURCE_PUBLISHED", classId: classroom.classId, className: classroom.name,
      roadmapId: "roadmap", allocationId: "allocation", title: "Resource Java",
      occurredAt: "2026-11-18T06:00:00Z", nodeId: "topic", resourceId: "pdf",
    }]);
    open("/classes");
    const link = await screen.findByRole("link", { name: /^Resource Java/ });
    expect(link.getAttribute("href")).toBe("/roadmap/roadmap?classId=class-1&allocationId=allocation&nodeId=topic&resourceId=pdf");
    expect(screen.getByText("Cô Lan")).toBeTruthy();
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
    fireEvent.click(await screen.findByRole("link", { name: "Roadmaps" }));
    await screen.findByText("No Published content");
    expect(screen.getByText(/Its owner needs to publish a version/)).toBeTruthy();
    expect(screen.queryByRole("option", { name: "Unpublished course" })).toBeNull();
    expect(screen.getByRole("option", { name: "Published course" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Open roadmap for this class" }).getAttribute("href")).toBe("/roadmap/draft-roadmap?classId=class-1&allocationId=allocation-1");
    expect(screen.queryByRole("link", { name: "Open editor to publish" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Manage" })).toBeNull();
    expect(screen.getByRole("link", { name: "Class assignments" }).getAttribute("href"))
      .toBe("/assignments/teacher?classId=class-1&roadmapId=draft-roadmap&allocationId=allocation-1&tab=activities");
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
    fireEvent.click(await screen.findByRole("link", { name: "Roadmaps" }));
    await screen.findAllByText("No Published content");
    expect(RoadmapService.getCurrentPublishedRoadmap).toHaveBeenCalledTimes(1);
  });

  it("creates a whole-class allocation without a group selector and retains errors", async () => {
    vi.mocked(RoadmapService.getMyRoadmap).mockResolvedValue({ code: 1000, result: { data: [{ id: "roadmap-1" }] } } as never);
    vi.mocked(classroomService.createAllocation).mockRejectedValueOnce(new Error("Allocation failed"));
    open("/classes/class-1");
    fireEvent.click(await screen.findByRole("link", { name: "Roadmaps" }));
    await screen.findByRole("option", { name: "Java basics" });
    fireEvent.change(screen.getByLabelText("Published roadmap"), { target: { value: "roadmap-1" } });
    expect(screen.queryByLabelText("Assign to")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Assign roadmap" }));
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Allocation failed");
    expect(classroomService.createAllocation).toHaveBeenCalledWith("class-1", "roadmap-1", null);
    expect((screen.getByLabelText("Published roadmap") as HTMLSelectElement).value).toBe("roadmap-1");
  });

  it("assigns a Published roadmap to the selected group", async () => {
    vi.mocked(RoadmapService.getMyRoadmap).mockResolvedValue({ code: 1000, result: { data: [{ id: "roadmap-1" }] } } as never);
    vi.mocked(classroomService.groups).mockResolvedValue([{ groupId: "group-1", classId: "class-1", name: "Group Alpha", members: [], createdAt: "", updatedAt: "" }]);
    vi.mocked(classroomService.createAllocation).mockResolvedValue({ allocationId: "allocation-1", classId: "class-1", roadmapId: "roadmap-1", groupId: "group-1", assignedBy: "teacher-1", createdAt: "", updatedAt: "" });
    open("/classes/class-1");
    fireEvent.click(await screen.findByRole("link", { name: "Roadmaps" }));
    await screen.findByRole("option", { name: "Java basics" });
    fireEvent.change(screen.getByLabelText("Published roadmap"), { target: { value: "roadmap-1" } });
    fireEvent.change(screen.getByLabelText("Assign to group"), { target: { value: "group-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Assign roadmap" }));
    await waitFor(() => expect(classroomService.createAllocation).toHaveBeenCalledWith("class-1", "roadmap-1", "group-1"));
  });
  it("creates a class and opens the persisted detail", async () => {
    vi.mocked(classroomService.create).mockResolvedValue(classroom);
    open("/classes");
    fireEvent.click(screen.getByRole("button", { name: "Create class" }));
    fireEvent.change(screen.getByLabelText("Class name"), { target: { value: " Java A " } });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Learn together" } });
    fireEvent.click(screen.getByRole("button", { name: "Save class" }));
    await screen.findByRole("heading", { name: "Java A" });
    expect(classroomService.create).toHaveBeenCalledWith({ name: "Java A", description: "Learn together", classColor: "blue", bannerId: "mathematics" });
    fireEvent.click(screen.getByRole("link", { name: "Students" }));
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

  it("creates a class with a selected preset color and previews a long class name", async () => {
    const longName = "Advanced Vietnamese Mathematics Class";
    vi.mocked(classroomService.create).mockResolvedValue({ ...classroom, name: longName, classColor: "rose" });
    vi.mocked(classroomService.get).mockResolvedValue({ ...classroom, name: longName, classColor: "rose" });
    open("/classes");
    fireEvent.click(screen.getByRole("button", { name: "Create class" }));
    fireEvent.change(screen.getByLabelText("Class name"), { target: { value: longName } });
    expect(screen.getByText("AV").className).toContain("bg-primary-100");
    fireEvent.click(screen.getByRole("radio", { name: "Rose" }));
    expect(screen.getByText("AV").className).toContain("bg-rose-100");
    fireEvent.click(screen.getByRole("button", { name: "Save class" }));
    await screen.findByRole("heading", { name: longName });
    expect(classroomService.create).toHaveBeenCalledWith({ name: longName, description: "", classColor: "rose", bannerId: "mathematics" });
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
    fireEvent.click(await screen.findByRole("link", { name: "Settings" }));
    fireEvent.click(screen.getByRole("button", { name: "Edit details" }));
    fireEvent.change(screen.getByLabelText("Class name"), { target: { value: "Java B" } });
    fireEvent.click(screen.getByRole("button", { name: "Save class" }));
    await screen.findByRole("heading", { name: "Java B" });
    expect(classroomService.edit).toHaveBeenCalledWith("class-1", { name: "Java B", description: "Learn together", academicTerm: "", classColor: "blue", expectedRevision: 0, requestId: expect.any(String) });
  });

  it("restores the requested detail section from the URL", async () => {
    open("/classes/class-1?section=students");
    await screen.findByRole("heading", { name: "Students (1)" });
    expect(screen.getByRole("link", { name: "Students" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Roadmaps" }).getAttribute("aria-current")).toBeNull();
  });

  it("shows the teacher submissions tab and filters class submissions from the API", async () => {
    vi.mocked(classroomService.submissions).mockResolvedValue(Array.from({ length: 11 }, (_, index) => ({
      submissionId: `submission-${index + 1}`, studentId: "s1", studentName: "Student One", allocationId: "allocation-1",
      roadmapId: "roadmap-1", roadmapTitle: "Java basics", logicalActivityId: `activity-${index + 1}`, assignmentId: "assignment-1", title: `Practice ${index + 1}`,
      round: 2, submittedAt: "2026-11-29T10:00:00Z", deadlineAt: "2026-11-30T10:00:00Z", status: "PENDING",
      grade: null, late: false, missing: false,
    })));
    open("/classes/class-1?section=submissions&status=PENDING");
    expect(await screen.findByText("Practice 1")).toBeTruthy();
    expect(screen.queryByText("Practice 11")).toBeNull();
    expect(screen.getByRole("link", { name: "Submissions" }).getAttribute("aria-current")).toBe("page");
    expect((screen.getByLabelText("Filter submission state") as HTMLSelectElement).value).toBe("PENDING");
    fireEvent.click(screen.getByRole("button", { name: "Next submissions" }));
    expect(await screen.findByText("Practice 11")).toBeTruthy();
    expect(screen.getByText("Page 2 of 2 · 11 matching rows")).toBeTruthy();
    expect(classroomService.submissions).toHaveBeenCalledWith("class-1");
  });

  it("shows the teacher action-first overview with class metrics, deadlines, and leaderboard", async () => {
    vi.mocked(classroomService.dashboard).mockResolvedValue({
      studentCount: 1,
      progress: { completed: 3, total: 6, status: "AVAILABLE" },
      roadmaps: [{ roadmapId: "roadmap-1", allocationId: "allocation-1", title: "Java basics", completed: 3, total: 6, status: "AVAILABLE" }],
      upcomingDeadlines: [{ allocationId: "allocation-1", logicalActivityId: "activity-1", activityType: "ASSIGNMENT", title: "Loops practice", dueAt: "2026-12-02T10:00:00Z", submittedStudents: 1, assignedStudents: 1 }],
      pendingReviewCount: 2, overdueStudents: 1,
    });
    vi.mocked(classroomService.leaderboard).mockResolvedValue([{
      studentId: "s1", displayName: "Student One", rank: 1, score: 86.25, provisional: false,
      learningProgress: 75, quizPerformance: 90, assignmentPerformance: 80, onTimeCompletion: 100,
    }]);
    open("/classes/class-1");
    expect(await screen.findByText("Loops practice")).toBeTruthy();
    expect(screen.getAllByText("50%")).toHaveLength(2);
    expect(screen.getByText("2", { selector: "p" })).toBeTruthy();
    expect(screen.getByText("Students with overdue assignments")).toBeTruthy();
    expect(screen.getByText("Java basics")).toBeTruthy();
    expect(screen.getByText("Class leaderboard")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Pending review 2 Current assignment submissions" })).toBeTruthy();
  });

  it("integrates the read-only learning outline without calling the failing student history API", async () => {
    vi.mocked(classroomService.allocations).mockResolvedValue([{
      allocationId: "allocation-1", classId: "class-1", roadmapId: "roadmap-1", assignedBy: "teacher-1", createdAt: "", updatedAt: "",
    }]);
    open("/classes/class-1?section=students");
    expect(await screen.findByRole("heading", { name: "Students (1)" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Progress" }));
    expect(await screen.findByRole("heading", { name: "Student One · Learning progress" })).toBeTruthy();
    expect(await screen.findByText("Teacher outline for s1 at allocation-1 (read-only)")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Students (1)" })).toBeTruthy();
    expect(screen.queryByText("Uncategorized error")).toBeNull();
    expect(classroomService.studentLearning).not.toHaveBeenCalled();
  });

  it("keeps section navigation keyboard focusable with a visible focus style", async () => {
    open("/classes/class-1");
    const sectionLink = await screen.findByRole("link", { name: "Students" });
    sectionLink.focus();
    expect(document.activeElement).toBe(sectionLink);
    expect(sectionLink.className).toContain("focus-visible:outline");
  });

  it("counts new announcements and records the latest read time", async () => {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
    const storageKey = "memap:class-announcements-seen:s1:class-1";
    const storage = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) });
    const item = { announcementId: "a1", classId: "class-1", title: "Class update", body: "Hello", createdAt: "2026-10-23T00:00:00Z" };
    vi.mocked(classroomService.get).mockResolvedValue({ ...classroom, owner: false });
    vi.mocked(classroomService.announcements).mockResolvedValue([item]);
    vi.mocked(classroomService.announcementPage).mockResolvedValue({ items: [item] });
    const firstVisit = open("/classes/class-1");
    fireEvent.click(await screen.findByRole("link", { name: /Announcements.*1 new/ }));
    await screen.findByText("Class update");
    await waitFor(() => expect(storage.get(storageKey)).toBe(String(Date.parse(item.createdAt))));
    firstVisit.unmount();

    vi.mocked(classroomService.announcements).mockResolvedValue([item, { ...item, announcementId: "a2", createdAt: "2026-10-24T00:00:00Z" }]);
    open("/classes/class-1");
    await screen.findByRole("link", { name: /Announcements.*1 new/ });
  });

  it("uses a compact class header and role-appropriate default sections", async () => {
    vi.mocked(classroomService.get).mockResolvedValue({ ...classroom, classColor: "teal" });
    const { container } = open("/classes/class-1");
    await screen.findByRole("heading", { name: "Java A" });
    expect(screen.getByRole("link", { name: "Overview" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Learning Progress" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "My classes" })).toBeTruthy();
    expect(screen.getByText("JA").className).toContain("bg-white/15");
    expect(container.querySelector("header img")?.getAttribute("alt")).toBe("");
    expect(screen.getByRole("link", { name: "Announcements" })).toBeTruthy();

    cleanup();
    auth.keycloak.tokenParsed.realm_access.roles = ["STUDENT"];
    vi.mocked(classroomService.get).mockResolvedValue({ ...classroom, owner: false, joinCode: undefined });
    open("/classes/class-1");
    await screen.findByRole("heading", { name: "Java A" });
    expect(screen.getByRole("link", { name: "Overview" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Roadmaps" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Students" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Learning Progress" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Settings" })).toBeNull();
    expect(screen.queryByText("Student One")).toBeNull();
  });

  it("shows class-wide progress to its teacher and personal progress to a student", async () => {
    vi.mocked(classroomService.progress).mockResolvedValue({ "class-1": { scope: "CLASS", completed: 3, total: 8, calculatedAt: "2026-11-29T00:00:00Z" } });
    vi.mocked(classroomService.dashboard).mockResolvedValue({ studentCount: 1, progress: { completed: 3, total: 8, status: "AVAILABLE" },
      roadmaps: [{ roadmapId: "roadmap-1", allocationId: "allocation-1", title: "Java basics", completed: 3, total: 8, status: "AVAILABLE" }], upcomingDeadlines: [], pendingReviewCount: 0, overdueStudents: 0 });
    open("/classes/class-1");
    expect(await screen.findByText("3 of 8 required nodes")).toBeTruthy();
    expect(screen.getByText("Class progress")).toBeTruthy();
    expect(classroomService.dashboard).toHaveBeenCalledWith("class-1");

    cleanup();
    auth.keycloak.tokenParsed.realm_access.roles = ["STUDENT"];
    vi.mocked(classroomService.get).mockResolvedValue({ ...classroom, owner: false, joinCode: undefined });
    vi.mocked(classroomService.progress).mockResolvedValue({ "class-1": { scope: "PERSONAL", completed: 2, total: 3, calculatedAt: "2026-11-29T00:00:00Z" } });
    open("/classes/class-1");
    expect(await screen.findByText("2 / 3 chủ đề đã hoàn thành")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Tiến độ của bạn" })).toBeTruthy();
    expect(screen.queryByText("Student One")).toBeNull();
  });

  it("distinguishes missing progress data from unavailable progress", async () => {
    vi.mocked(classroomService.dashboard).mockResolvedValue({ studentCount: 1, progress: { completed: 0, total: 0, status: "NO_DATA" }, roadmaps: [], upcomingDeadlines: [], pendingReviewCount: 0, overdueStudents: 0 });
    open("/classes/class-1");
    expect(await screen.findByText("No applicable roadmap progress data yet.")).toBeTruthy();

    cleanup();
    vi.mocked(classroomService.progress).mockResolvedValue({ "class-1": { scope: "CLASS", completed: 0, total: 0, calculatedAt: "2026-11-29T00:00:00Z", status: "UNAVAILABLE" } });
    vi.mocked(classroomService.dashboard).mockResolvedValue({ studentCount: 1, progress: { completed: 0, total: 0, status: "UNAVAILABLE" }, roadmaps: [{ roadmapId: "roadmap-1", allocationId: "allocation-1", title: "Unavailable", completed: 0, total: 0, status: "UNAVAILABLE" }], upcomingDeadlines: [], pendingReviewCount: 0, overdueStudents: 0 });
    open("/classes/class-1");
    expect(await screen.findByText("Published data unavailable")).toBeTruthy();
    expect(screen.queryByText("No applicable roadmap progress data yet.")).toBeNull();
  });

  it("shows the current Published roadmap for an allocation without a version switcher", async () => {
    const allocation = { allocationId: "allocation-1", classId: "class-1", roadmapId: "roadmap-1", roadmapVersionId: null, assignedBy: "teacher-1", createdAt: "2026-10-22", updatedAt: "2026-10-22" };
    vi.mocked(classroomService.allocations).mockResolvedValue([allocation]);
    vi.mocked(RoadmapService.getCurrentPublishedRoadmap).mockResolvedValue({ code: 1000, result: { roadmapId: "roadmap-1", name: "Java current", nodes: [], edges: [], category: null } } as never);
    open("/classes/class-1");
    fireEvent.click(await screen.findByRole("link", { name: "Roadmaps" }));

    await screen.findByText("Java current");
    expect(screen.getByText("Current Published")).toBeTruthy();
    expect(screen.queryByRole("combobox", { name: "Published version" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Switch version" })).toBeNull();
    expect(screen.getByRole("link", { name: "Class assignments" }).getAttribute("href"))
      .toBe("/assignments/teacher?classId=class-1&roadmapId=roadmap-1&allocationId=allocation-1&tab=activities");
    expect(screen.getByRole("link", { name: "Open roadmap for this class" }).getAttribute("href")).toContain("classId=class-1");
    expect(screen.getByRole("link", { name: "Open roadmap for this class" }).getAttribute("href")).toContain("allocationId=allocation-1");
    expect(screen.queryByRole("link", { name: "Manage" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Details" })).toBeNull();
  });

  it("keeps a legacy group allocation labeled without changing its audience", async () => {
    vi.mocked(classroomService.allocations).mockResolvedValue([{ allocationId: "allocation-1", classId: "class-1", roadmapId: "roadmap-1", groupId: "group-1", assignedBy: "teacher-1", createdAt: "", updatedAt: "" }]);
    open("/classes/class-1");
    fireEvent.click(await screen.findByRole("link", { name: "Roadmaps" }));
    expect(await screen.findByText("Legacy group allocation")).toBeTruthy();
    expect(classroomService.groups).toHaveBeenCalledWith("class-1");
  });

  it("links each allocation to its own management workspace and preserves identity", async () => {
    const allocations = ["allocation-1", "allocation-2"].map((allocationId) => ({
      allocationId, classId: "class-1", roadmapId: "roadmap-shared", roadmapVersionId: null,
      assignedBy: "teacher-1", createdAt: "2026-10-22", updatedAt: "2026-10-22",
    }));
    vi.mocked(classroomService.allocations).mockResolvedValue(allocations);
    vi.mocked(RoadmapService.getCurrentPublishedRoadmap).mockImplementation(async (id: string) => ({
      code: 1000, result: { roadmapId: id, name: `Course ${id}`, nodes: [], edges: [], category: null },
    } as never));
    open("/classes/class-1");
    fireEvent.click(await screen.findByRole("link", { name: "Roadmaps" }));
    await screen.findAllByText("Course roadmap-shared");

    expect(screen.queryAllByRole("link", { name: "Manage" })).toHaveLength(0);
    const assignmentLinks = screen.getAllByRole("link", { name: "Class assignments" });
    expect(assignmentLinks).toHaveLength(2);
    expect(assignmentLinks[0].getAttribute("href")).toContain("allocationId=allocation-1");
    expect(assignmentLinks[1].getAttribute("href")).toContain("allocationId=allocation-2");
    const openLinks = screen.getAllByRole("link", { name: "Open roadmap for this class" });
    expect(openLinks[0].getAttribute("href")).toContain("classId=class-1");
    expect(openLinks[0].getAttribute("href")).toContain("allocationId=allocation-1");
    expect(openLinks[1].getAttribute("href")).toContain("allocationId=allocation-2");
  });

  it("loads an allocation workspace directly and retains unrelated query context across tabs", async () => {
    vi.mocked(classroomService.allocations).mockResolvedValue([{
      allocationId: "allocation-1", classId: "class-1", roadmapId: "roadmap-1", assignedBy: "teacher-1", createdAt: "", updatedAt: "",
    }]);
    vi.mocked(classroomService.publishedAllocation).mockResolvedValue({ published: { name: "Java basics", nodes: [] } } as never);
    open("/classes/class-1/roadmaps/allocation-1?tab=schedule&returnTo=roadmaps");
    await screen.findByRole("heading", { name: "Java basics" });
    expect(screen.getByRole("button", { name: "Learning Plan" }).getAttribute("aria-current")).toBe("page");
    fireEvent.click(screen.getByRole("button", { name: "History" }));
    await waitFor(() => expect(screen.getByTestId("route-location").textContent).toBe("/classes/class-1/roadmaps/allocation-1?tab=history&returnTo=roadmaps"));
    expect(screen.getByRole("link", { name: "Open roadmap for this class" }).getAttribute("href")).toContain("classId=class-1&allocationId=allocation-1");
  });

  it("reports an unavailable allocation and routes students to the read-only Learning Plan", async () => {
    vi.mocked(classroomService.allocations).mockResolvedValue([]);
    open("/classes/class-1/roadmaps/missing");
    expect((await screen.findByRole("alert")).textContent).toContain("not available in this class");

    cleanup();
    auth.keycloak.tokenParsed.realm_access.roles = ["STUDENT"];
    vi.mocked(classroomService.get).mockResolvedValue({ ...classroom, owner: false, joinCode: undefined });
    vi.mocked(classroomService.allocations).mockResolvedValue([{
      allocationId: "student-allocation", classId: "class-1", roadmapId: "roadmap-1", assignedBy: "teacher-1", createdAt: "", updatedAt: "",
    }]);
    vi.mocked(classroomService.publishedAllocation).mockResolvedValue({ published: { nodes: [] } } as never);
    open("/classes/class-1/roadmaps/student-allocation?tab=activities");
    expect((await screen.findByRole("button", { name: "Learning Plan" })).getAttribute("aria-current")).toBe("page");
    expect(screen.queryByText("Class-only activities")).toBeNull();
    expect(screen.queryByRole("button", { name: "Add activity" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Add resource" })).toBeNull();
  });

  it("limits allocation management controls for a student", async () => {
    auth.keycloak.tokenParsed.realm_access.roles = ["STUDENT"];
    vi.mocked(classroomService.get).mockResolvedValue({ ...classroom, owner: false, joinCode: undefined });
    vi.mocked(classroomService.allocations).mockResolvedValue([{
      allocationId: "student-allocation", classId: "class-1", roadmapId: "roadmap-1", roadmapVersionId: "version-1",
      assignedBy: "teacher-1", createdAt: "2026-10-22", updatedAt: "2026-10-22",
    }]);
    open("/classes/class-1");
    fireEvent.click(await screen.findByRole("link", { name: "Roadmaps" }));
    await screen.findByText("Java basics");
    expect(screen.queryByRole("button", { name: "Assign roadmap" })).toBeNull();
    const allocationLink = screen.getByRole("link", { name: "View allocation" });
    expect(allocationLink.getAttribute("href")).toBe("/classes/class-1/roadmaps/student-allocation");
    fireEvent.click(allocationLink);
    await screen.findByRole("heading", { name: "Allocation overview" });
    expect(screen.queryByText("Class-only activities")).toBeNull();
    expect(screen.getByRole("link", { name: "Class assignments" }).getAttribute("href")).toContain("/assignments/student?");
    expect(screen.getByRole("link", { name: "Class assignments" }).getAttribute("href")).toContain("allocationId=student-allocation");
  });

  it("requires confirmation before removing a student and reloads the roster", async () => {
    vi.mocked(classroomService.remove).mockResolvedValue({ code: 1000 });
    open("/classes/class-1");
    fireEvent.click(await screen.findByRole("link", { name: "Students" }));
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
    expect(screen.getByRole("link", { name: "Overview" }).getAttribute("aria-current")).toBe("page");
    fireEvent.click(screen.getByRole("button", { name: "Options" }));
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
    vi.mocked(classroomService.get).mockResolvedValue({ ...classroom, owner: false, joinCode: undefined });
    open("/classes/join?code=invite-code");
    await screen.findByText("You have not joined this class yet.");
    expect(classroomService.preview).toHaveBeenCalledWith("invite-code");
    expect(classroomService.join).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Confirm and join" }));
    await waitFor(() => expect(classroomService.get).toHaveBeenCalledWith("class-1"));
    expect(await screen.findByRole("link", { name: "Overview" })).toBeTruthy();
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
    vi.mocked(classroomService.get).mockResolvedValue({ ...classroom, owner: false, joinCode: undefined });
    vi.mocked(classroomService.preview).mockResolvedValue({ name: "Java A", description: "", joined: true });
    open("/classes/join?code=invite-code");
    await screen.findByText("You have already joined this class.");
    fireEvent.click(screen.getByRole("button", { name: "Open class" }));
    await screen.findByRole("heading", { name: "Java A" });
    expect(screen.queryByRole("link", { name: "Students" })).toBeNull();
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
