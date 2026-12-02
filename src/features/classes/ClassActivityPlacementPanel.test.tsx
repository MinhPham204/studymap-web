import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import ClassActivityPlacementPanel from "./ClassActivityPlacementPanel";

const { placements, addPlacement, published, list, createActivity } = vi.hoisted(() => ({
  placements: vi.fn(), addPlacement: vi.fn(), published: vi.fn(), list: vi.fn(), createActivity: vi.fn(),
}));
vi.mock("./class.service", () => ({ classroomService: { placements, addPlacement, createActivity }, classError: (error: unknown) => String(error) }));
vi.mock("../../service/roadmap.service", () => ({ RoadmapService: { getCurrentPublishedRoadmap: published } }));
vi.mock("../../service/content-library.service", () => ({ ContentLibraryService: { list, setListed: vi.fn() } }));
vi.mock("../roadmap/components/quizz/CreateQuizModal", () => ({ CreateQuizModal: ({ isOpen, onCreate }: { isOpen: boolean; onCreate: (data: { title: string }) => void }) =>
  isOpen ? <button onClick={() => onCreate({ title: "Created quiz" })}>Create example quiz</button> : null }));

afterEach(cleanup);
describe("ClassActivityPlacementPanel", () => {
  const renderPanel = () => render(<MemoryRouter><ClassActivityPlacementPanel classId="class-1" allocationId="allocation-1" roadmapId="roadmap-1" /></MemoryRouter>);
  const placement = { id: "placement-1", logicalActivityId: "logical-1", allocationId: "allocation-1", roadmapId: "roadmap-1", scope: "NODE", nodeId: "node-1", assetType: "QUIZ", assetId: "quiz-1", position: 0, active: true };

  beforeEach(() => {
    vi.resetAllMocks();
    placements.mockResolvedValue([]);
    published.mockResolvedValue({ result: { nodes: [{ nodeId: "node-1", label: "Node one" }] } });
    list.mockImplementation(async (type: string) => ({ result: { data: [{ id: type.toLowerCase() + "-1", title: type + " one" }], totalPages: 1 } }));
    addPlacement.mockResolvedValue(placement);
    createActivity.mockResolvedValue({ ...placement, assetId: "quiz-created" });
  });

  it.each(["QUIZ", "FLASHCARD"])("adds a selected %s with the correct scope and request identity", async type => {
    renderPanel();
    await screen.findByRole("option", { name: `${type}: ${type} one` });
    if (type === "QUIZ") fireEvent.change(screen.getByLabelText("Published node"), { target: { value: "node-1" } });
    expect(screen.queryByRole("option", { name: "ASSIGNMENT: ASSIGNMENT one" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Create Assignment here" })).toBeNull();
    fireEvent.change(screen.getByLabelText("Quiz or Flashcard"), { target: { value: `${type}:${type.toLowerCase()}-1` } });
    fireEvent.click(screen.getByRole("button", { name: "Add for this class" }));
    await waitFor(() => expect(addPlacement).toHaveBeenCalledWith("class-1", "allocation-1", {
      requestId: expect.any(String), scope: type === "QUIZ" ? "NODE" : "ROADMAP", nodeId: type === "QUIZ" ? "node-1" : null,
      assetType: type, assetId: type.toLowerCase() + "-1", position: 0,
    }));
  });

  it("assigns a library assignment directly to the selected allocation", async () => {
    addPlacement.mockResolvedValue({ ...placement, assetType: "ASSIGNMENT", assetId: "assignment-1", scope: "ROADMAP", nodeId: null });
    render(<MemoryRouter><ClassActivityPlacementPanel classId="class-1" className="Java (Group A)"
      allocationId="allocation-1" roadmapId="roadmap-1" assignmentOnly /></MemoryRouter>);

    await screen.findByRole("option", { name: "ASSIGNMENT one" });
    expect(screen.queryByLabelText("Published node")).toBeNull();
    expect(screen.getByRole("button", { name: "Assign" })).toHaveProperty("disabled", true);
    expect(list).toHaveBeenCalledTimes(1);
    fireEvent.change(screen.getByLabelText("Assignment"), { target: { value: "ASSIGNMENT:assignment-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Assign" }));
    expect((await screen.findByRole("status")).textContent).toContain("was assigned to Java (Group A)");
    expect(addPlacement).toHaveBeenCalledWith("class-1", "allocation-1", {
      requestId: expect.any(String), assetType: "ASSIGNMENT", assetId: "assignment-1",
      scope: "ROADMAP", nodeId: null, position: 0,
    });
  });

  it("shows rejected publication errors and reuses the request identity on retry", async () => {
    addPlacement.mockRejectedValueOnce(new Error("Publish this activity first"));
    renderPanel();
    await screen.findByRole("option", { name: "QUIZ: QUIZ one" });
    fireEvent.change(screen.getByLabelText("Published node"), { target: { value: "node-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Add for this class" }));
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Error: Publish this activity first");
    expect(screen.queryByText(/Class-only · Node one/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Add for this class" }));
    await screen.findByText(/Class-only · Node one/);
    expect(addPlacement.mock.calls[0][2].requestId).toBe(addPlacement.mock.calls[1][2].requestId);
  });

  it("creates a class draft through the transaction API before offering library opt-in", async () => {
    renderPanel();
    await screen.findByRole("option", { name: "Node one" });
    fireEvent.change(screen.getByLabelText("Published node"), { target: { value: "node-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Create Quiz here" }));
    fireEvent.click(await screen.findByRole("button", { name: "Create example quiz" }));
    await waitFor(() => expect(createActivity).toHaveBeenCalledWith("class-1", "allocation-1", expect.objectContaining({
      requestId: expect.any(String), assetType: "QUIZ", nodeId: "node-1", title: "Created quiz",
    })));
    expect(addPlacement).not.toHaveBeenCalled();
    expect(await screen.findByRole("dialog")).toBeTruthy();
  });
});
