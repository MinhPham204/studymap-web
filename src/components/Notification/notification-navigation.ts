export function getNavigationRoute(
  referenceType?: string,
  referenceId?: string,
): string | null {
  if (!referenceId || !referenceType) return null;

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

