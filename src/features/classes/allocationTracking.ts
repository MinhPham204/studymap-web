import { classroomService } from "./class.service";
import { RoadmapService } from "../../service/roadmap.service";

export async function loadAllocationTracking(classId: string, allocationId: string, roadmapId: string) {
  const classroom = await classroomService.get(classId);
  if (classroom.owner) return undefined;
  return (await RoadmapService.getTracking(roadmapId, allocationId)).result?.nodeTrackingStatus;
}
