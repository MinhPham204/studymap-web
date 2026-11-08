import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, useParams } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContentLibraryService, type LibraryPreview } from "../../service/content-library.service";
import ContentAssetPreviewPage from "./ContentAssetPreviewPage";

vi.mock("../../service/content-library.service", () => ({ ContentLibraryService: { preview: vi.fn() } }));

function CopyDestination() {
  const { kind, assetId } = useParams();
  const location = useLocation();
  return <output data-testid="destination">{`${kind}/${assetId}:${location.pathname}`}</output>;
}

const samples: LibraryPreview[] = [
  { id: "quiz-1", assetType: "QUIZ", title: "Quiz title", description: "Quiz notes", questions: [{ id: "question-1", questionText: "Question prompt", questionType: "SHORT_ANSWER", correctAnswer: "Answer", options: [] }] },
  { id: "assignment-1", assetType: "ASSIGNMENT", title: "Assignment title", description: "Assignment instructions", assignmentType: "TEXT_SUBMISSION" },
  { id: "flashcard-1", assetType: "FLASHCARD", title: "Flashcard title", description: "Set notes", cards: [{ id: "card-1", frontContent: "Front side", backContent: "Back side" }] },
];

describe("ContentAssetPreviewPage", () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it.each(samples)("opens $assetType in read-only mode and copies the viewed asset", async (asset) => {
    vi.mocked(ContentLibraryService.preview).mockResolvedValue({ code: 1000, result: asset } as never);
    render(<MemoryRouter initialEntries={[`/content-library/open/${asset.assetType}/${asset.id}`]}><Routes>
      <Route path="/content-library/open/:kind/:assetId" element={<ContentAssetPreviewPage/>}/>
      <Route path="/content-library/copy/:kind/:assetId" element={<CopyDestination/>}/>
    </Routes></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: asset.title })).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button", { name: /save/i })).toBeNull();
    expect(screen.getAllByRole("button").map((button) => button.textContent?.trim())).toEqual(["Back", "Copy to edit"]);
    if (asset.assetType === "QUIZ") expect(screen.getByText("Question prompt")).toBeTruthy();
    if (asset.assetType === "ASSIGNMENT") expect(screen.getAllByText("Assignment instructions")).toHaveLength(2);
    if (asset.assetType === "FLASHCARD") expect(screen.getByText("Front side")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Copy to edit" }));
    await waitFor(() => expect(screen.getByTestId("destination").textContent).toBe(`${asset.assetType}/${asset.id}:/content-library/copy/${asset.assetType}/${asset.id}`));
    expect(ContentLibraryService.preview).toHaveBeenCalledWith(asset.assetType, asset.id);
  });
});
