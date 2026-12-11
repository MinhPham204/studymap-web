import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import StudentLearningPlan from "./StudentLearningPlan";

const mocks = vi.hoisted(() => ({ get: vi.fn(), published: vi.fn(), items: vi.fn(), progress: vi.fn(), teacherProgress: vi.fn(), currentPublished: vi.fn(), personalProgress: vi.fn() }));
vi.mock("../../service/axios-instance", () => ({ default: { get: mocks.get } }));
vi.mock("./class.service", () => ({
  classroomService: { publishedAllocation: mocks.published, learningItems: mocks.items, learningProgress: mocks.progress, teacherLearningProgress: mocks.teacherProgress },
  classError: (error: Error) => error.message,
}));
vi.mock("../../service/roadmap.service", () => ({ RoadmapService: { getCurrentPublishedRoadmap: mocks.currentPublished, getLearningProgress: mocks.personalProgress } }));
vi.mock("../roadmap/components/resources/ResourceStudyLink", () => ({ default: ({ label }: { label: string }) => <button>{label}</button> }));

const allocation = { classId: "class-a", allocationId: "allocation-a", roadmapId: "roadmap-a", assignedBy: "teacher", createdAt: "", updatedAt: "", deadlineAt: "2026-12-10T12:00:00Z" };

describe("StudentLearningPlan", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.published.mockResolvedValue({ published: { name: "Published roadmap", nodes: [
      { nodeId: "node-1", nodeType: "TOPIC_NODE", label: "First topic", content: "Lesson text", resources: [{ resourceId: "resource-1", title: "Reading", url: "https://example.test", required: true }] },
      { nodeId: "node-2", nodeType: "TOPIC_NODE", label: "Second topic", content: "More lesson" },
      { nodeId: "decoration", nodeType: "NO_TOPIC_NODE", label: "Outline separator" },
    ] } });
    mocks.items.mockResolvedValue([{ logicalActivityId: "quiz-1", assetId: "quiz-asset", assetType: "QUIZ", nodeId: "node-2", title: "Practice quiz", required: false, effectiveDeadlineAt: "2026-12-11T12:00:00Z" }]);
    mocks.progress.mockResolvedValue({ roadmapId: "roadmap-a", allocationId: "allocation-a", nodes: [
      { nodeId: "node-1", status: "DONE" }, { nodeId: "node-2", status: "IN_PROGRESS" },
    ], items: [
      { type: "CONTENT", nodeId: "node-1", itemId: "__node_content__", status: "DONE" },
      { type: "PUBLISHED_RESOURCE", nodeId: "node-1", itemId: "resource-1", status: "DONE" },
      { type: "QUIZ", nodeId: "node-2", itemId: "quiz-asset", logicalActivityId: "quiz-1", status: "IN_PROGRESS" },
    ] });
    mocks.get.mockImplementation((url: string) => Promise.resolve({ result: url.endsWith("/resources") ? [] : [] }));
  });

  it("renders progress and items from one allocation-scoped batch response", async () => {
    render(<StudentLearningPlan allocation={allocation} />);
    expect(await screen.findByText("Published roadmap")).toBeTruthy();
    expect(screen.getByText("1 / 2")).toBeTruthy();
    expect(screen.getAllByText("Done").length).toBeGreaterThan(0);
    expect(screen.getByText("Second topic")).toBeTruthy();
    expect(screen.getByText("Outline separator")).toBeTruthy();
    expect(screen.getByText("Practice quiz")).toBeTruthy();
    expect(mocks.progress).toHaveBeenCalledTimes(1);
    expect(mocks.progress).toHaveBeenCalledWith("class-a", "allocation-a");
    expect(screen.queryByText("Add resource")).toBeNull();
    expect(screen.queryByText("Add activity")).toBeNull();
  });

  it("loads another learner through the teacher read endpoint without tracking controls", async () => {
    mocks.teacherProgress.mockResolvedValue({ roadmapId: "roadmap-a", allocationId: "allocation-a", nodes: [
      { nodeId: "node-1", status: "IN_PROGRESS" }, { nodeId: "node-2", status: "PENDING" },
    ], items: [
      { type: "CONTENT", nodeId: "node-1", itemId: "__node_content__", status: "IN_PROGRESS", required: true },
      { type: "PUBLISHED_RESOURCE", nodeId: "node-1", itemId: "resource-1", status: "IN_PROGRESS", required: true },
      { type: "QUIZ", nodeId: "node-2", itemId: "quiz-asset", logicalActivityId: "quiz-1", status: "TO_LEARN", required: false },
    ] });
    render(<StudentLearningPlan classId="class-a" allocationId="allocation-a" roadmapId="roadmap-a" studentId="student-b" readOnly />);
    expect(await screen.findByText("Published roadmap")).toBeTruthy();
    expect(mocks.teacherProgress).toHaveBeenCalledWith("class-a", "allocation-a", "student-b");
    expect(mocks.progress).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Reading" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Practice quiz" })).toBeNull();
  });

  it("preserves Published order while search and status filters only narrow the list", async () => {
    render(<StudentLearningPlan allocation={allocation} />);
    await screen.findByText("Published roadmap");
    const topics = screen.getByLabelText("Published roadmap topics");
    expect(topics.textContent?.indexOf("First topic")).toBeLessThan(topics.textContent?.indexOf("Second topic") ?? -1);
    fireEvent.change(screen.getByPlaceholderText("Search topics and learning items"), { target: { value: "practice" } });
    expect(screen.queryByText("First topic")).toBeNull();
    expect(screen.getByText("Second topic")).toBeTruthy();
    expect(screen.getByText("Second topic").closest("summary")?.querySelector("span")?.textContent).toBe("2");
    fireEvent.change(screen.getByPlaceholderText("Search topics and learning items"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Filter by progress"), { target: { value: "DONE" } });
    expect(screen.getByText("First topic")).toBeTruthy();
    expect(screen.queryByText("Second topic")).toBeNull();
  });

  it("uses Smart Collapse once and exposes expand and collapse all controls", async () => {
    render(<StudentLearningPlan allocation={allocation} />);
    await screen.findByText("Published roadmap");
    const first = screen.getByText("First topic").closest("details");
    const second = screen.getByText("Second topic").closest("details");
    await waitFor(() => expect(first?.open).toBe(false));
    await waitFor(() => expect(second?.open).toBe(true));
    fireEvent.click(screen.getByRole("button", { name: "Expand all" }));
    await waitFor(() => expect(first?.open).toBe(true));
    fireEvent.click(screen.getByRole("button", { name: "Collapse all" }));
    await waitFor(() => expect(second?.open).toBe(false));
  });

  it("keeps the outline usable but does not invent progress when the batch read fails", async () => {
    mocks.progress.mockRejectedValueOnce(new Error("Progress unavailable"));
    render(<StudentLearningPlan allocation={allocation} />);
    expect(await screen.findByText("Published roadmap")).toBeTruthy();
    expect((await screen.findByRole("alert")).textContent).toContain("Progress unavailable");
    expect(screen.getAllByText("Progress unavailable").length).toBeGreaterThan(1);
    expect(screen.getByText("Topics completed").parentElement?.parentElement?.textContent).toContain("—");
  });

  it("loads the same outline in personal scope and routes node content through the supplied viewer callback", async () => {
    mocks.currentPublished.mockResolvedValue({ result: { roadmapId: "public-roadmap", name: "Public roadmap", nodes: [
      { nodeId: "public-node", label: "Public topic", content: "Lesson body", resources: [] },
    ], attachments: [{ logicalActivityId: "published-quiz-logical", assetType: "QUIZ", assetId: "published-quiz",
      scope: "ROADMAP", position: 0 }] } });
    mocks.personalProgress.mockResolvedValue({ result: { roadmapId: "public-roadmap", allocationId: null,
      nodes: [{ nodeId: "public-node", status: "IN_PROGRESS" }],
      items: [
        { type: "CONTENT", nodeId: "public-node", itemId: "__node_content__", status: "IN_PROGRESS", required: true },
        { type: "QUIZ", nodeId: null, itemId: "published-quiz", logicalActivityId: "published-quiz-logical", status: "TO_LEARN", required: true },
      ] } });
    const onOpenNode = vi.fn();
    const onOpenActivity = vi.fn();
    render(<StudentLearningPlan roadmapId="public-roadmap" onOpenNode={onOpenNode} onOpenActivity={onOpenActivity} />);
    expect(await screen.findByText("Public roadmap")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Public topic/ }));
    fireEvent.click(screen.getByRole("button", { name: "Learning Content" }));
    expect(onOpenNode).toHaveBeenCalledWith("public-node", "content");
    expect(screen.getAllByText("Required")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Quiz" }));
    expect(onOpenActivity).toHaveBeenCalledWith(expect.objectContaining({
      assetId: "published-quiz", logicalActivityId: "published-quiz-logical", required: true,
    }));
    expect(mocks.personalProgress).toHaveBeenCalledTimes(1);
  });
});
