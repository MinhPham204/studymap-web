import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import ClassActivityPlacementPanel from "./ClassActivityPlacementPanel";

const mocks = vi.hoisted(() => ({
  placements: vi.fn(), publishedAllocation: vi.fn(), learningItems: vi.fn(), activityResults: vi.fn(), list: vi.fn(), placeLibraryActivity: vi.fn(), addPlacement: vi.fn(),
  createActivity: vi.fn(), removePlacement: vi.fn(), setListed: vi.fn(),
}));
vi.mock("./class.service", () => ({
  classroomService: { placements: mocks.placements, publishedAllocation: mocks.publishedAllocation, learningItems: mocks.learningItems,
    placeLibraryActivity: mocks.placeLibraryActivity, addPlacement: mocks.addPlacement, activityResults: mocks.activityResults, createActivity: mocks.createActivity,
    removePlacement: mocks.removePlacement },
  classError: (error: unknown) => error instanceof Error ? error.message : String(error),
}));
vi.mock("../../service/content-library.service", () => ({ ContentLibraryService: { list: mocks.list, setListed: mocks.setListed } }));
vi.mock("../roadmap/components/quizz/CreateQuizModal", () => ({ CreateQuizModal: ({ isOpen, onCreate }: { isOpen: boolean; onCreate: (data: { title: string; passingScore?: number }) => void }) =>
  isOpen ? <button onClick={() => onCreate({ title: "Created quiz", passingScore: 70 })}>Create example quiz</button> : null }));

afterEach(cleanup);
describe("ClassActivityPlacementPanel", () => {
  const renderPanel = () => render(<MemoryRouter><ClassActivityPlacementPanel classId="class-1" allocationId="allocation-1" roadmapId="roadmap-1" /></MemoryRouter>);
  const placement = { id: "placement-1", logicalActivityId: "logical-1", allocationId: "allocation-1", roadmapId: "roadmap-1", scope: "NODE", nodeId: "node-1", assetType: "QUIZ", assetId: "quiz-1", position: 0, active: true };
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.placements.mockResolvedValue([]);
    mocks.publishedAllocation.mockResolvedValue({ published: { nodes: [{ nodeId: "node-1", label: "Node one" }] } });
    mocks.learningItems.mockResolvedValue([]);
    mocks.activityResults.mockResolvedValue([{ resultId: "attempt-1", assetType: "QUIZ", studentId: "student-1", studentName: "Student One", status: "SUBMITTED", score: "90", round: 1 }]);
    mocks.list.mockImplementation(async (type: string) => ({ result: { data: [{ id: `${type.toLowerCase()}-1`, title: `${type} one` }], totalPages: 1 } }));
    mocks.placeLibraryActivity.mockResolvedValue(placement);
    mocks.addPlacement.mockResolvedValue({ ...placement, assetType: "ASSIGNMENT", assetId: "assignment-1", scope: "ROADMAP", nodeId: null });
    mocks.createActivity.mockResolvedValue({ ...placement, assetId: "quiz-created" });
    mocks.removePlacement.mockResolvedValue({ ...placement, active: false });
  });

  it("starts with the management view and no add form", async () => {
    renderPanel();
    expect(await screen.findByRole("heading", { name: "Class activities" })).toBeTruthy();
    expect(screen.getByText("No activities assigned yet")).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: "Add activity" })).toBeNull();
  });

  it("shows Published allocation activities beside class-only node activities", async () => {
    mocks.learningItems.mockResolvedValue([{
      logicalActivityId: "published-quiz", placementId: null, nodeId: "node-1", assetType: "QUIZ",
      assetId: "published-quiz-1", title: "Published quiz", required: true, effectiveDeadlineAt: "2030-01-04T00:00:00Z",
    }]);
    renderPanel();
    expect(await screen.findByText("Published quiz")).toBeTruthy();
    expect(screen.getByText("Shared roadmap")).toBeTruthy();
    expect(screen.getByText(/Published · Quiz · Due/)).toBeTruthy();
    const group = screen.getByText("Node one").closest("details");
    expect(group?.textContent).toContain("1 effective activities");
    await waitFor(() => expect(group?.open).toBe(true));
    fireEvent.click(screen.getByRole("button", { name: "Collapse all" }));
    await waitFor(() => expect(group?.open).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Expand all" }));
    await waitFor(() => expect(group?.open).toBe(true));
  });

  it("uses the copied class activity title returned by allocation inventory", async () => {
    mocks.placements.mockResolvedValue([placement]);
    mocks.learningItems.mockResolvedValue([{
      logicalActivityId: "logical-1", placementId: "placement-1", nodeId: "node-1", assetType: "QUIZ",
      assetId: "quiz-1-copy", title: "New Quiz 2", required: true, effectiveDeadlineAt: null,
    }]);
    renderPanel();

    expect(await screen.findByText("New Quiz 2")).toBeTruthy();
    expect(screen.queryByText("Quiz activity")).toBeNull();
  });

  it("adds a library Quiz at roadmap scope as a class copy", async () => {
    renderPanel();
    fireEvent.click(screen.getByRole("button", { name: "+ Add activity" }));
    fireEvent.click(screen.getByRole("radio", { name: /From library/ }));
    await screen.findByRole("option", { name: "QUIZ one" });
    fireEvent.click(screen.getByRole("button", { name: "Add to class" }));
    await waitFor(() => expect(mocks.placeLibraryActivity).toHaveBeenCalledWith("class-1", "allocation-1", {
      requestId: expect.any(String), scope: "ROADMAP", nodeId: null, assetType: "QUIZ", sourceAssetId: "quiz-1", title: "QUIZ one",
    }));
  });

  it("assigns an existing library assignment to the allocation", async () => {
    render(<MemoryRouter><ClassActivityPlacementPanel classId="class-1" className="Java" allocationId="allocation-1" roadmapId="roadmap-1" assignmentOnly /></MemoryRouter>);
    expect(await screen.findByRole("option", { name: "ASSIGNMENT one" })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Assignment"), { target: { value: "ASSIGNMENT:assignment-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Assign" }));
    expect(await screen.findByText("ASSIGNMENT one was assigned to Java.")).toBeTruthy();
    expect(mocks.addPlacement).toHaveBeenCalledWith("class-1", "allocation-1", {
      requestId: expect.any(String), assetType: "ASSIGNMENT", assetId: "assignment-1", scope: "ROADMAP", nodeId: null, position: 0,
    });
  });

  it("restricts node placement to a selected Published-node Quiz", async () => {
    renderPanel();
    await waitFor(() => expect(mocks.publishedAllocation).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: "+ Add activity" }));
    fireEvent.click(screen.getByRole("radio", { name: /Node level/ }));
    expect(screen.queryByRole("button", { name: "Assignment" })).toBeNull();
    await screen.findByRole("option", { name: "Node one" });
    const nodeSelect = screen.getByRole("combobox", { name: "3. Select a Published node" }) as HTMLSelectElement;
    fireEvent.change(nodeSelect, { target: { value: "node-1" } });
    await waitFor(() => expect(nodeSelect.value).toBe("node-1"));
    fireEvent.click(screen.getByRole("radio", { name: /From library/ }));
    await screen.findByRole("option", { name: "QUIZ one" });
    const addButton = screen.getByRole("button", { name: "Add to class" }) as HTMLButtonElement;
    expect(addButton.disabled).toBe(false);
    fireEvent.click(addButton);
    await waitFor(() => expect(mocks.placeLibraryActivity).toHaveBeenCalledWith("class-1", "allocation-1", expect.objectContaining({ scope: "NODE", nodeId: "node-1", assetType: "QUIZ" })));
  });

  it("creates a Roadmap Quiz without sending a nodeId", async () => {
    renderPanel();
    fireEvent.click(screen.getByRole("button", { name: "+ Add activity" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue to editor" }));
    fireEvent.click(await screen.findByRole("button", { name: "Create example quiz" }));
    await waitFor(() => expect(mocks.createActivity).toHaveBeenCalledWith("class-1", "allocation-1", expect.objectContaining({
      requestId: expect.any(String), assetType: "QUIZ", scope: "ROADMAP", title: "Created quiz", passingScore: 70,
    })));
    expect(mocks.createActivity.mock.calls[0][2]).not.toHaveProperty("nodeId");
  });

  it("removes an assigned quiz and preserves its result notice", async () => {
    mocks.placements.mockResolvedValue([placement]);
    renderPanel();
    await screen.findByRole("button", { name: "Actions for Quiz activity" });
    fireEvent.click(screen.getByRole("button", { name: "Actions for Quiz activity" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove from node" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove activity" }));
    await waitFor(() => expect(mocks.removePlacement).toHaveBeenCalledWith("class-1", "allocation-1", "placement-1"));
    expect(await screen.findByRole("status")).toHaveProperty("textContent", "Activity removed from this class. Existing student results were preserved.");
  });

  it("loads allocation-scoped results with the student identity", async () => {
    mocks.placements.mockResolvedValue([placement]);
    renderPanel();
    fireEvent.click(await screen.findByRole("button", { name: "View results" }));
    expect(await screen.findByText("Student One")).toBeTruthy();
    expect(mocks.activityResults).toHaveBeenCalledWith("class-1", "allocation-1", "logical-1");
  });
});
