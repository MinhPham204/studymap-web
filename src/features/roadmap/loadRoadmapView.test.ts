import { beforeEach, expect, it, vi } from "vitest";
import { RoadmapService } from "../../service/roadmap.service";
import { loadRoadmapView, startAllocationLearning } from "./loadRoadmapView";
import { MyLearningService } from "../../service/my-learning.service";

vi.mock("../../service/roadmap.service", () => ({ RoadmapService: {
  getRoadmapById: vi.fn(), getRoadmapDraft: vi.fn(), getCurrentPublishedRoadmap: vi.fn(), getTracking: vi.fn(),
} }));
vi.mock("../../service/my-learning.service", () => ({ MyLearningService: { startRoadmap: vi.fn() } }));

beforeEach(() => { vi.resetAllMocks(); vi.mocked(MyLearningService.startRoadmap).mockResolvedValue({ code: 1000, result: true }); });

it.each(["OWNER", "EDIT", "VIEW"])("uses Published in Learning Mode for %s permission", async permission => {
  vi.mocked(RoadmapService.getRoadmapById).mockResolvedValue({ code: 1000, result: {
    permission, nodes: [{ nodeId: "topic", trackingStatus: "DONE" }],
  } } as never);
  vi.mocked(RoadmapService.getCurrentPublishedRoadmap).mockResolvedValue({ code: 1000, result: {
    name: "Published course", nodes: [{ nodeId: "topic", label: "Published topic", content: "<p>Published</p>" }], edges: [], category: null,
  } } as never);
  vi.mocked(RoadmapService.getTracking).mockResolvedValue({ code: 1000, result: { nodeTrackingStatus: [{ nodeId: "topic", trackingStatus: "DONE" }] } } as never);
  vi.mocked(RoadmapService.getRoadmapDraft).mockResolvedValue({ code: 1000, result: {
    name: "Different draft", nodes: [{ nodeId: "topic", content: "<p>Draft</p>" }], edges: [], category: null,
  } } as never);
  expect((await loadRoadmapView("roadmap")).result).toMatchObject({ name: "Published course", nodes: [{ label: "Published topic", content: "<p>Published</p>", trackingStatus: "DONE" }] });
  expect(RoadmapService.getRoadmapDraft).not.toHaveBeenCalled();
});

it("merges personal tracking by Published node identity and excludes removed nodes", async () => {
  vi.mocked(RoadmapService.getRoadmapById).mockResolvedValue({ code: 1000, result: { nodes: [] } } as never);
  vi.mocked(RoadmapService.getCurrentPublishedRoadmap).mockResolvedValue({ code: 1000, result: { nodes: [{ nodeId: "kept" }, { nodeId: "new" }], edges: [] } } as never);
  vi.mocked(RoadmapService.getTracking).mockResolvedValue({ code: 1000, result: { nodeTrackingStatus: [{ nodeId: "kept", trackingStatus: "DONE" }, { nodeId: "removed", trackingStatus: "DONE" }] } } as never);
  expect((await loadRoadmapView("roadmap")).result.nodes).toMatchObject([{ nodeId: "kept", trackingStatus: "DONE" }, { nodeId: "new", trackingStatus: "PENDING" }]);
});

it("does not start personal learning when the route only opens the existing clone flow", async () => {
  vi.mocked(RoadmapService.getRoadmapById).mockResolvedValue({ code: 1000, result: { permission: "OWNER" } } as never);
  vi.mocked(RoadmapService.getCurrentPublishedRoadmap).mockResolvedValue({ code: 1000, result: { nodes: [], edges: [] } } as never);
  vi.mocked(RoadmapService.getTracking).mockResolvedValue({ code: 1000, result: { nodeTrackingStatus: [] } } as never);
  await loadRoadmapView("roadmap", { startLearning: false });
  expect(MyLearningService.startRoadmap).not.toHaveBeenCalled();
});

it("records each learner's allocation without adding markers for teacher management", async () => {
  await startAllocationLearning("roadmap", "allocation-1", "STUDENT");
  expect(MyLearningService.startRoadmap).toHaveBeenCalledWith("roadmap", "allocation-1");
  vi.mocked(MyLearningService.startRoadmap).mockClear();
  await startAllocationLearning("roadmap", "allocation-1", "TEACHER");
  expect(MyLearningService.startRoadmap).not.toHaveBeenCalled();
});

it("keeps allocation workspace in an error state when the server rejects its start", async () => {
  vi.mocked(MyLearningService.startRoadmap).mockResolvedValue({ code: 1000, result: false });
  await expect(startAllocationLearning("roadmap", "allocation-1", "STUDENT")).rejects.toThrow("class learning session");
});

it.each(["OWNER", "EDIT", "VIEW"])("does not fall back to Draft when Published is missing for %s", async permission => {
  vi.mocked(RoadmapService.getRoadmapById).mockResolvedValue({ code: 1000, result: { permission } } as never);
  const missing = { response: { status: 404, data: { code: 1039 } } };
  vi.mocked(RoadmapService.getCurrentPublishedRoadmap).mockRejectedValue(missing);
  vi.mocked(RoadmapService.getRoadmapDraft).mockResolvedValue({ code: 1000, result: { name: "Draft", nodes: [] } } as never);
  await expect(loadRoadmapView("roadmap")).rejects.toBe(missing);
  expect(RoadmapService.getRoadmapDraft).not.toHaveBeenCalled();
});

it("does not load content if metadata access is denied", async () => {
  vi.mocked(RoadmapService.getRoadmapById).mockRejectedValue(new Error("Forbidden"));
  await expect(loadRoadmapView("roadmap")).rejects.toThrow("Forbidden");
  expect(RoadmapService.getRoadmapDraft).not.toHaveBeenCalled();
  expect(RoadmapService.getCurrentPublishedRoadmap).not.toHaveBeenCalled();
});
