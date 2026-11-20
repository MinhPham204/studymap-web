import { RoadmapService } from "../../service/roadmap.service";

export async function loadRoadmapView(id: string) {
  const response = await RoadmapService.getRoadmapById(id);
  const roadmap = response.result;
  if (!roadmap) throw new Error("The roadmap could not be loaded.");

  // Authoring access is checked by the backend; viewers never fall back to Draft.
  if (roadmap.permission === "OWNER" || roadmap.permission === "EDIT") {
    const draft = (await RoadmapService.getRoadmapDraft(id)).result;
    if (!draft) throw new Error("The roadmap draft could not be loaded.");
    return { ...response, result: { ...roadmap, name: draft.name, description: draft.description,
      nodes: draft.nodes, edges: draft.edges, category: draft.category } };
  }

  const published = (await RoadmapService.getCurrentPublishedRoadmap(id)).result;
  if (!published) throw new Error("The Published roadmap could not be loaded.");
  const tracking = new Map((roadmap.nodes || []).map(node => [node.nodeId, node.trackingStatus]));
  return { ...response, result: { ...roadmap, name: published.name, description: published.description,
    nodes: (published.nodes || []).map(node => ({ ...node, trackingStatus: tracking.get(node.nodeId) ?? node.trackingStatus })),
    edges: published.edges || [], category: published.category } };
}
