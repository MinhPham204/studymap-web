import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContentLibraryService } from "../../service/content-library.service";
import ContentCopyEditorPage from "./ContentCopyEditorPage";
import { CopyWorkingCopyRepository } from "./copy-working-copy";

vi.mock("../../service/content-library.service", () => ({ ContentLibraryService: { preview: vi.fn(), saveCopy: vi.fn() } }));
vi.mock("./copy-working-copy", async (importOriginal) => {
  const original = await importOriginal<typeof import("./copy-working-copy")>();
  return { ...original, CopyWorkingCopyRepository: { get: vi.fn(), put: vi.fn(), delete: vi.fn() } };
});

describe("ContentCopyEditorPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(CopyWorkingCopyRepository.get).mockResolvedValue(null);
    vi.mocked(CopyWorkingCopyRepository.put).mockResolvedValue("draft-key");
    vi.mocked(CopyWorkingCopyRepository.delete).mockResolvedValue(undefined);
  });

  it("saves an independent copy without replacing any existing usage", async () => {
    vi.mocked(ContentLibraryService.preview).mockResolvedValue({ code: 1000, result: {
      id: "source-assignment", assetType: "ASSIGNMENT", title: "Source", description: "Do the exercise", assignmentType: "TEXT_SUBMISSION",
    } } as never);
    vi.mocked(ContentLibraryService.saveCopy).mockResolvedValue({ code: 1000, result: {
      id: "copy-assignment", assetType: "ASSIGNMENT", title: "Source (Copy)", listed: true,
    } } as never);
    const router = createMemoryRouter([{ path: "/content-library/copy/:kind/:assetId", element: <ContentCopyEditorPage/> }], {
      initialEntries: ["/content-library/copy/ASSIGNMENT/source-assignment"],
    });
    render(<RouterProvider router={router}/>);

    expect(await screen.findByRole("heading", { name: "Edit your copy" })).toBeTruthy();
    expect(screen.getByText("View original content · read only")).toBeTruthy();
    expect(ContentLibraryService.saveCopy).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Save copy" }));

    await waitFor(() => expect(ContentLibraryService.saveCopy).toHaveBeenCalledWith(expect.objectContaining({
      type: "ASSIGNMENT", sourceAssetId: "source-assignment", title: "Source (Copy)", assignmentType: "TEXT_SUBMISSION",
    })));
    expect(await screen.findByText(/Your saved copy is independent/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Replace usage…" })).toBeTruthy();
    expect(CopyWorkingCopyRepository.delete).toHaveBeenCalledWith("ASSIGNMENT", "source-assignment");
  });
});
