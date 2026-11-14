import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ContentLibraryPage from "./ContentLibraryPage";
import { AssignmentService } from "../service/assignment.service";
import { FlashcardService } from "../service/flashcard.service";
import { QuizService } from "../service/quiz.service";
import { RoadmapService } from "../service/roadmap.service";
import { classroomService } from "../features/classes/class.service";

vi.mock("../service/assignment.service", () => ({ AssignmentService: { getTeacherWorkspace: vi.fn(), duplicateAssignment: vi.fn() } }));
vi.mock("../service/flashcard.service", () => ({ FlashcardService: { getTeacherSets: vi.fn(), duplicateSet: vi.fn() } }));
vi.mock("../service/quiz.service", () => ({ QuizService: { getQuizzes: vi.fn(), duplicateQuiz: vi.fn() } }));
vi.mock("../service/roadmap.service", () => ({ RoadmapService: { getMyRoadmap: vi.fn(), getRoadmapDraft: vi.fn(), attachActivityToDraft: vi.fn(), createAndAttachDraftActivity: vi.fn(), getAssetUsage: vi.fn(), replaceDraftActivity: vi.fn(), getCurrentPublishedRoadmap: vi.fn(), replacePublishedActivity: vi.fn() } }));
vi.mock("../features/classes/class.service", () => ({ classroomService: { get: vi.fn(), overrideSharedActivity: vi.fn(), replacePlacement: vi.fn(), requestRedo: vi.fn() } }));

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(RoadmapService.getMyRoadmap).mockResolvedValue({ code: 1000, result: { data: [{ id: "r1", name: "Roadmap", nodes: [], edges: [], scope: "GROUP", category: null, ownerId: "t1", totalStar: 0 }] } } as never);
  vi.mocked(RoadmapService.getRoadmapDraft).mockResolvedValue({ code: 1000, result: { id: "r1", roadmapId: "r1", name: "Roadmap draft", nodes: [{ nodeId: "n1", label: "Node one" }], edges: [], scope: "GROUP", category: null, ownerId: "t1", totalStar: 0, checkpointSequence: 1 } } as never);
  vi.mocked(RoadmapService.attachActivityToDraft).mockResolvedValue({ code: 1000 } as never);
  vi.mocked(RoadmapService.createAndAttachDraftActivity).mockResolvedValue({ code: 1000, result: { assetType: "QUIZ", assetId: "q-new", title: "New quiz" } } as never);
  vi.mocked(RoadmapService.getAssetUsage).mockResolvedValue({ code: 1000, result: [] } as never);
  vi.mocked(RoadmapService.replaceDraftActivity).mockResolvedValue({ code: 1000 } as never);
  vi.mocked(QuizService.getQuizzes).mockResolvedValue({ code: 1000, result: { data: [{ id: "q1", title: "Quiz one", teacherId: "t1", visible: false, questionCount: 1 }] } } as never);
  vi.mocked(AssignmentService.getTeacherWorkspace).mockResolvedValue({ code: 1000, result: { data: [] } } as never);
  vi.mocked(FlashcardService.getTeacherSets).mockResolvedValue({ code: 1000, result: [] } as never);
  vi.mocked(classroomService.overrideSharedActivity).mockResolvedValue({ id: "override-1", logicalActivityId: "activity-1", events: [{ requestId: "change-1" }] } as never);
  vi.mocked(classroomService.get).mockResolvedValue({ classId: "c1", students: [{ userId: "s1", displayName: "Student" }] } as never);
});
afterEach(cleanup);

describe("ContentLibraryPage", () => {
  it("attaches a selected library quiz to the chosen Draft node", async () => {
    render(<MemoryRouter><ContentLibraryPage /></MemoryRouter>);
    await screen.findByText("Quiz one");
    fireEvent.change(screen.getByLabelText("Location"), { target: { value: "NODE" } });
    await screen.findByRole("option", { name: "Node one" });
    fireEvent.change(screen.getByLabelText("Node"), { target: { value: "n1" } });
    fireEvent.click(screen.getByRole("button", { name: "Attach to Draft" }));
    await waitFor(() => expect(RoadmapService.attachActivityToDraft).toHaveBeenCalledWith("r1", {
      assetType: "QUIZ", assetId: "q1", scope: "NODE", nodeId: "n1", position: 0,
    }));
    expect((await screen.findByRole("status")).textContent).toContain("Publish the roadmap");
  });

  it("creates a Quiz and attaches it to the selected Draft node through one request", async () => {
    render(<MemoryRouter><ContentLibraryPage /></MemoryRouter>);
    await screen.findByText("Quiz one");
    fireEvent.change(screen.getByLabelText("Location"), { target: { value: "NODE" } });
    await screen.findByRole("option", { name: "Node one" });
    fireEvent.change(screen.getByLabelText("Node"), { target: { value: "n1" } });
    fireEvent.click(screen.getByRole("button", { name: "Create here" }));
    fireEvent.change(screen.getByLabelText("Content title"), { target: { value: "New quiz" } });
    fireEvent.click(screen.getByRole("button", { name: "Create and attach to Draft" }));
    await waitFor(() => expect(RoadmapService.createAndAttachDraftActivity).toHaveBeenCalledWith("r1", {
      assetType: "QUIZ", scope: "NODE", nodeId: "n1", position: 0,
      quiz: { title: "New quiz", description: "", durationMinutes: 20, maxAttempts: 1, visible: false },
    }));
    expect((await screen.findByRole("status")).textContent).toContain("attached it to the Draft");
  });

  it("creates an independent copy through the Quiz library action", async () => {
    vi.mocked(QuizService.duplicateQuiz).mockResolvedValue({ code: 1000, result: { id: "q2" } } as never);
    render(<MemoryRouter><ContentLibraryPage /></MemoryRouter>);
    await screen.findByText("Quiz one");
    fireEvent.click(screen.getByRole("button", { name: "Duplicate to edit" }));
    await waitFor(() => expect(QuizService.duplicateQuiz).toHaveBeenCalledWith("q1", "Quiz one (copy)"));
    expect((await screen.findByRole("status")).textContent).toContain("own ID");
  });

  it("replaces only the selected Draft attachment after duplicating its source asset", async () => {
    vi.mocked(QuizService.duplicateQuiz).mockResolvedValue({ code: 1000, result: { id: "q2" } } as never);
    vi.mocked(RoadmapService.getAssetUsage).mockResolvedValue({ code: 1000, result: [{ state: "DRAFT", roadmapId: "r1", roadmapName: "Roadmap", usageId: "activity-1", logicalActivityId: "activity-1", scope: "NODE", nodeId: "n1" }] } as never);
    render(<MemoryRouter><ContentLibraryPage /></MemoryRouter>);
    await screen.findByText("Quiz one");
    fireEvent.click(screen.getByRole("button", { name: "Duplicate to edit" }));
    fireEvent.click(await screen.findByRole("button", { name: "Select location" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm replacement" }));
    await waitFor(() => expect(RoadmapService.replaceDraftActivity).toHaveBeenCalledWith("r1", "activity-1", {
      expectedAssetId: "q1", assetType: "QUIZ", newAssetId: "q2",
    }));
  });

  it("overrides a shared activity for only the selected allocation", async () => {
    vi.mocked(QuizService.duplicateQuiz).mockResolvedValue({ code: 1000, result: { id: "q2" } } as never);
    vi.mocked(RoadmapService.getAssetUsage).mockResolvedValue({ code: 1000, result: [
      { state: "ALLOCATION_SHARED", roadmapId: "r1", roadmapName: "Roadmap", usageId: "activity-1", logicalActivityId: "activity-1", scope: "NODE", nodeId: "n1", allocationId: "a1", classId: "c1" },
    ] } as never);
    render(<MemoryRouter><ContentLibraryPage /></MemoryRouter>);
    await screen.findByText("Quiz one");
    fireEvent.click(screen.getByRole("button", { name: "Duplicate to edit" }));
    fireEvent.click(await screen.findByRole("button", { name: "Replace for this class only" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm replacement" }));
    await waitFor(() => expect(classroomService.overrideSharedActivity).toHaveBeenCalledWith("c1", "a1", "activity-1", {
      requestId: expect.any(String), expectedAssetId: "q1", newAssetId: "q2", assetType: "QUIZ",
    }));
  });
});
