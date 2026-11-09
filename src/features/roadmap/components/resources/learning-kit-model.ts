import type {
  RoadmapActivityAttachment,
  RoadmapPublishedResponse,
} from "../../../../types/dto/roadmap.dto";
import type { Resource } from "../../../../types/Node";

export type LearningKitActivityType = RoadmapActivityAttachment["assetType"];
export type LearningKitFilter = "ALL" | "RESOURCE" | LearningKitActivityType;

export type LearningKitEntry =
  | { kind: "RESOURCE"; key: string; resource: Resource }
  | { kind: LearningKitActivityType; key: string; attachment: RoadmapActivityAttachment };

export type LearningKitGroup = {
  nodeId: string | null;
  scope: "ROADMAP" | "NODE" | "LEGACY";
  label: string;
  entries: LearningKitEntry[];
};

export type LearningKitInventory = {
  groups: LearningKitGroup[];
  total: number;
  totals: Record<"RESOURCE" | LearningKitActivityType, number>;
};

type PublishedInventorySource = Pick<RoadmapPublishedResponse, "nodes" | "attachments">;

/** Projects the Published graph and attachment manifest into a stable, role-neutral list. */
export function buildLearningKitInventory(
  published: PublishedInventorySource,
): LearningKitInventory {
  const nodeIds = new Set((published.nodes ?? []).map((node) => node.nodeId));
  const roadmap: LearningKitGroup = { nodeId: null, scope: "ROADMAP", label: "Roadmap activities", entries: [] };
  const groups = (published.nodes ?? []).map((node) => ({
    nodeId: node.nodeId,
    scope: "NODE" as const,
    label: node.label?.trim() || "Untitled node",
    entries: [] as LearningKitEntry[],
  }));
  const groupByNode = new Map(groups.map((group) => [group.nodeId, group]));
  const legacy: LearningKitGroup = { nodeId: null, scope: "LEGACY", label: "Legacy activities", entries: [] };
  const seenPerGroup = new Map<string, Set<string>>();

  const addActivity = (attachment: RoadmapActivityAttachment) => {
    const isPlaced = attachment.scope === "NODE" && Boolean(attachment.nodeId && nodeIds.has(attachment.nodeId));
    const isRoadmapActivity = attachment.scope === "ROADMAP" && !attachment.nodeId;
    const group = isPlaced ? groupByNode.get(attachment.nodeId!) : isRoadmapActivity ? roadmap : legacy;
    if (!group) return;
    const groupKey = group.scope === "NODE" ? group.nodeId! : group.scope.toLowerCase();
    const seen = seenPerGroup.get(groupKey) ?? new Set<string>();
    const identity = `${attachment.assetType}:${attachment.assetId}`;
    if (seen.has(identity)) return;
    seen.add(identity);
    seenPerGroup.set(groupKey, seen);
    group.entries.push({ kind: attachment.assetType, key: identity, attachment });
  };

  for (const attachment of published.attachments ?? []) addActivity(attachment);

  for (const group of groups) {
    const node = published.nodes?.find((candidate) => candidate.nodeId === group.nodeId);
    const seenResources = new Set<string>();
    const resources = [...(node?.resources ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    for (const [index, resource] of resources.entries()) {
      const identity = resource.resourceId || `${resource.fileId ?? resource.url ?? resource.title}:${index}`;
      if (seenResources.has(identity)) continue;
      seenResources.add(identity);
      group.entries.push({ kind: "RESOURCE", key: `RESOURCE:${identity}`, resource });
    }
    group.entries.sort((a, b) => {
      const orderOf = (entry: LearningKitEntry) => entry.kind === "RESOURCE"
        ? entry.resource.order ?? 0
        : entry.attachment.position ?? 0;
      return orderOf(a) - orderOf(b);
    });
  }

  const visibleGroups = [roadmap, ...groups].filter((group) => group.entries.length > 0);
  if (legacy.entries.length > 0) visibleGroups.push(legacy);

  const totals: LearningKitInventory["totals"] = {
    RESOURCE: 0,
    QUIZ: 0,
    ASSIGNMENT: 0,
    FLASHCARD: 0,
  };
  for (const group of visibleGroups) {
    for (const entry of group.entries) totals[entry.kind] += 1;
  }

  return {
    groups: visibleGroups,
    total: Object.values(totals).reduce((sum, value) => sum + value, 0),
    totals,
  };
}
