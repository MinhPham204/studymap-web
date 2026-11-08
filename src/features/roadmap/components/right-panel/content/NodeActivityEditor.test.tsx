import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import NodeActivityEditor from "./NodeActivityEditor";

const mocks = vi.hoisted(() => ({ list: vi.fn(), preview: vi.fn(), getDraft: vi.fn(), attach: vi.fn() }));
vi.mock("../../../../../service/content-library.service", () => ({ ContentLibraryService: { list: mocks.list, preview: mocks.preview, setListed: vi.fn() } }));
vi.mock("../../../../../service/roadmap.service", () => ({ RoadmapService: { getRoadmapDraft: mocks.getDraft, attachActivityToDraft: mocks.attach } }));
vi.mock("../../quizz/CreateQuizModal", () => ({ CreateQuizModal: ({ isOpen, onCreate }: { isOpen: boolean; onCreate: (data: { title: string }) => void }) => isOpen ? <button onClick={() => onCreate({ title: "New node quiz" })}>Continue to questions</button> : null }));

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{JSON.stringify(location.state)}</output>;
}

describe("NodeActivityEditor scope", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getDraft.mockResolvedValue({ result: { nodes: [{ nodeId: "node-1", label: "Cell" }], attachments: [
      { logicalActivityId: "legacy-task", scope: "NODE", nodeId: "node-1", assetType: "ASSIGNMENT", assetId: "assignment-1", position: 0 },
    ] } });
    mocks.list.mockResolvedValue({ result: { data: [{ id: "quiz-1", title: "Reusable quiz", assetType: "QUIZ" }], totalPages: 1 } });
    mocks.preview.mockResolvedValue({ result: { id: "assignment-1", assetType: "ASSIGNMENT", title: "Legacy node assignment", listed: false } });
  });

  it("keeps legacy node Assignment visible while new Assignment and Flashcard creation stays in Roadmap Kit", async () => {
    render(<MemoryRouter><NodeActivityEditor roadmapId="roadmap-1" nodeId="node-1" nodeTitle="Cell"/></MemoryRouter>);
    fireEvent.click(await screen.findByRole("tab", { name: /Assignment/ }));

    expect(await screen.findByText("Legacy node assignment")).toBeTruthy();
    expect(screen.getByText(/existing node placements/)).toBeTruthy();
    expect(screen.queryByLabelText("Search library")).toBeNull();
    expect(screen.queryByRole("button", { name: "Create Assignment" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Create Flashcard" })).toBeNull();
  });

  it("creates a new node activity only as Quiz and carries the selected node context", async () => {
    render(<MemoryRouter><NodeActivityEditor roadmapId="roadmap-1" nodeId="node-1" nodeTitle="Cell"/><LocationProbe/></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: "Create Quiz for this node" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue to questions" }));

    await waitFor(() => expect(screen.getByTestId("location").textContent).toContain('"context":"NODE"'));
    expect(screen.getByTestId("location").textContent).toContain('"nodeId":"node-1"');
    expect(mocks.attach).not.toHaveBeenCalled();
  });
});
