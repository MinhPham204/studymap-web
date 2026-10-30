import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import AssignedRoadmaps from "./AssignedRoadmaps";
import AssignedRoadmapBoundary from "./AssignedRoadmapBoundary";
import AssignedNodeLearning from "./AssignedNodeLearning";
import { AssignedRoadmapContext, assignedRoadmapSnapshot, useAssignedRoadmap } from "./assigned-roadmap";
import { allocationService, type Allocation } from "../classes/allocation.service";
import { studyService, type StudyPlan } from "../classes/study.service";
import { classroomService } from "../classes/class.service";

vi.mock("../../store/hooks", () => ({ useAppSelector: (select: (state: unknown) => unknown) => select({ auth: { user: { profile: { id: "student" } } } }) }));
vi.mock("../classes/allocation.service", () => ({ allocationService: Object.fromEntries(["assigned", "detail", "startQuiz", "quizResults", "submitQuiz"].map(key => [key, vi.fn()])) }));
vi.mock("../classes/class.service", () => ({ classroomService: { get: vi.fn() }, classError: (error: Error) => error.message }));
vi.mock("../classes/study.service", () => ({ studyService: { plan: vi.fn(), progress: vi.fn(), tracking: vi.fn() }, studyContext: () => "scope" }));
vi.mock("../classes/useStudyHeartbeat", () => ({ default: () => vi.fn() }));
vi.mock("../classes/StudyPanel", () => ({ ResourceReader: ({ activity }: { activity: { title: string } }) => <p>{activity.title}</p> }));
vi.mock("../../service/storage.service", () => ({ storageService: {} }));

const allocation: Allocation = { classId: "c1", allocationId: "a1", roadmapId: "r1", versionId: "v1", name: "Java", groupId: null,
  contents: [{ kind: "QUIZ", contentId: "q1", nodeId: null, title: "Quiz" }], completionRequirements: "Learn", revision: 0, started: true, overdue: false,
  nodes: [{ nodeId: "n1", label: "Lesson", content: "Published lesson" }], edges: [],
  schedule: { startsAt: "2026-01-01T00:00:00Z", deadline: null, nodeDeadlines: {} } };
const plan: StudyPlan = { id: "a1:v1", revision: 0, configured: true, activities: [{ key: "QUIZ:q1", kind: "QUIZ", nodeId: "n1", title: "Quiz", url: null, required: true, durationSeconds: 0, quizIds: [] }] };
function Destination() { const location = useLocation(); return <p data-testid="location">{location.pathname}{location.search}</p>; }
function Snapshot() { const assigned = useAssignedRoadmap(); return <p>{assigned ? assignedRoadmapSnapshot(assigned.allocation).nodes[0]?.content : "Mutable source"}</p>; }
function route(url: string) { return render(<MemoryRouter initialEntries={[url]}><Routes><Route path="/roadmap/:id" element={<AssignedRoadmapBoundary><Snapshot /></AssignedRoadmapBoundary>} /></Routes></MemoryRouter>); }
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(allocationService.detail).mockResolvedValue(allocation);
  vi.mocked(classroomService.get).mockResolvedValue({ classId: "c1", name: "Class One", owner: false, students: [] } as unknown as Awaited<ReturnType<typeof classroomService.get>>);
  vi.mocked(studyService.plan).mockResolvedValue(plan);
  vi.mocked(studyService.tracking).mockResolvedValue([]);
  vi.mocked(studyService.progress).mockResolvedValue({ nodes: [], activities: [] } as unknown as Awaited<ReturnType<typeof studyService.progress>>);
});
afterEach(cleanup);

describe("assigned roadmaps use the existing roadmap flow", () => {
  it("does not embed a second flashcard study interface in a roadmap node", () => {
    const cards = { kind: "FLASHCARD" as const, contentId: "cards", nodeId: "n1", title: "Assigned cards" };
    render(<AssignedRoadmapContext.Provider value={{ allocation: { ...allocation, contents: [cards] }, plan, progress: null,
      className: "Class One", owner: false, refresh: vi.fn().mockResolvedValue(undefined) }}><AssignedNodeLearning nodeId="n1" /></AssignedRoadmapContext.Provider>);
    expect(screen.queryByRole("button", { name: "Học flashcard" })).toBeNull();
    expect(screen.queryByText("Assigned cards")).toBeNull();
  });
  it("shows both class allocations and opens the chosen class in the roadmap route", async () => {
    vi.mocked(allocationService.assigned).mockResolvedValue([{ ...allocation, className: "Class One" }, { ...allocation, classId: "c2", allocationId: "a2", className: "Class Two" }]);
    render(<MemoryRouter><AssignedRoadmaps /><Destination /></MemoryRouter>);
    await screen.findByText(/Class Two/);
    fireEvent.click(screen.getAllByText("Java")[1]);
    expect(screen.getByTestId("location").textContent).toBe("/roadmap/r1?classId=c2&allocationId=a2&legacyAllocation=true");
  });
  it("loads the authorized snapshot without falling back to the mutable source", async () => {
    route("/roadmap/r1?classId=c1&allocationId=a1&legacyAllocation=true");
    await screen.findByText("Published lesson");
    expect(allocationService.detail).toHaveBeenCalledWith("c1", "a1");
    expect(screen.queryByText("Mutable source")).toBeNull();
  });
  it("denies a substituted roadmap ID and never shows its source", async () => {
    route("/roadmap/other?classId=c1&allocationId=a1&legacyAllocation=true");
    await screen.findByRole("alert");
    expect(screen.queryByText("Published lesson")).toBeNull();
    expect(screen.queryByText("Mutable source")).toBeNull();
  });
  it("does not open content before the start date or after access is revoked", async () => {
    vi.mocked(allocationService.detail).mockResolvedValueOnce({ ...allocation, started: false });
    const view = route("/roadmap/r1?classId=c1&allocationId=a1&legacyAllocation=true");
    await screen.findByRole("alert");
    expect(studyService.plan).not.toHaveBeenCalled();
    view.unmount();
    vi.mocked(allocationService.detail).mockRejectedValueOnce(new Error("Access revoked"));
    route("/roadmap/r1?classId=c1&allocationId=a1&legacyAllocation=true");
    await screen.findByText("Access revoked");
    expect(screen.queryByText("Mutable source")).toBeNull();
  });
  it("keeps non-class roadmap access on its original path", () => {
    route("/roadmap/r1");
    expect(screen.getByText("Mutable source")).toBeTruthy();
    expect(allocationService.detail).not.toHaveBeenCalled();
  });
  it("submits a node quiz with the current class allocation, not the global quiz scope", async () => {
    vi.mocked(allocationService.startQuiz).mockResolvedValue({ attemptId: "attempt", attemptStatus: "IN_PROGRESS", questions: [{ id: "question", questionText: "Java?", questionType: "MULTIPLE_CHOICE", options: [{ id: "yes", optionText: "Yes" }] }] });
    vi.mocked(allocationService.submitQuiz).mockResolvedValue({ id: "attempt", score: 100 });
    vi.mocked(allocationService.quizResults).mockResolvedValue([{ id: "attempt", score: 100 }]);
    const refresh = vi.fn().mockResolvedValue(undefined);
    render(<AssignedRoadmapContext.Provider value={{ allocation, plan, progress: null, className: "Class One", owner: false, refresh }}><AssignedNodeLearning nodeId="n1" /></AssignedRoadmapContext.Provider>);
    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu / tiếp tục quiz" }));
    fireEvent.click(await screen.findByRole("radio", { name: "Yes" }));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: "Nộp quiz" }));
    await waitFor(() => expect(allocationService.submitQuiz).toHaveBeenCalledWith(expect.objectContaining({ classId: "c1", allocationId: "a1", versionId: "v1" }), expect.objectContaining({ contentId: "q1" }), "attempt", [{ questionId: "question", selectedOptionId: "yes" }]));
  });
});
