import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ClassActivityPlacementPanel from "./ClassActivityPlacementPanel";
afterEach(cleanup);

const { placements, addPlacement, changeHistory, published, quizzes, assignments, createQuiz, toggleVisibility, createAssignment } = vi.hoisted(() => ({
  placements: vi.fn(), addPlacement: vi.fn(), changeHistory: vi.fn(), published: vi.fn(), quizzes: vi.fn(), assignments: vi.fn(), createQuiz: vi.fn(), toggleVisibility: vi.fn(), createAssignment: vi.fn(),
}));
vi.mock("./class.service", () => ({ classroomService: { placements, addPlacement, changeHistory }, classError: (error: unknown) => String(error) }));
vi.mock("../../service/roadmap.service", () => ({ RoadmapService: { getCurrentPublishedRoadmap: published } }));
vi.mock("../../service/quiz.service", () => ({ QuizService: { getQuizzes: quizzes, createQuiz, toggleVisibility } }));
vi.mock("../../service/assignment.service", () => ({ AssignmentService: { getTeacherWorkspace: assignments, createAssignment } }));

describe("ClassActivityPlacementPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    placements.mockResolvedValue([]);
    changeHistory.mockResolvedValue([{ eventId: "event-1", publishedEventId: "publish-1", createdAt: "2026-10-29T00:00:00Z", deliveryStatus: "SENT", changes: [{ type: "ACTIVITY_UPDATED", titleBefore: "Quiz old", titleAfter: "Quiz new" }] }]);
    published.mockResolvedValue({ result: { nodes: [{ nodeId: "node-1", label: "Node one" }] } });
    quizzes.mockResolvedValue({ result: { data: [{ id: "quiz-1", title: "Quiz one" }] } });
    assignments.mockResolvedValue({ result: { data: [{ id: "assignment-1", title: "Assignment one" }] } });
    addPlacement.mockResolvedValue({ id: "placement-1", logicalActivityId: "logical-1", allocationId: "allocation-1", roadmapId: "roadmap-1", scope: "NODE", nodeId: "node-1", assetType: "QUIZ", assetId: "quiz-1", position: 0, active: true });
    createQuiz.mockResolvedValue({ result: { id: "quiz-created", title: "Created quiz" } });
    toggleVisibility.mockResolvedValue({ result: {} });
  });

  it("loads class-owned placements from the library and adds at a Published node", async () => {
    render(<ClassActivityPlacementPanel classId="class-1" allocationId="allocation-1" roadmapId="roadmap-1" />);
    fireEvent.change(await screen.findByLabelText("Placement location"), { target: { value: "NODE" } });
    fireEvent.change(screen.getByLabelText("Published node"), { target: { value: "node-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Add for this class" }));
    await waitFor(() => expect(addPlacement).toHaveBeenCalledWith("class-1", "allocation-1", {
      scope: "NODE", nodeId: "node-1", assetType: "QUIZ", assetId: "quiz-1", position: 0,
    }));
    expect(await screen.findByText(/Class-only · Node one/)).toBeTruthy();
  });

  it("creates a Quiz at the selected class node and immediately adds its placement", async () => {
    render(<ClassActivityPlacementPanel classId="class-1" allocationId="allocation-1" roadmapId="roadmap-1" />);
    fireEvent.change(await screen.findByLabelText("Placement location"), { target: { value: "NODE" } });
    fireEvent.change(screen.getByLabelText("Published node"), { target: { value: "node-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Create Quiz here" }));
    await screen.findByText("Create quiz");
    fireEvent.change(screen.getAllByRole("textbox")[0], { target: { value: "Created quiz" } });
    fireEvent.click(screen.getByRole("button", { name: "Create & add questions" }));
    await waitFor(() => expect(createQuiz).toHaveBeenCalledWith(expect.objectContaining({ title: "Created quiz", roadmapId: "roadmap-1", nodeId: "node-1" })));
    await waitFor(() => expect(addPlacement).toHaveBeenCalledWith("class-1", "allocation-1", expect.objectContaining({ scope: "NODE", nodeId: "node-1", assetType: "QUIZ", assetId: "quiz-created" })));
    expect(toggleVisibility).toHaveBeenCalledWith("quiz-created", true);
  });
});
