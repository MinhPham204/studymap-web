import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import NewRoadmapFlashcardSetPage from "./NewRoadmapFlashcardSetPage";
import { validateDraftCards } from "./new-roadmap-flashcard.validation";
import { RoadmapService } from "../../service/roadmap.service";

describe("new roadmap flashcard set", () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it("requires two non-empty sides for each started card", () => {
    expect(validateDraftCards([])).toBe(false);
    expect(validateDraftCards([{ frontContent: "Term", backContent: "Meaning", hint: "" }])).toBe(true);
    expect(validateDraftCards([{ frontContent: "Term", backContent: " ", hint: "" }])).toBe(false);
  });

  it("does not create a set until Save and then saves its first card at roadmap scope", async () => {
    const create = vi.spyOn(RoadmapService, "createAndAttachDraftActivity").mockResolvedValue({ result: { assetId: "set-4", createdAt: "2026-11-07T01:00:00" } } as never);
    const router = createMemoryRouter([{ path: "/flashcards/teacher/new", element: <NewRoadmapFlashcardSetPage/> }], { initialEntries: [{ pathname: "/flashcards/teacher/new", state: { pendingRoadmapFlashcard: { context: "LIBRARY", roadmapId: "roadmap-4", roadmapName: "Chemistry", title: "Atoms", description: "Key ideas" } } }] });
    render(<RouterProvider router={router}/>);
    expect(create).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Front"), { target: { value: "Atom" } });
    fireEvent.change(screen.getByLabelText("Back"), { target: { value: "Basic unit of matter" } });
    fireEvent.click(screen.getByRole("button", { name: "Save set and cards" }));
    await waitFor(() => expect(create).toHaveBeenCalledWith("roadmap-4", expect.objectContaining({
      assetType: "FLASHCARD", scope: "ROADMAP", flashcard: expect.objectContaining({ title: "Atoms" }),
      initialCards: [{ frontContent: "Atom", backContent: "Basic unit of matter", hint: undefined }],
    })));
    const payload = create.mock.calls[0][1] as { flashcard: Record<string, unknown>; initialCards: unknown[] };
    expect(payload.flashcard).not.toHaveProperty("startDate");
    expect(payload.flashcard).not.toHaveProperty("endDate");
    expect(screen.getByText(/Created on/)).toBeTruthy();
  });

  it("preserves unsaved cards after a failed request and reuses its request ID for retry", async () => {
    const create = vi.spyOn(RoadmapService, "createAndAttachDraftActivity")
      .mockRejectedValueOnce(new Error("temporary failure"))
      .mockResolvedValueOnce({ result: { assetId: "set-5", createdAt: "2026-11-07T01:00:00" } } as never);
    const router = createMemoryRouter([{ path: "/flashcards/teacher/new", element: <NewRoadmapFlashcardSetPage/> }], { initialEntries: [{ pathname: "/flashcards/teacher/new", state: { pendingRoadmapFlashcard: { context: "LIBRARY", roadmapId: "roadmap-5", title: "Terms", description: "" } } }] });
    render(<RouterProvider router={router}/>);
    fireEvent.change(screen.getByLabelText("Front"), { target: { value: "Cell" } });
    fireEvent.change(screen.getByLabelText("Back"), { target: { value: "Basic unit" } });
    fireEvent.click(screen.getByRole("button", { name: "Save set and cards" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect((screen.getByLabelText("Front") as HTMLTextAreaElement).value).toBe("Cell");
    fireEvent.click(screen.getByRole("button", { name: "Save set and cards" }));
    await waitFor(() => expect(create).toHaveBeenCalledTimes(2));
    expect(create.mock.calls[1][1].requestId).toBe(create.mock.calls[0][1].requestId);
    create.mockRestore();
  });
});
