import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ContentLibraryGroup from "./ContentLibraryGroup";
import { ContentLibraryService } from "../../service/content-library.service";

vi.mock("../LearningMaterialsPage", () => ({ MaterialsWorkspace: ({ kind }: { kind: string }) => <div>AI source for {kind}</div> }));

describe("ContentLibraryGroup activity creation", () => {
  beforeEach(() => { vi.spyOn(ContentLibraryService, "list").mockResolvedValue({ result: { data: [], page: 0, size: 50, totalElements: 0, totalPages: 0 } } as never); });

  it("keeps Assignment creation in a dialog and passes the selected roadmap without creating an asset itself", async () => {
    const onCreate = vi.fn().mockResolvedValue(undefined);
    render(<ContentLibraryGroup kind="ASSIGNMENT" refreshKey={0} busy={false} roadmaps={[{ id: "roadmap-7", name: "Biology" } as never]} onCountChange={() => {}} onOpen={() => {}} onAttach={() => {}} onCopy={() => {}} onRemove={() => {}} onCreate={onCreate} />);
    fireEvent.click(screen.getByRole("button", { name: "Create Assignment" }));
    const dialog = await screen.findByRole("dialog", { name: "Create Assignment" });
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Lab report" } });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Explain your observations" } });
    fireEvent.change(screen.getByLabelText(/Roadmap/), { target: { value: "roadmap-7" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue to editor" }));
    await waitFor(() => expect(onCreate).toHaveBeenCalledWith("ASSIGNMENT", "Lab report", "Explain your observations", "TEXT_SUBMISSION", undefined, undefined, "roadmap-7"));
    expect(document.body.contains(dialog)).toBe(false);
  });

  it("starts Flashcard creation with the selected roadmap but leaves saving for its card editor", async () => {
    const onCreate = vi.fn().mockResolvedValue(undefined);
    render(<ContentLibraryGroup kind="FLASHCARD" refreshKey={0} busy={false} roadmaps={[{ id: "roadmap-7", name: "Biology" } as never]} onCountChange={() => {}} onOpen={() => {}} onAttach={() => {}} onCopy={() => {}} onRemove={() => {}} onCreate={onCreate} />);
    fireEvent.click(screen.getByRole("button", { name: "Create Flashcard set" }));
    fireEvent.click(await screen.findByRole("button", { name: "Manual" }));
    fireEvent.change(await screen.findByLabelText("Title"), { target: { value: "Cell terms" } });
    fireEvent.change(screen.getByLabelText(/Roadmap/), { target: { value: "roadmap-7" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue to editor" }));
    await waitFor(() => expect(onCreate).toHaveBeenCalledWith("FLASHCARD", "Cell terms", "", "TEXT_SUBMISSION", undefined, undefined, "roadmap-7"));
  });
  it.each([["QUIZ", "Create Quiz"], ["FLASHCARD", "Create Flashcard set"]] as const)(
    "opens the existing AI workspace scoped to %s",
    async (kind, button) => {
      const onCreate = vi.fn();
      render(<ContentLibraryGroup kind={kind} refreshKey={0} busy={false} roadmaps={[]} onCountChange={() => {}} onOpen={() => {}} onAttach={() => {}} onCopy={() => {}} onRemove={() => {}} onCreate={onCreate} />);
      fireEvent.click(screen.getByRole("button", { name: button }));
      fireEvent.click(screen.getByRole("button", { name: "Generate with AI" }));
      expect(await screen.findByText("AI source for " + kind)).toBeTruthy();
      expect(onCreate).not.toHaveBeenCalled();
    },
  );
});
