import type { RoadmapSource } from "../../../types/dto/roadmap.dto";

export function getSourceKey(source: RoadmapSource): string {
  return source.allocationId ?? "direct";
}

export function getSourceLabel(source: RoadmapSource): string {
  if (source.kind === "DIRECT") return "Shared directly";
  const className = source.className || "Assigned roadmap";
  return source.groupName ? `${className} · ${source.groupName}` : className;
}

/** Reader route of one source: class sources keep their class and allocation context. */
export function getRoadmapPath(roadmapId: string, source: { classId?: string | null; allocationId?: string | null }): string {
  const classContext = source.classId && source.allocationId
    ? `?classId=${encodeURIComponent(source.classId)}&allocationId=${encodeURIComponent(source.allocationId)}` : "";
  return `/roadmap/${encodeURIComponent(roadmapId)}${classContext}`;
}

const dateTime = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });

function parse(iso: string | null | undefined): number | null {
  const time = iso ? Date.parse(iso) : Number.NaN;
  return Number.isNaN(time) ? null : time;
}

/**
 * Schedule line of a source. A source that has not started cannot be opened yet; the API
 * still decides access when a learner opens it.
 */
export function getSourceSchedule(source: RoadmapSource, now: number = Date.now()): { started: boolean; text: string | null } {
  const start = parse(source.startAt);
  if (start !== null && start > now) return { started: false, text: `Starts ${dateTime.format(start)}` };
  const deadline = parse(source.deadlineAt);
  return { started: true, text: deadline === null ? null : `Due ${dateTime.format(deadline)}` };
}
