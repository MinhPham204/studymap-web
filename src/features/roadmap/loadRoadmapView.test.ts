import { beforeEach, expect, it, vi } from "vitest";
import { RoadmapService } from "../../service/roadmap.service";
import { loadRoadmapView } from "./loadRoadmapView";

vi.mock("../../service/roadmap.service", () => ({ RoadmapService: {
  getRoadmapById: vi.fn(), getRoadmapDraft: vi.fn(), getCurrentPublishedRoadmap: vi.fn(),
} }));

beforeEach(() => { vi.resetAllMocks(); });

it.each(["OWNER", "EDIT"])("opens the draft in the viewer for %s without requesting Published", async permission => {
  vi.mocked(RoadmapService.getRoadmapById).mockResolvedValue({ code: 1000, result: {
    id: "roadmap", name: "Old", permission, ownerId: "author", nodes: [], edges: [],
  } } as never);
  vi.mocked(RoadmapService.getRoadmapDraft).mockResolvedValue({ code: 1000, result: {
    name: "Current draft", nodes: [{ nodeId: "draft-topic" }], edges: [], category: null,
  } } as never);
  expect((await loadRoadmapView("roadmap")).result).toMatchObject({ name: "Current draft", permission, nodes: [{ nodeId: "draft-topic" }] });
  expect(RoadmapService.getCurrentPublishedRoadmap).not.toHaveBeenCalled();
});

it("keeps viewer content Published and retains learner tracking", async () => {
  vi.mocked(RoadmapService.getRoadmapById).mockResolvedValue({ code: 1000, result: {
    permission: "VIEW", nodes: [{ nodeId: "topic", trackingStatus: "DONE" }],
  } } as never);
  vi.mocked(RoadmapService.getCurrentPublishedRoadmap).mockResolvedValue({ code: 1000, result: {
    name: "Published course", nodes: [{ nodeId: "topic", label: "Published topic" }], edges: [], category: null,
  } } as never);
  expect((await loadRoadmapView("roadmap")).result).toMatchObject({ name: "Published course", nodes: [{ label: "Published topic", trackingStatus: "DONE" }] });
  expect(RoadmapService.getRoadmapDraft).not.toHaveBeenCalled();
});

it("does not expose a draft to viewers when Published is missing", async () => {
  vi.mocked(RoadmapService.getRoadmapById).mockResolvedValue({ code: 1000, result: { permission: "VIEW" } } as never);
  const missing = { response: { status: 404, data: { code: 1039 } } };
  vi.mocked(RoadmapService.getCurrentPublishedRoadmap).mockRejectedValue(missing);
  await expect(loadRoadmapView("roadmap")).rejects.toBe(missing);
  expect(RoadmapService.getRoadmapDraft).not.toHaveBeenCalled();
});

it("does not load content if metadata access is denied", async () => {
  vi.mocked(RoadmapService.getRoadmapById).mockRejectedValue(new Error("Forbidden"));
  await expect(loadRoadmapView("roadmap")).rejects.toThrow("Forbidden");
  expect(RoadmapService.getRoadmapDraft).not.toHaveBeenCalled();
  expect(RoadmapService.getCurrentPublishedRoadmap).not.toHaveBeenCalled();
});
