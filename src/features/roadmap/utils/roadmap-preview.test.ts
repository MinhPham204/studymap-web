import { describe, expect, it } from "vitest";
import { countPreviewResources } from "./roadmap-preview";
import {
  MAX_PREVIEW_NODES,
  PREVIEW_DEFAULT_NODE_HEIGHT,
  PREVIEW_DEFAULT_NODE_WIDTH,
  buildPreviewGraph,
  getPreviewViewBox,
  shouldShowPreviewLabels,
} from "./roadmap-preview";

const node = (id: string, style: unknown, extra: Record<string, unknown> = {}) =>
  ({ nodeId: id, label: `Node ${id}`, style, ...extra }) as never;

const full = (x: number, y: number) => ({
  position: { x, y },
  measured: { width: 120, height: 50 },
});

describe("buildPreviewGraph", () => {
  it("keeps position, size, label and status of complete nodes", () => {
    const graph = buildPreviewGraph({
      nodes: [node("a", full(10, 20), { trackingStatus: "DONE" })],
      edges: [],
    });

    expect(graph.nodes).toEqual([
      { id: "a", label: "Node a", x: 10, y: 20, width: 120, height: 50, kind: "topic", resourceCount: 0, status: "DONE" },
    ]);
    expect(graph.sourceNodeCount).toBe(1);
  });

  it("falls back to the default size when measured is missing", () => {
    const graph = buildPreviewGraph({
      nodes: [node("a", { position: { x: 0, y: 0 } })],
    });

    expect(graph.nodes[0]).toMatchObject({
      width: PREVIEW_DEFAULT_NODE_WIDTH,
      height: PREVIEW_DEFAULT_NODE_HEIGHT,
    });
  });

  it("skips nodes without a usable position but counts them in the source", () => {
    const graph = buildPreviewGraph({
      nodes: [
        node("ok", full(0, 0)),
        node("no-style", undefined),
        node("no-position", { measured: { width: 1, height: 1 } }),
        node("nan", { position: { x: Number.NaN, y: 0 } }),
        node("undefined-y", { position: { x: 1, y: undefined } }),
      ],
    });

    expect(graph.nodes.map((item) => item.id)).toEqual(["ok"]);
    expect(graph.sourceNodeCount).toBe(5);
  });

  it("ignores unknown statuses and truncates long labels to 60 characters", () => {
    const graph = buildPreviewGraph({
      nodes: [
        node("a", full(0, 0), { trackingStatus: "WEIRD", label: "x".repeat(100) }),
      ],
    });

    expect(graph.nodes[0].status).toBeUndefined();
    expect(graph.nodes[0].label).toHaveLength(60);
    expect(graph.nodes[0].label.endsWith("…")).toBe(true);
  });

  it("drops edges that point to missing nodes and keeps valid ones", () => {
    const graph = buildPreviewGraph({
      nodes: [node("a", full(0, 0)), node("b", full(0, 100))],
      edges: [
        { source: "a", target: "b" },
        { source: "a", target: "ghost" },
        { source: "ghost", target: "b" },
      ] as never,
    });

    expect(graph.edges).toEqual([{ source: "a", target: "b" }]);
  });

  it("returns an empty graph for null, empty or non-array data", () => {
    expect(buildPreviewGraph(null).nodes).toEqual([]);
    expect(buildPreviewGraph({ nodes: null, edges: null })).toEqual({
      nodes: [],
      edges: [],
      sourceNodeCount: 0,
    });
    expect(buildPreviewGraph({ nodes: [], edges: [] }).nodes).toEqual([]);
  });

  it("deduplicates node ids and caps the number of drawn nodes", () => {
    const many = Array.from({ length: MAX_PREVIEW_NODES + 20 }, (_, index) =>
      node(`n${index}`, full(index * 10, 0)),
    );
    const graph = buildPreviewGraph({ nodes: [...many, node("n0", full(1, 1))] });

    expect(graph.nodes).toHaveLength(MAX_PREVIEW_NODES);
    expect(new Set(graph.nodes.map((item) => item.id)).size).toBe(MAX_PREVIEW_NODES);
    expect(graph.sourceNodeCount).toBe(MAX_PREVIEW_NODES + 21);
  });
});

describe("getPreviewViewBox", () => {
  it("contains every node and has a 16:9 aspect ratio", () => {
    const nodes = buildPreviewGraph({
      nodes: [node("a", full(0, 0)), node("b", full(300, 900))],
    }).nodes;
    const box = getPreviewViewBox(nodes);

    expect(box.width / box.height).toBeCloseTo(16 / 9, 5);
    for (const item of nodes) {
      expect(item.x).toBeGreaterThanOrEqual(box.x);
      expect(item.y).toBeGreaterThanOrEqual(box.y);
      expect(item.x + item.width).toBeLessThanOrEqual(box.x + box.width);
      expect(item.y + item.height).toBeLessThanOrEqual(box.y + box.height);
    }
  });

  it("returns a default frame when there are no nodes", () => {
    expect(getPreviewViewBox([])).toEqual({ x: 0, y: 0, width: 160, height: 90 });
  });
});

describe("shouldShowPreviewLabels", () => {
  it("shows labels for few nodes in a small frame only", () => {
    expect(shouldShowPreviewLabels(8, 600)).toBe(true);
    expect(shouldShowPreviewLabels(8, 1500)).toBe(false);
    expect(shouldShowPreviewLabels(41, 600)).toBe(false);
    expect(shouldShowPreviewLabels(0, 600)).toBe(false);
  });
});

import { buildPreviewGraphFromPreview, getRoadmapPreviewGraph } from "./roadmap-preview";

describe("buildPreviewGraphFromPreview", () => {
  const preview = {
    nodes: [
      { id: "a", label: "A", x: 0, y: 0, width: 120, height: 50 },
      { id: "b", label: "B", x: 0, y: 100, width: null, height: null },
      { id: "no-position", label: "C", x: null, y: 10, width: 1, height: 1 },
    ],
    edges: [
      { source: "a", target: "b" },
      { source: "a", target: "no-position" },
    ],
  };

  it("keeps nodes with coordinates, defaults a missing size and drops edges to skipped nodes", () => {
    const graph = buildPreviewGraphFromPreview(preview);

    expect(graph.nodes.map((n) => n.id)).toEqual(["a", "b"]);
    expect(graph.nodes[1]).toMatchObject({ width: 150, height: 40 });
    expect(graph.edges).toEqual([{ source: "a", target: "b" }]);
    expect(graph.sourceNodeCount).toBe(3);
  });

  it("returns an empty graph for null or empty previews", () => {
    expect(buildPreviewGraphFromPreview(null).nodes).toEqual([]);
    expect(buildPreviewGraphFromPreview(undefined).nodes).toEqual([]);
    expect(buildPreviewGraphFromPreview({ nodes: [], edges: [] }).nodes).toEqual([]);
  });
});

describe("getRoadmapPreviewGraph", () => {
  const legacyNodes = [
    { nodeId: "legacy", label: "L", style: { position: { x: 1, y: 2 }, measured: { width: 10, height: 10 } } },
  ] as never;

  it("uses the server preview when the field exists", () => {
    const graph = getRoadmapPreviewGraph({
      nodes: legacyNodes,
      edges: [],
      preview: { nodes: [{ id: "p", label: "P", x: 0, y: 0, width: 1, height: 1 }], edges: [] },
    });

    expect(graph.nodes.map((n) => n.id)).toEqual(["p"]);
  });

  it("draws nothing when the server says this viewer has no source (null)", () => {
    expect(getRoadmapPreviewGraph({ nodes: legacyNodes, edges: [], preview: null }).nodes).toEqual([]);
  });

  it("falls back to nodes when the server does not send the field at all", () => {
    expect(getRoadmapPreviewGraph({ nodes: legacyNodes, edges: [] }).nodes.map((n) => n.id)).toEqual(["legacy"]);
  });
});

describe("node kind and resource count", () => {
  const withStyle = (id: string, extra: Record<string, unknown>) =>
    ({
      nodeId: id,
      label: id,
      style: { position: { x: 0, y: 0 }, measured: { width: 100, height: 40 } },
      ...extra,
    }) as never;

  it("reads the kind and resource count from full node data", () => {
    const graph = buildPreviewGraph({
      nodes: [
        withStyle("start", { nodeType: "NO_TOPIC_NODE", resources: [] }),
        withStyle("t1", { nodeType: "TOPIC_NODE", resources: [{ resourceId: "r1" }, { resourceId: "r2" }] }),
        withStyle("legacy", {}),
      ],
    });

    expect(graph.nodes.map((n) => [n.kind, n.resourceCount])).toEqual([
      ["title", 0],
      ["topic", 2],
      ["topic", 0],
    ]);
    expect(countPreviewResources(graph)).toBe(2);
  });

  it("reads them from the server preview and treats missing fields of an older backend as topic with no resources", () => {
    const graph = buildPreviewGraphFromPreview({
      nodes: [
        { id: "a", label: "A", x: 0, y: 0, width: 1, height: 1, type: "NO_TOPIC_NODE", resourceCount: 0 },
        { id: "b", label: "B", x: 0, y: 1, width: 1, height: 1, type: "TOPIC_NODE", resourceCount: 6 },
        { id: "c", label: "C", x: 0, y: 2, width: 1, height: 1 },
        { id: "d", label: "D", x: 0, y: 3, width: 1, height: 1, type: "TOPIC_NODE", resourceCount: -4 },
      ],
      edges: [],
    });

    expect(graph.nodes.map((n) => [n.kind, n.resourceCount])).toEqual([
      ["title", 0],
      ["topic", 6],
      ["topic", 0],
      ["topic", 0],
    ]);
    expect(countPreviewResources(graph)).toBe(6);
  });
});
