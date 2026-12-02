import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import LearningKitPanel from "./LearningKitPanel";

const mocks = vi.hoisted(() => ({
  studentPlacements: vi.fn(), placements: vi.fn(), publishedAllocation: vi.fn(),
  getAvailableQuizzes: vi.fn(), getStudentWorkspace: vi.fn(), getPublishedSetsForRoadmap: vi.fn(),
  studyOpen: vi.fn(),
}));
vi.mock("../../../classes/class.service", () => ({ classroomService: {
  studentPlacements: mocks.studentPlacements, placements: mocks.placements, publishedAllocation: mocks.publishedAllocation,
} }));
vi.mock("../../../../service/quiz.service", () => ({ QuizService: {
  getAvailableQuizzes: mocks.getAvailableQuizzes,
  getQuizById: vi.fn(async (id: string) => ({ result: { id, title: id } })),
} }));
vi.mock("../../../../service/assignment.service", () => ({ AssignmentService: {
  getStudentWorkspace: mocks.getStudentWorkspace, mapAssignments: (rows: unknown[]) => rows,
} }));
vi.mock("../../../../service/flashcard.service", () => ({ FlashcardService: {
  getPublishedSetsForRoadmap: mocks.getPublishedSetsForRoadmap, startPublishedSession: vi.fn(),
} }));
vi.mock("../../../../service/roadmap.service", () => ({ RoadmapService: { getCurrentPublishedRoadmap: vi.fn() } }));
vi.mock("../../../../service/resource-study.service", () => ({ resourceStudyService: { open: mocks.studyOpen } }));
vi.mock("./VideoGateEditor", () => ({
  default: ({ attachment }: { attachment: { assetId: string } }) => <div data-testid="video-gate">{attachment.assetId}</div>,
}));

describe("LearningKitPanel class allocation projection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.studentPlacements.mockResolvedValue([
      { logicalActivityId: "shared-assignment", scope: "ROADMAP", nodeId: null, assetType: "ASSIGNMENT", assetId: "class-replacement", position: 0, active: true, overridesSharedActivity: true },
      { logicalActivityId: "class-flashcard", scope: "ROADMAP", nodeId: null, assetType: "FLASHCARD", assetId: "class-flashcard", position: 1, active: true },
    ]);
    mocks.publishedAllocation.mockResolvedValue({ published: {
      roadmapId: "roadmap-1", checkpointId: "cp-1", checkpointSequence: 1, name: "Biology", category: null,
      nodes: [{ nodeId: "node-1", label: "Cell structure", resources: [] }], edges: [],
      attachments: [{ logicalActivityId: "shared-assignment", scope: "ROADMAP", nodeId: null, assetType: "ASSIGNMENT", assetId: "shared-assignment", position: 0 }],
    } });
    mocks.getAvailableQuizzes.mockResolvedValue({ result: { data: [], totalPages: 1 } });
    mocks.getStudentWorkspace.mockResolvedValue({ result: { data: [{ id: "class-replacement", title: "Class replacement", description: "For this class", type: "text" }], totalPages: 1 } });
    mocks.getPublishedSetsForRoadmap.mockResolvedValue({ result: [{ id: "class-flashcard", title: "Class flashcards", cardCount: 4 }] });
  });

  it("shows only active placements from the selected allocation alongside the Published roadmap", async () => {
    render(<MemoryRouter><LearningKitPanel roadmapId="roadmap-1" classId="class-1" allocationId="allocation-2" isTeacher={false} onClose={vi.fn()} onNavigateToNode={vi.fn()}/></MemoryRouter>);

    expect(await screen.findByText("Roadmap activities")).toBeTruthy();
    await waitFor(() => expect(mocks.studentPlacements).toHaveBeenCalledWith("class-1", "allocation-2"));
    expect(mocks.publishedAllocation).toHaveBeenCalledWith("class-1", "allocation-2");
    expect(screen.getByText("Class replacement")).toBeTruthy();
    expect(screen.getByText("Class flashcards")).toBeTruthy();
    expect(screen.queryByText("shared-assignment")).toBeNull();
    expect(screen.getByText(/Class activities included/)).toBeTruthy();
  });

  const quizSnapshot = {
    roadmapId: "roadmap-1", checkpointId: "cp-1", checkpointSequence: 1, name: "Biology", category: null, nodes: [], edges: [],
    attachments: [{ logicalActivityId: "shared-quiz", scope: "ROADMAP" as const, nodeId: null, assetType: "QUIZ" as const, assetId: "shared-quiz", position: 0 }],
  };

  it.each([[true, 1], [false, 0]])("offers the shared video condition only to the roadmap owner (%s)", async (canManagePublished, controls) => {
    render(<MemoryRouter><LearningKitPanel roadmapId="roadmap-1" publishedSnapshot={quizSnapshot} isTeacher
      canManagePublished={canManagePublished} onClose={vi.fn()} onNavigateToNode={vi.fn()} /></MemoryRouter>);

    expect(await screen.findByText("Roadmap activities")).toBeTruthy();
    expect(screen.queryAllByTestId("video-gate")).toHaveLength(controls);
  });

  it("lets a class teacher who is not the owner configure only the class quiz", async () => {
    mocks.placements.mockResolvedValue([
      { id: "placement-1", logicalActivityId: "class-quiz", scope: "ROADMAP", nodeId: null, assetType: "QUIZ", assetId: "class-quiz", position: 1, active: true },
    ]);
    render(<MemoryRouter><LearningKitPanel roadmapId="roadmap-1" classId="class-1" allocationId="allocation-2"
      publishedSnapshot={quizSnapshot} isTeacher onClose={vi.fn()} onNavigateToNode={vi.fn()} /></MemoryRouter>);

    expect(await screen.findByText("Roadmap activities")).toBeTruthy();
    expect(screen.getAllByTestId("video-gate").map((item) => item.textContent)).toEqual(["class-quiz"]);
  });

  it("keeps teacher preview outside learner activity tracking", async () => {
    const publishedSnapshot = {
      roadmapId: "roadmap-1", checkpointId: "cp-1", checkpointSequence: 1, name: "Biology", category: null,
      nodes: [{ nodeId: "node-1", label: "Cell structure", style: {
        position: { x: 0, y: 0 }, measured: { width: 1, height: 1 }, type: "default", decoration: undefined,
      }, resources: [
        { resourceId: "pdf-1", fileId: "file-1", kind: "PDF", title: "Lesson PDF", order: 0 },
      ] }], edges: [], attachments: [],
    };
    render(<MemoryRouter><LearningKitPanel roadmapId="roadmap-1" publishedSnapshot={publishedSnapshot}
      isTeacher onClose={vi.fn()} onNavigateToNode={vi.fn()} /></MemoryRouter>);

    expect(await screen.findByText("Lesson PDF")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Open" })).toBeTruthy();
    expect(mocks.studyOpen).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog", { name: "Đọc Lesson PDF" })).toBeNull();
  });
});
