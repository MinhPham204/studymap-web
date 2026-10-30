import { createContext, useContext } from "react";
import type { Allocation, AssignedRoadmap } from "../classes/allocation.service";
import type { ManualNodeTracking, Progress, StudyPlan } from "../classes/study.service";
import type { RoadmapResponse } from "../../types/dto/roadmap.dto";

export const assignedRoadmapUrl = (a: Pick<AssignedRoadmap, "roadmapId" | "classId" | "allocationId">) =>
  `/roadmap/${encodeURIComponent(a.roadmapId)}?${new URLSearchParams({ classId: a.classId, allocationId: a.allocationId, legacyAllocation: "true" })}`;

export function assignedRoadmapSnapshot(a: Allocation): RoadmapResponse {
  return { id: a.roadmapId, name: a.name, description: a.completionRequirements, ownerId: "", permission: "VIEW",
    scope: "GROUP", category: null, totalStar: 0, edges: a.edges ?? [],
    nodes: a.nodes.map(n => ({ ...n, resources: n.resources?.filter(r => !!r.url).map(r => ({ title: r.title ?? "Tài liệu", url: r.url ?? "" })),
      style: n.style ?? { position: { x: 0, y: 0 }, measured: { width: 184, height: 44 }, type: undefined, decoration: undefined } })),
  };
}

export type AssignedRoadmapContextValue = {
  allocation: Allocation; owner: boolean; className: string; plan: StudyPlan;
  progress: Progress | null; refresh: () => Promise<void>;
  manualTracking?: ManualNodeTracking[];
};
export const AssignedRoadmapContext = createContext<AssignedRoadmapContextValue | null>(null);
export const useAssignedRoadmap = () => useContext(AssignedRoadmapContext);
