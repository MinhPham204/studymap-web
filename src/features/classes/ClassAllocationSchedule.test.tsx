import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ClassAllocationSchedule from "./ClassAllocationSchedule";
import type { ClassRoadmapAllocation } from "./class.service";

const { published, setSchedule, learningItems, setRequirements } = vi.hoisted(() => ({ published: vi.fn(), setSchedule: vi.fn(), learningItems: vi.fn(), setRequirements: vi.fn() }));
vi.mock("../../service/roadmap.service", () => ({ RoadmapService: { getCurrentPublishedRoadmap: published } }));
vi.mock("./class.service", () => ({ classroomService: { setSchedule, learningItems, setRequirements }, classError: (error: Error) => error.message }));
const allocation: ClassRoadmapAllocation = { allocationId: "allocation", classId: "class", roadmapId: "roadmap", groupId: "group", assignedBy: "teacher", createdAt: "", updatedAt: "", startAt: null, deadlineAt: "2030-01-02T00:00:00Z", nodeDeadlines: { node: "2030-01-03T00:00:00Z" } };
beforeEach(() => {
  vi.resetAllMocks();
  learningItems.mockResolvedValue([]);
  published.mockResolvedValue({ result: { nodes: [{ nodeId: "node", label: "Topic one" }] } });
  setSchedule.mockResolvedValue({ ...allocation, deadlineAt: null, nodeDeadlines: {} });
});
afterEach(cleanup);

it("keeps deadlines and requirements independent when one asset appears twice", async () => {
  learningItems.mockResolvedValue(["one", "two"].map(logicalActivityId => ({ logicalActivityId, nodeId: "node", assetId: "shared", assetType: "QUIZ", title: "Shared quiz", required: false })));
  setRequirements.mockResolvedValue(allocation);
  render(<ClassAllocationSchedule allocation={{ ...allocation, activityDeadlines: { one: "2030-01-04T00:00:00Z", two: "2030-01-05T00:00:00Z" } }} owner onSaved={vi.fn()}/>);
  const dates = await screen.findAllByLabelText(/Activity deadline: Shared quiz/);
  fireEvent.change(dates[0], { target: { value: "" } });
  fireEvent.click(screen.getByRole("button", { name: "Save schedule" }));
  await waitFor(() => expect(setSchedule).toHaveBeenCalledWith("class", "allocation", expect.objectContaining({ activityDeadlines: { two: "2030-01-05T00:00:00Z" } })));
  await screen.findByText("Schedule saved.");
  fireEvent.click(screen.getAllByRole("checkbox")[1]);
  fireEvent.click(screen.getByRole("button", { name: "Save requirements" }));
  await waitFor(() => expect(setRequirements).toHaveBeenCalledWith("class", "allocation", [
    { logicalActivityId: "one", assetId: "shared", assetType: "QUIZ", required: false },
    { logicalActivityId: "two", assetId: "shared", assetType: "QUIZ", required: true },
  ]));
  await screen.findByText("Requirements saved.");
});

it("removes node and allocation deadlines explicitly without changing the group", async () => {
  const onSaved = vi.fn();
  render(<ClassAllocationSchedule allocation={allocation} owner onSaved={onSaved}/>);
  const node = await screen.findByLabelText("Deadline: Topic one");
  fireEvent.change(node, { target: { value: "" } });
  fireEvent.change(screen.getByLabelText("Allocation deadline"), { target: { value: "" } });
  fireEvent.click(screen.getByRole("button", { name: "Save schedule" }));
  await waitFor(() => expect(setSchedule).toHaveBeenCalledWith("class", "allocation", { startAt: null, deadlineAt: null, nodeDeadlines: {}, activityDeadlines: {} }));
  await screen.findByText("Schedule saved.");
  expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ groupId: "group" }));
});

it("preserves the exact server instants when saved without date edits", async () => {
  render(<ClassAllocationSchedule allocation={allocation} owner onSaved={vi.fn()}/>);
  await screen.findByLabelText("Deadline: Topic one");
  fireEvent.click(screen.getByRole("button", { name: "Save schedule" }));
  await waitFor(() => expect(setSchedule).toHaveBeenCalledWith("class", "allocation", {
    startAt: null, deadlineAt: allocation.deadlineAt, nodeDeadlines: allocation.nodeDeadlines, activityDeadlines: {},
  }));
});

it("retains unsaved dates and reports a failed request", async () => {
  setSchedule.mockRejectedValue(new Error("Schedule rejected"));
  const onSaved = vi.fn();
  render(<ClassAllocationSchedule allocation={allocation} owner onSaved={onSaved}/>);
  await screen.findByLabelText("Deadline: Topic one");
  fireEvent.change(screen.getByLabelText("Allocation deadline"), { target: { value: "2030-02-01T12:00:00" } });
  fireEvent.click(screen.getByRole("button", { name: "Save schedule" }));
  expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Schedule rejected Reload topics");
  expect((screen.getByLabelText("Allocation deadline") as HTMLInputElement).value).toBe("2030-02-01T12:00");
  expect(screen.queryByText("Schedule saved.")).toBeNull();
  expect(onSaved).not.toHaveBeenCalled();
});

it("shows learner dates and deadline fallback without teacher controls", () => {
  render(<ClassAllocationSchedule allocation={allocation} owner={false} onSaved={vi.fn()}/>);
  expect(screen.getByRole("region", { name: "Learning schedule" })).toBeTruthy();
  expect(screen.getByText(/Topic deadlines override/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Save schedule" })).toBeNull();
  expect(published).not.toHaveBeenCalled();
});
