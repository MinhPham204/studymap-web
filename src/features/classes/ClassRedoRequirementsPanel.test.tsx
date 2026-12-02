import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ClassRedoRequirementsPanel from "./ClassRedoRequirementsPanel";
const { redoRequirements, requestRedo, activityResultHistory } = vi.hoisted(() => ({ redoRequirements: vi.fn(), requestRedo: vi.fn(), activityResultHistory: vi.fn() }));
vi.mock("./class.service", () => ({ classroomService: { redoRequirements, requestRedo, activityResultHistory }, classError: (e: Error) => e.message }));
const row = { id: "redo", logicalActivityId: "activity", assetType: "QUIZ", studentId: "student", status: "PENDING", reason: "Updated questions" };
beforeEach(() => { vi.resetAllMocks(); redoRequirements.mockResolvedValue([]); activityResultHistory.mockResolvedValue([]); });
afterEach(cleanup);
it("does not expose creation controls or issue writes for teachers", async () => {
  render(<ClassRedoRequirementsPanel classId="class" allocationId="allocation" roadmapId="roadmap" audience="teacher"/>);
  await waitFor(() => expect(screen.queryByText(/Loading existing/)).toBeNull());
  expect(screen.queryByRole("combobox")).toBeNull();
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(requestRedo).not.toHaveBeenCalled();
});
it("preserves old and new submissions without a false empty-history message", async () => {
  redoRequirements.mockResolvedValue([row]);
  activityResultHistory.mockResolvedValue([{ resultId: "old", assetType: "QUIZ", title: "Old quiz", score: "0" }, { resultId: "new", assetType: "QUIZ", title: "Updated quiz", round: 2 }]);
  render(<ClassRedoRequirementsPanel classId="class" allocationId="allocation" roadmapId="roadmap" audience="student"/>);
  await screen.findByText(/Existing redo requests/);
  fireEvent.click(screen.getByText(/Existing redo requests/, { selector: "summary" }));
  expect(await screen.findByText(/Old quiz.*Score 0/)).toBeTruthy();
  expect(screen.getByText(/Updated quiz/)).toBeTruthy();
  expect(screen.queryByText("No linked submissions available.")).toBeNull();
  expect(activityResultHistory).toHaveBeenCalledWith("class", "allocation", "activity", "student", "student");
  expect(requestRedo).not.toHaveBeenCalled();
});
it("distinguishes unavailable history from no linked submissions", async () => {
  redoRequirements.mockResolvedValue([row]); activityResultHistory.mockRejectedValue(new Error("Unavailable"));
  render(<ClassRedoRequirementsPanel classId="class" allocationId="allocation" roadmapId="roadmap" audience="teacher"/>);
  await screen.findByText(/Existing redo requests/);
  fireEvent.click(screen.getByText(/Existing redo requests/, { selector: "summary" }));
  expect(await screen.findByText(/Unable to load submission history/)).toBeTruthy();
  expect(screen.queryByText("No linked submissions available.")).toBeNull();
});
