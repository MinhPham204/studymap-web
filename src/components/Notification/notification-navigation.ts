export function getNavigationRoute(
  referenceType?: string,
  referenceId?: string,
): string | null {
  if (!referenceId || !referenceType) return null;

  if (referenceType === "ASSIGNMENT_REVIEW") {
    try {
      const { roadmapId, assignmentId, allocationId, logicalActivityId } = JSON.parse(referenceId);
      if (typeof roadmapId !== "string" || !roadmapId || typeof assignmentId !== "string" || !assignmentId) return null;
      const query = new URLSearchParams();
      if (typeof allocationId === "string" && allocationId) query.set("allocationId", allocationId);
      if (typeof logicalActivityId === "string" && logicalActivityId) query.set("logicalActivityId", logicalActivityId);
      const path = `/roadmap/${encodeURIComponent(roadmapId)}/assignments/${encodeURIComponent(assignmentId)}/submit`;
      return query.size ? `${path}?${query}` : path;
    } catch { return null; }
  }

  if (referenceType === "CLASS_ALLOCATION") {
    try {
      const value: unknown = JSON.parse(referenceId);
      if (!value || typeof value !== "object") return null;
      const { classId, allocationId, roadmapId } = value as Record<string, unknown>;
      if (typeof classId !== "string" || !classId || typeof allocationId !== "string" || !allocationId || typeof roadmapId !== "string" || !roadmapId) return null;
      return `/roadmap/${encodeURIComponent(roadmapId)}?classId=${encodeURIComponent(classId)}&allocationId=${encodeURIComponent(allocationId)}`;
    } catch { return null; }
  }

  if (referenceType === "ROADMAP") {
    return `/roadmap/${encodeURIComponent(referenceId)}`;
  }
  if (referenceType === "CLASS") {
    return `/classes/${encodeURIComponent(referenceId)}?section=announcements`;
  }
  if (referenceType === "COMMUNITY_POST") {
    return `/community/posts/${encodeURIComponent(referenceId)}`;
  }

  return null;
}

