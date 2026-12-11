import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import UnifiedLearningPlan from "./UnifiedLearningPlan";

const mocks = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn(), delete: vi.fn(), schedule: vi.fn(), requirements: vi.fn(), published: vi.fn(), items: vi.fn() }));
vi.mock("../../service/axios-instance", () => ({ default: { get: mocks.get, put: mocks.put, post: mocks.post, delete: mocks.delete } }));
vi.mock("../../service/storage.service", () => ({ storageService: { getAccessUrl: (id: string) => `/file/${id}/access` } }));
vi.mock("./class.service", () => ({ classroomService: { publishedAllocation: mocks.published, learningItems: mocks.items, setSchedule: mocks.schedule, setRequirements: mocks.requirements }, classError: (e: Error) => e.message }));
vi.mock("./ClassActivityPlacementPanel", () => ({ default: () => null }));
vi.mock("../roadmap/components/resources/ResourceStudyLink", () => ({ default: () => <span>Open</span> }));

const allocation = { classId: "class-a", allocationId: "alloc-a", roadmapId: "roadmap-a", assignedBy: "teacher", createdAt: "", updatedAt: "", deadlineAt: null };

describe("UnifiedLearningPlan", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.published.mockResolvedValue({ published: { name: "Roadmap", nodes: [{ nodeId: "node-a", label: "Topic", content: "Lesson", resources: [{ resourceId: "pub-r", title: "Published notes", url: "https://example.com", required: true }] }] } });
    mocks.items.mockResolvedValue([{ logicalActivityId: "quiz-a", assetId: "quiz", assetType: "QUIZ", nodeId: "node-a", title: "Practice", required: false }]);
    mocks.schedule.mockImplementation((_classId: string, _allocationId: string, value: object) => Promise.resolve(value));
    mocks.requirements.mockResolvedValue(allocation);
    mocks.put.mockResolvedValue({ result: [] });
    mocks.post.mockResolvedValue({ result: {} });
    mocks.delete.mockResolvedValue({ result: {} });
    mocks.get.mockImplementation((url: string) => Promise.resolve({ result: url.endsWith("/resources") ? [{ id: "class-r", scope: "ROADMAP", nodeId: null, resource: { title: "Class notes", url: "https://example.com/class" } }] : [] }));
  });

  it.each([true, false])("loads one hierarchy for owner=%s", async (owner) => {
    render(<UnifiedLearningPlan allocation={allocation} owner={owner} onSaved={() => {}} />);
    expect(await screen.findByText("Published notes", { exact: false })).toBeTruthy();
    expect(screen.getByText("Class notes", { exact: false })).toBeTruthy();
    expect(screen.getByText("Learning Content · Published")).toBeTruthy();
    expect(screen.getByText("QUIZ · Practice", { exact: false })).toBeTruthy();
    expect(mocks.published).toHaveBeenCalledWith("class-a", "alloc-a");
    expect(mocks.get).toHaveBeenCalledWith(expect.stringContaining("/classes/class-a/allocations/alloc-a/resources"));
    await waitFor(() => expect(mocks.get).toHaveBeenCalledWith(expect.stringContaining("/item-configs")));
    expect(screen.queryAllByText("+ Add resource").length > 0).toBe(owner);
  });

  it("saves a resource requirement to the selected allocation and refreshes inventory", async () => {
    render(<UnifiedLearningPlan allocation={allocation} owner onSaved={() => {}} />);
    const control = await screen.findByLabelText("Requirement: Published notes");
    fireEvent.change(control, { target: { value: "false" } });
    await waitFor(() => expect(mocks.put).toHaveBeenCalledWith(expect.stringContaining("/classes/class-a/allocations/alloc-a/item-configs"), expect.objectContaining({ type: "PUBLISHED_RESOURCE", nodeId: "node-a", itemId: "pub-r", required: false })));
    await waitFor(() => expect(mocks.published).toHaveBeenCalledTimes(2));
  });

  it("saves and clears the roadmap deadline, then reloads the outline", async () => {
    const firstView = render(<UnifiedLearningPlan allocation={allocation} owner onSaved={() => {}} />);
    const deadline = (await screen.findAllByLabelText("Deadline"))[0];
    fireEvent.change(deadline, { target: { value: "2026-12-05T12:30" } });
    fireEvent.blur(deadline);
    await waitFor(() => expect(mocks.schedule).toHaveBeenCalledWith("class-a", "alloc-a", expect.objectContaining({ deadlineAt: new Date("2026-12-05T12:30").toISOString() })));
    await waitFor(() => expect(mocks.published).toHaveBeenCalledTimes(2));

    firstView.unmount();
    const updatedAllocation = { ...allocation, deadlineAt: new Date("2026-12-05T12:30").toISOString() };
    const view = render(<UnifiedLearningPlan allocation={updatedAllocation} owner onSaved={() => {}} />);
    const inheritedNodeDeadline = (await screen.findAllByLabelText("Deadline"))[1];
    fireEvent.change(inheritedNodeDeadline, { target: { value: "" } });
    fireEvent.blur(inheritedNodeDeadline);
    await waitFor(() => expect(mocks.schedule).toHaveBeenLastCalledWith("class-a", "alloc-a", expect.objectContaining({ deadlineAt: updatedAllocation.deadlineAt, nodeDeadlines: {} })));
    expect(view.container.textContent).toContain("Inherited:");
  });

  it("updates activity requirements for this allocation and refreshes the outline", async () => {
    render(<UnifiedLearningPlan allocation={allocation} owner onSaved={() => {}} />);
    fireEvent.change(await screen.findByLabelText("Requirement: Practice"), { target: { value: "true" } });
    await waitFor(() => expect(mocks.requirements).toHaveBeenCalledWith("class-a", "alloc-a", [expect.objectContaining({ logicalActivityId: "quiz-a", required: true })]));
    await waitFor(() => expect(mocks.published).toHaveBeenCalledTimes(2));
  });

  it("adds and removes class-only resources in place and refreshes inventory", async () => {
    render(<UnifiedLearningPlan allocation={allocation} owner onSaved={() => {}} />);
    fireEvent.click((await screen.findAllByRole("button", { name: "+ Add resource" }))[0]);
    fireEvent.change(screen.getByPlaceholderText("Title"), { target: { value: "Extra reading" } });
    fireEvent.change(screen.getByPlaceholderText("External URL"), { target: { value: "https://example.com/extra" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(mocks.post).toHaveBeenCalledWith(expect.stringContaining("/classes/class-a/allocations/alloc-a/resources"), expect.objectContaining({ scope: "ROADMAP", nodeId: null, resource: expect.objectContaining({ title: "Extra reading", url: "https://example.com/extra", required: false }) })));
    await waitFor(() => expect(mocks.published).toHaveBeenCalledTimes(2));

    fireEvent.click(await screen.findByRole("button", { name: "Remove" }));
    await waitFor(() => expect(mocks.delete).toHaveBeenCalledWith(expect.stringContaining("/resources/class-r")));
    await waitFor(() => expect(mocks.published).toHaveBeenCalledTimes(3));
  });
});
