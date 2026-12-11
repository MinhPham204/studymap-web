import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import LearningKitPanel from "./LearningKitPanel";

const mocks = vi.hoisted(() => ({
  studentPlacements: vi.fn(), placements: vi.fn(), publishedAllocation: vi.fn(), learningItems: vi.fn(),
  getAvailableQuizzes: vi.fn(), getQuizById: vi.fn(), getStudentAttemptsForQuiz: vi.fn(), getActiveQuizAttempt: vi.fn(),
  getStudentWorkspace: vi.fn(), getAvailableSets: vi.fn(), startSession: vi.fn(),
  studyOpen: vi.fn(), studyEvidence: vi.fn(), classResources: vi.fn(),
}));
vi.mock("../../class-resources", async (importOriginal) => ({ ...(await importOriginal<typeof import("../../class-resources")>()), loadClassResources: mocks.classResources, loadItemConfigs: vi.fn().mockResolvedValue([]) }));
vi.mock("../../../classes/class.service", () => ({ classroomService: {
  studentPlacements: mocks.studentPlacements, placements: mocks.placements, publishedAllocation: mocks.publishedAllocation, learningItems: mocks.learningItems,
} }));
vi.mock("../../../../service/quiz.service", () => ({ QuizService: {
  getAvailableQuizzes: mocks.getAvailableQuizzes,
  getQuizById: mocks.getQuizById,
  getStudentAttemptsForQuiz: mocks.getStudentAttemptsForQuiz,
  getActiveQuizAttempt: mocks.getActiveQuizAttempt,
} }));
vi.mock("../../../../service/assignment.service", () => ({ AssignmentService: {
  getStudentWorkspace: mocks.getStudentWorkspace, mapAssignments: (rows: unknown[]) => rows,
} }));
vi.mock("../../../../service/flashcard.service", () => ({ FlashcardService: {
  getAvailableSets: mocks.getAvailableSets, startSession: mocks.startSession,
} }));
vi.mock("../../../../service/roadmap.service", () => ({ RoadmapService: { getCurrentPublishedRoadmap: vi.fn() } }));
vi.mock("../../../../service/resource-study.service", () => ({ resourceStudyService: { open: mocks.studyOpen, evidence: mocks.studyEvidence } }));
vi.mock("./ResourceStudyReader", () => ({ default: ({ onEvidenceChange, onClose }: {
  onEvidenceChange?: (value: { completedAt: string | null }) => void; onClose: () => void;
}) => <><button type="button" onClick={() => onEvidenceChange?.({ completedAt: "2026-11-25T12:04:22.026Z" })}>Emit completed evidence</button>
  <button type="button" onClick={onClose}>Close resource reader</button></> }));
vi.mock("./TrackedVideoPlayer", () => ({ default: ({ onEvidenceChange, onClose }: {
  onEvidenceChange?: (value: { completedAt: string | null }) => void; onClose: () => void;
}) => <><button type="button" onClick={() => onEvidenceChange?.({ completedAt: "2026-11-25T12:04:22.026Z" })}>Emit completed video evidence</button>
  <button type="button" onClick={onClose}>Close video player</button></> }));
vi.mock("./VideoGateEditor", () => ({
  default: ({ attachment }: { attachment: { assetId: string } }) => <div data-testid="video-gate">{attachment.assetId}</div>,
}));

describe("LearningKitPanel class allocation projection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.learningItems.mockResolvedValue([]);
    mocks.getQuizById.mockImplementation(async (id: string) => ({ result: { id, title: id } }));
    mocks.classResources.mockResolvedValue([]);
    mocks.studentPlacements.mockResolvedValue([
      { logicalActivityId: "shared-assignment", scope: "ROADMAP", nodeId: null, assetType: "ASSIGNMENT", assetId: "class-replacement", position: 0, active: true, overridesSharedActivity: true },
      { logicalActivityId: "class-flashcard", scope: "ROADMAP", nodeId: null, assetType: "FLASHCARD", assetId: "class-flashcard", position: 1, active: true },
      { logicalActivityId: "class-quiz", scope: "NODE", nodeId: "node-1", assetType: "QUIZ", assetId: "quiz-copy", position: 2, active: true },
    ]);
    mocks.publishedAllocation.mockResolvedValue({ published: {
      roadmapId: "roadmap-1", checkpointId: "cp-1", checkpointSequence: 1, name: "Biology", category: null,
      nodes: [{ nodeId: "node-1", label: "Cell structure", resources: [] }], edges: [],
      attachments: [{ logicalActivityId: "shared-assignment", scope: "ROADMAP", nodeId: null, assetType: "ASSIGNMENT", assetId: "shared-assignment", position: 0 }],
    } });
    mocks.getAvailableQuizzes.mockResolvedValue({ result: { data: [{ id: "quiz-copy", title: "New Quiz 2" }], totalPages: 1 } });
    mocks.getStudentAttemptsForQuiz.mockResolvedValue({ result: [] });
    mocks.getActiveQuizAttempt.mockResolvedValue({ result: { mode: "START" } });
    mocks.getStudentWorkspace.mockResolvedValue({ result: { data: [{ id: "class-replacement", title: "Class replacement", description: "For this class", type: "text" }], totalPages: 1 } });
    mocks.getAvailableSets.mockResolvedValue({ result: [{ id: "class-flashcard", title: "Class flashcards", cardCount: 4, allocationId: "allocation-2", roadmapId: "roadmap-1" }] });
    mocks.studyEvidence.mockResolvedValue({ result: { completedAt: null } });
  });

  it("includes class resources in their allocation scope", async () => {
    mocks.classResources.mockResolvedValue([
      { id: "r1", active: true, scope: "ROADMAP", resource: { resourceId: "r1", title: "Class handbook", url: "https://example.com/handbook", kind: "REFERENCE" } },
      { id: "r2", active: true, scope: "NODE", nodeId: "node-1", resource: { resourceId: "r2", title: "Class node notes", url: "https://example.com/notes", kind: "REFERENCE" } },
    ]);
    render(<MemoryRouter><LearningKitPanel roadmapId="roadmap-1" classId="class-1" allocationId="allocation-1" isTeacher={false} onClose={() => {}} onNavigateToNode={() => {}} /></MemoryRouter>);
    expect(await screen.findByText("Class handbook")).toBeTruthy();
    expect(await screen.findByText("Class node notes")).toBeTruthy();
    expect(mocks.classResources).toHaveBeenCalledWith("class-1", "allocation-1");
  });

  it("shows the allocation requirement and effective deadline for roadmap activities", async () => {
    mocks.learningItems.mockResolvedValue([{ logicalActivityId: "shared-assignment", required: true, effectiveDeadlineAt: "2030-01-01T00:00:00Z" }]);
    render(<MemoryRouter><LearningKitPanel roadmapId="roadmap-1" classId="class-1" allocationId="allocation-1" isTeacher={false} onClose={vi.fn()} onNavigateToNode={vi.fn()} /></MemoryRouter>);
    expect(await screen.findByText(/Required · Due/)).toBeTruthy();
    expect(mocks.learningItems).toHaveBeenCalledWith("class-1", "allocation-1");
  });

  it("shows only active placements from the selected allocation alongside the Published roadmap", async () => {
    render(<MemoryRouter><LearningKitPanel roadmapId="roadmap-1" classId="class-1" allocationId="allocation-2" isTeacher={false} onClose={vi.fn()} onNavigateToNode={vi.fn()}/></MemoryRouter>);

    expect(await screen.findByText("Roadmap activities")).toBeTruthy();
    await waitFor(() => expect(mocks.studentPlacements).toHaveBeenCalledWith("class-1", "allocation-2"));
    expect(mocks.publishedAllocation).toHaveBeenCalledWith("class-1", "allocation-2");
    expect(screen.getByText("Class replacement")).toBeTruthy();
    expect(screen.getByText("Class flashcards")).toBeTruthy();
    expect(screen.getByText("New Quiz 2")).toBeTruthy();
    expect(mocks.getAvailableQuizzes).toHaveBeenCalledWith(expect.objectContaining({ roadmapId: "roadmap-1", allocationId: "allocation-2" }));
    expect(screen.queryByText("shared-assignment")).toBeNull();
    expect(screen.getByText(/Class activities included/)).toBeTruthy();
  });

  it("uses allocation and logical activity quiz attempts like the Activities tab", async () => {
    mocks.getAvailableQuizzes.mockResolvedValue({ result: { data: [{
      id: "quiz-copy", title: "New Quiz 2", maxAttempts: 3,
      userStatus: { hasAttempted: false, attemptsCount: 0, attemptsLeft: 1, highestScore: 0, isPassed: false, canAttempt: true },
    }], totalPages: 1 } });
    mocks.getStudentAttemptsForQuiz.mockResolvedValue({ result: [{ isPassed: true }] });

    render(<MemoryRouter><LearningKitPanel roadmapId="roadmap-1" classId="class-1" allocationId="allocation-2" isTeacher={false} onClose={vi.fn()} onNavigateToNode={vi.fn()}/></MemoryRouter>);

    expect(await screen.findByText("Done")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Review quiz/ })).toBeTruthy();
    expect(mocks.getStudentAttemptsForQuiz).toHaveBeenCalledWith("quiz-copy", "allocation-2", "class-quiz");
    expect(mocks.getActiveQuizAttempt).toHaveBeenCalledWith("quiz-copy", "allocation-2", undefined, "class-quiz");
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
        { resourceId: "pdf-1", fileId: "file-1", kind: "PDF", title: "Lesson PDF", required: true, order: 0 },
      ] }], edges: [], attachments: [],
    };
    render(<MemoryRouter><LearningKitPanel roadmapId="roadmap-1" publishedSnapshot={publishedSnapshot}
      isTeacher onClose={vi.fn()} onNavigateToNode={vi.fn()} /></MemoryRouter>);

    expect(await screen.findByText("Lesson PDF")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Open" })).toBeTruthy();
    expect(mocks.studyOpen).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog", { name: "Đọc Lesson PDF" })).toBeNull();
  });

  it("shows persisted PDF completion and updates the card from reader evidence", async () => {
    const publishedSnapshot = {
      roadmapId: "roadmap-1", checkpointId: "cp-1", checkpointSequence: 1, name: "Biology", category: null,
      nodes: [{ nodeId: "node-1", label: "Cell structure", style: {
        position: { x: 0, y: 0 }, measured: { width: 1, height: 1 }, type: "default", decoration: undefined,
      }, resources: [
        { resourceId: "pdf-1", fileId: "file-1", kind: "PDF", title: "Lesson PDF", required: true, order: 0 },
      ] }], edges: [], attachments: [],
    };
    mocks.studyEvidence.mockResolvedValue({ result: { completedAt: "2026-11-25T12:04:22.026Z" } });
    render(<MemoryRouter><LearningKitPanel roadmapId="roadmap-1" publishedSnapshot={publishedSnapshot}
      isTeacher={false} onClose={vi.fn()} onNavigateToNode={vi.fn()} /></MemoryRouter>);

    expect(await screen.findByText("Done")).toBeTruthy();
    expect(screen.getByText("Completed resource")).toBeTruthy();
    expect(screen.queryByText("Required resource")).toBeNull();
    expect(mocks.studyEvidence).toHaveBeenCalledWith({ roadmapId: "roadmap-1", nodeId: "node-1", resourceId: "pdf-1", allocationId: undefined });
  });

  it("marks a PDF resource Done when its reader reports backend completion", async () => {
    const publishedSnapshot = {
      roadmapId: "roadmap-1", checkpointId: "cp-1", checkpointSequence: 1, name: "Biology", category: null,
      nodes: [{ nodeId: "node-1", label: "Cell structure", style: {
        position: { x: 0, y: 0 }, measured: { width: 1, height: 1 }, type: "default", decoration: undefined,
      }, resources: [
        { resourceId: "pdf-1", fileId: "file-1", kind: "PDF", title: "Lesson PDF", required: true, order: 0 },
      ] }], edges: [], attachments: [],
    };
    render(<MemoryRouter><LearningKitPanel roadmapId="roadmap-1" publishedSnapshot={publishedSnapshot}
      isTeacher={false} onClose={vi.fn()} onNavigateToNode={vi.fn()} /></MemoryRouter>);

    expect(await screen.findByText("Required")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Mở tài liệu" }));
    fireEvent.click(screen.getByRole("button", { name: "Emit completed evidence" }));
    fireEvent.click(screen.getByRole("button", { name: "Close resource reader" }));
    expect(await screen.findByText("Done")).toBeTruthy();
  });

  it("marks a video resource Done when its player reports backend completion", async () => {
    const publishedSnapshot = {
      roadmapId: "roadmap-1", checkpointId: "cp-1", checkpointSequence: 1, name: "Biology", category: null,
      nodes: [{ nodeId: "node-1", label: "Cell structure", style: {
        position: { x: 0, y: 0 }, measured: { width: 1, height: 1 }, type: "default", decoration: undefined,
      }, resources: [
        { resourceId: "video-1", fileId: "file-1", kind: "VIDEO", title: "Lesson video", required: true, order: 0 },
      ] }], edges: [], attachments: [],
    };
    render(<MemoryRouter><LearningKitPanel roadmapId="roadmap-1" publishedSnapshot={publishedSnapshot}
      isTeacher={false} onClose={vi.fn()} onNavigateToNode={vi.fn()} /></MemoryRouter>);

    expect(await screen.findByText("Required")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Xem video" }));
    fireEvent.click(screen.getByRole("button", { name: "Emit completed video evidence" }));
    fireEvent.click(screen.getByRole("button", { name: "Close video player" }));
    expect(await screen.findByText("Done")).toBeTruthy();
  });

  it("shows a persisted video completion when the Learning Resources panel loads", async () => {
    const publishedSnapshot = {
      roadmapId: "roadmap-1", checkpointId: "cp-1", checkpointSequence: 1, name: "Biology", category: null,
      nodes: [{ nodeId: "node-1", label: "Cell structure", style: {
        position: { x: 0, y: 0 }, measured: { width: 1, height: 1 }, type: "default", decoration: undefined,
      }, resources: [
        { resourceId: "video-1", fileId: "file-1", kind: "VIDEO", title: "Lesson video", required: true, order: 0 },
      ] }], edges: [], attachments: [],
    };
    mocks.studyEvidence.mockResolvedValue({ result: { completedAt: "2026-11-25T12:04:22.026Z" } });
    render(<MemoryRouter><LearningKitPanel roadmapId="roadmap-1" publishedSnapshot={publishedSnapshot}
      isTeacher={false} onClose={vi.fn()} onNavigateToNode={vi.fn()} /></MemoryRouter>);

    expect(await screen.findByText("Done")).toBeTruthy();
    expect(screen.getByText("Completed resource")).toBeTruthy();
    expect(mocks.studyEvidence).toHaveBeenCalledWith({ roadmapId: "roadmap-1", nodeId: "node-1", resourceId: "video-1", allocationId: undefined });
  });
});
