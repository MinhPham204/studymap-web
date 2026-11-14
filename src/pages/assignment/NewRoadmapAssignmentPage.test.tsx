import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { isValidNewAssignment } from "./new-roadmap-assignment.validation";
import NewRoadmapAssignmentPage from "./NewRoadmapAssignmentPage";
import { RoadmapService } from "../../service/roadmap.service";
import { vi } from "vitest";

describe("new roadmap assignment validation", () => {
  it("requires both a title and learner instructions", () => {
    expect(isValidNewAssignment("", "Instructions")).toBe(false);
    expect(isValidNewAssignment("Practice", "  ")).toBe(false);
    expect(isValidNewAssignment("  Practice  ", "  Explain your answer  ")).toBe(true);
  });

  it("creates and attaches only on Save, then returns to the library", async () => {
    const create = vi.spyOn(RoadmapService, "createAndAttachDraftActivity").mockResolvedValue({ result: { assetId: "assignment-9" } } as never);
    const router = createMemoryRouter([
      { path: "/assignments/new", element: <NewRoadmapAssignmentPage/> },
    ], { initialEntries: [{ pathname: "/assignments/new", state: { pendingRoadmapAssignment: {
      context: "LIBRARY", roadmapId: "roadmap-7", roadmapName: "Biology", title: "Lab", description: "Write a report", assignmentType: "FILE_UPLOAD",
    } } }] });
    render(<RouterProvider router={router}/>);
    expect(create).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/Supporting material URL/), { target: { value: "https://example.test/guide.pdf" } });
    fireEvent.click(screen.getByRole("button", { name: "Save assignment" }));
    await waitFor(() => expect(create).toHaveBeenCalledWith("roadmap-7", expect.objectContaining({
      assetType: "ASSIGNMENT", scope: "ROADMAP", assignment: expect.objectContaining({ title: "Lab", type: "FILE_UPLOAD", fileUrl: "https://example.test/guide.pdf" }),
    })));
    const payload = create.mock.calls[0][1] as { assignment: Record<string, unknown> };
    expect(payload.assignment).not.toHaveProperty("startDate");
    expect(payload.assignment).not.toHaveProperty("endDate");
    expect(await screen.findByRole("heading", { name: "Assignment saved" })).toBeTruthy();
    create.mockRestore();
  });

  it("keeps the draft after a failed Save and retries idempotently", async () => {
    const create = vi.spyOn(RoadmapService, "createAndAttachDraftActivity")
      .mockRejectedValueOnce(new Error("temporary failure"))
      .mockResolvedValueOnce({ result: { assetId: "assignment-10" } } as never);
    const router = createMemoryRouter([
      { path: "/assignments/new", element: <NewRoadmapAssignmentPage/> },
    ], { initialEntries: [{ pathname: "/assignments/new", state: { pendingRoadmapAssignment: {
      context: "LIBRARY", roadmapId: "roadmap-8", title: "Reflection", description: "Describe your approach", assignmentType: "TEXT_SUBMISSION",
    } } }] });
    render(<RouterProvider router={router}/>);
    fireEvent.click(screen.getByRole("button", { name: "Save assignment" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect((screen.getByLabelText("Assignment name") as HTMLInputElement).value).toBe("Reflection");
    fireEvent.click(screen.getByRole("button", { name: "Save assignment" }));
    await waitFor(() => expect(create).toHaveBeenCalledTimes(2));
    const firstPayload = create.mock.calls[0][1] as { requestId: string };
    const retryPayload = create.mock.calls[1][1] as { requestId: string };
    expect(retryPayload.requestId).toBe(firstPayload.requestId);
    expect(await screen.findByRole("heading", { name: "Assignment saved" })).toBeTruthy();
    create.mockRestore();
  });
});
