import { beforeEach, describe, expect, it, vi } from "vitest";
import { classroomService } from "./class.service";
import { RoadmapService } from "../../service/roadmap.service";
import { loadAllocationTracking } from "./allocationTracking";

vi.mock("./class.service", () => ({ classroomService: { get: vi.fn() } }));
vi.mock("../../service/roadmap.service", () => ({ RoadmapService: { getTracking: vi.fn() } }));

describe("allocation tracking", () => {
  beforeEach(() => { vi.resetAllMocks(); });

  it("does not request learner progress for the class owner", async () => {
    vi.mocked(classroomService.get).mockResolvedValue({ owner: true } as never);
    expect(await loadAllocationTracking("class", "allocation", "roadmap")).toBeUndefined();
    expect(RoadmapService.getTracking).not.toHaveBeenCalled();
  });

  it("loads allocation progress for a learner", async () => {
    vi.mocked(classroomService.get).mockResolvedValue({ owner: false } as never);
    vi.mocked(RoadmapService.getTracking).mockResolvedValue({ result: { nodeTrackingStatus: [] } } as never);
    expect(await loadAllocationTracking("class", "allocation", "roadmap")).toEqual([]);
    expect(RoadmapService.getTracking).toHaveBeenCalledWith("roadmap", "allocation");
  });

  it("propagates access errors", async () => {
    vi.mocked(classroomService.get).mockRejectedValue(new Error("Forbidden"));
    await expect(loadAllocationTracking("class", "allocation", "roadmap")).rejects.toThrow("Forbidden");
    expect(RoadmapService.getTracking).not.toHaveBeenCalled();
  });
});
