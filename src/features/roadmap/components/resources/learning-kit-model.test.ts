import { describe, expect, it } from "vitest";
import type { RoadmapPublishedResponse } from "../../../../types/dto/roadmap.dto";
import { buildLearningKitInventory } from "./learning-kit-model";

const node = (nodeId: string, label: string, resources: NonNullable<RoadmapPublishedResponse["nodes"][number]["resources"]> = []) => ({
  nodeId,
  label,
  resources,
  style: { position: { x: 0, y: 0 }, measured: { width: 0, height: 0 }, type: "default", decoration: undefined },
});

const activity = (assetType: "QUIZ" | "ASSIGNMENT" | "FLASHCARD", assetId: string, nodeId?: string | null, position = 0) => ({
  logicalActivityId: `logical-${assetId}`,
  scope: nodeId ? "NODE" as const : "ROADMAP" as const,
  nodeId,
  assetType,
  assetId,
  position,
});

describe("buildLearningKitInventory", () => {
  it("groups Published resources and activities by node in saved order", () => {
    const inventory = buildLearningKitInventory({
      nodes: [
        node("node-1", "Basics", [
          { resourceId: "resource-2", title: "Second", order: 1 },
          { resourceId: "resource-1", title: "First", order: 0 },
        ]),
        node("node-2", "Practice"),
      ],
      attachments: [activity("QUIZ", "quiz-1", "node-1", 2), activity("FLASHCARD", "cards-1", "node-2")],
    });

    expect(inventory.groups.map((group) => group.label)).toEqual(["Basics", "Practice"]);
    expect(inventory.groups[0].entries.map((entry) => entry.key)).toEqual([
      "RESOURCE:resource-1", "RESOURCE:resource-2", "QUIZ:quiz-1",
    ]);
    expect(inventory.totals).toEqual({ RESOURCE: 2, QUIZ: 1, ASSIGNMENT: 0, FLASHCARD: 1 });
  });

  it("uses only the supplied Published snapshot, so un-published Draft changes do not alter it", () => {
    const published = { nodes: [node("node-1", "Basics")], attachments: [activity("QUIZ", "published-quiz", "node-1")] };
    const draft = { ...published, attachments: [...published.attachments, activity("ASSIGNMENT", "draft-only", "node-1")] };

    expect(buildLearningKitInventory(published).totals).toEqual({ RESOURCE: 0, QUIZ: 1, ASSIGNMENT: 0, FLASHCARD: 0 });
    expect(buildLearningKitInventory(published).groups.flatMap((group) => group.entries).some((entry) => entry.key.includes("draft-only"))).toBe(false);
    expect(draft.attachments).toHaveLength(2);
  });

  it("keeps the Published inventory identical for teacher and learner projections", () => {
    const published = {
      nodes: [node("node-1", "Basics", [{ resourceId: "resource-1", title: "Guide" }])],
      attachments: [activity("QUIZ", "quiz-1", "node-1"), activity("ASSIGNMENT", "assignment-1", "node-1")],
    };

    const teacherProjection = buildLearningKitInventory(published);
    const learnerProjection = buildLearningKitInventory(published);
    expect(teacherProjection).toEqual(learnerProjection);
    expect(teacherProjection.totals).toEqual({ RESOURCE: 1, QUIZ: 1, ASSIGNMENT: 1, FLASHCARD: 0 });
  });

  it("counts a repeated asset once within a node but keeps it when attached to another node", () => {
    const inventory = buildLearningKitInventory({
      nodes: [node("node-1", "One"), node("node-2", "Two")],
      attachments: [
        activity("QUIZ", "shared-quiz", "node-1", 0),
        { ...activity("QUIZ", "shared-quiz", "node-1", 1), logicalActivityId: "duplicate-placement" },
        activity("QUIZ", "shared-quiz", "node-2", 0),
      ],
    });

    expect(inventory.totals.QUIZ).toBe(2);
  });

  it("separates roadmap activities from orphaned legacy node activities", () => {
    const inventory = buildLearningKitInventory({
      nodes: [node("node-1", "Basics")],
      attachments: [activity("ASSIGNMENT", "roadmap-level"), activity("FLASHCARD", "orphan", "removed-node")],
    });

    expect(inventory.groups.map((group) => [group.scope, group.label])).toEqual([
      ["ROADMAP", "Roadmap activities"],
      ["LEGACY", "Legacy activities"],
    ]);
    expect(inventory.groups[0].entries.map((entry) => entry.key)).toEqual(["ASSIGNMENT:roadmap-level"]);
    expect(inventory.groups[1].entries.map((entry) => entry.key)).toEqual(["FLASHCARD:orphan"]);
    expect(inventory.total).toBe(2);
  });

  it("does not count roadmap activities as node progress entries", () => {
    const inventory = buildLearningKitInventory({
      nodes: [node("node-1", "Basics")],
      attachments: [activity("ASSIGNMENT", "roadmap-assignment"), activity("QUIZ", "node-quiz", "node-1")],
    });

    expect(inventory.groups.find((group) => group.scope === "ROADMAP")?.entries.map((entry) => entry.key)).toEqual(["ASSIGNMENT:roadmap-assignment"]);
    expect(inventory.groups.find((group) => group.nodeId === "node-1")?.entries.map((entry) => entry.key)).toEqual(["QUIZ:node-quiz"]);
    expect(inventory.totals.ASSIGNMENT).toBe(1);
    expect(inventory.totals.QUIZ).toBe(1);
  });
});
