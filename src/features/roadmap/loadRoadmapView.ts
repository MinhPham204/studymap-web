import { RoadmapService } from "../../service/roadmap.service";
import { MyLearningService } from "../../service/my-learning.service";

export async function startAllocationLearning(id: string, allocationId: string, role?: string) {
  if (role !== "STUDENT") return;
  if ((await MyLearningService.startRoadmap(id, allocationId)).result !== true) {
    throw new Error("The class learning session could not be started.");
  }
}

export async function loadRoadmapView(id: string, options: { startLearning?: boolean } = {}) {
  const response = await RoadmapService.getRoadmapById(id);
  const roadmap = response.result;
  if (!roadmap) throw new Error("The roadmap could not be loaded.");

  // Learning Mode always renders Published, including for owners and editors.
  const published = (await RoadmapService.getCurrentPublishedRoadmap(id)).result;
  if (!published) throw new Error("The Published roadmap could not be loaded.");
  const trackingResponse = await RoadmapService.getTracking(id);
  if (!trackingResponse.result) throw new Error("The learning progress could not be loaded.");
  const authorizedCloneFlow = options.startLearning === false
    && (roadmap.permission === "OWNER" || roadmap.permission === "EDIT");
  if (!authorizedCloneFlow && (await MyLearningService.startRoadmap(id)).result !== true) throw new Error("The learning session could not be started.");
  const tracking = new Map(trackingResponse.result.nodeTrackingStatus.map(node => [node.nodeId, node.trackingStatus]));
  return { ...response, result: { ...roadmap, name: published.name, description: published.description,
    nodes: (published.nodes || []).map(node => ({ ...node, trackingStatus: tracking.get(node.nodeId) ?? "PENDING" })),
    edges: published.edges || [], category: published.category } };
}
