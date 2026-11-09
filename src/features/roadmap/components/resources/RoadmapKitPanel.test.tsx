import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RoadmapKitPanel from "./RoadmapKitPanel";

const { list, getDraft, attach } = vi.hoisted(() => ({ list: vi.fn(), getDraft: vi.fn(), attach: vi.fn() }));
vi.mock("../../../../service/content-library.service", () => ({ ContentLibraryService: { list } }));
vi.mock("../../../../service/roadmap.service", () => ({ RoadmapService: { getRoadmapDraft: getDraft, attachActivityToDraft: attach } }));
vi.mock("../quizz/CreateQuizModal", () => ({ CreateQuizModal: ({ isOpen, onCreate }: { isOpen: boolean; onCreate: (data: { title: string }) => void }) => isOpen ? <button onClick={() => onCreate({ title: "Quiz" })}>Continue to questions</button> : null }));

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location-state">{JSON.stringify(location.state)}</output>;
}

describe("RoadmapKitPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getDraft.mockResolvedValue({ result: { attachments: [] } });
    list.mockImplementation(async (kind: "QUIZ" | "ASSIGNMENT" | "FLASHCARD") => ({ result: { data: [{ id: `${kind.toLowerCase()}-1`, title: `${kind} one`, assetType: kind, description: "" }], totalElements: 1 } }));
    attach.mockResolvedValue({ result: { attachments: [{ logicalActivityId: "a1", assetType: "QUIZ", assetId: "quiz-1", scope: "ROADMAP" }] } });
  });

  it("adds a selected library asset to the roadmap scope", async () => {
    render(<MemoryRouter><RoadmapKitPanel roadmapId="roadmap-1" onClose={vi.fn()} /></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: "Add" }));
    await waitFor(() => expect(attach).toHaveBeenCalledWith("roadmap-1", expect.objectContaining({ scope: "ROADMAP", assetType: "QUIZ", assetId: "quiz-1" })));
  });

  it.each(["ASSIGNMENT", "FLASHCARD"] as const)("adds a %s library asset at roadmap scope", async (kind) => {
    render(<MemoryRouter><RoadmapKitPanel roadmapId="roadmap-1" onClose={vi.fn()} /></MemoryRouter>);
    fireEvent.click(screen.getByRole("tab", { name: new RegExp(kind === "ASSIGNMENT" ? "Assignments" : "Flashcards") }));
    fireEvent.click(await screen.findByRole("button", { name: "Add" }));
    await waitFor(() => expect(attach).toHaveBeenCalledWith("roadmap-1", expect.objectContaining({ scope: "ROADMAP", assetType: kind, assetId: `${kind.toLowerCase()}-1` })));
  });

  it("starts Quiz question editing without creating the Quiz from the dialog", async () => {
    render(<MemoryRouter><RoadmapKitPanel roadmapId="roadmap-1" onClose={vi.fn()} /><LocationProbe /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Create Quiz" }));
    fireEvent.click(await screen.findByRole("button", { name: "Continue to questions" }));
    expect(screen.getByTestId("location-state").textContent).toContain('"context":"ROADMAP"');
    expect(attach).not.toHaveBeenCalled();
  });

  it("uses the shared Assignment dialog and carries the current roadmap into the unsaved editor", async () => {
    render(<MemoryRouter><RoadmapKitPanel roadmapId="roadmap-1" roadmapName="Biology" onClose={vi.fn()} /><LocationProbe /></MemoryRouter>);
    fireEvent.click(screen.getByRole("tab", { name: /Assignments/ }));
    fireEvent.click(screen.getByRole("button", { name: "Create Assignment" }));
    fireEvent.change(await screen.findByLabelText("Title"), { target: { value: "Lab report" } });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Record observations" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue to editor" }));
    await waitFor(() => expect(screen.getByTestId("location-state").textContent).toContain('"context":"ROADMAP_EDITOR"'));
    expect(screen.getByTestId("location-state").textContent).toContain('"roadmapName":"Biology"');
    expect(attach).not.toHaveBeenCalled();
  });

  it("opens the one-set Flashcard editor with roadmap context without creating a set early", async () => {
    render(<MemoryRouter><RoadmapKitPanel roadmapId="roadmap-1" roadmapName="Biology" onClose={vi.fn()} /><LocationProbe /></MemoryRouter>);
    fireEvent.click(screen.getByRole("tab", { name: /Flashcards/ }));
    fireEvent.click(screen.getByRole("button", { name: "Create Flashcard" }));
    fireEvent.change(await screen.findByLabelText("Title"), { target: { value: "Key terms" } });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Unit vocabulary" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue to editor" }));
    await waitFor(() => expect(screen.getByTestId("location-state").textContent).toContain('"pendingRoadmapFlashcard"'));
    expect(screen.getByTestId("location-state").textContent).toContain('"roadmapId":"roadmap-1"');
    expect(attach).not.toHaveBeenCalled();
  });
});
