import type {
  EdgeResponse,
  NodeResponse,
  RoadmapPreview,
  RoadmapResponse,
} from "../../../types/dto/roadmap.dto";

export const MAX_PREVIEW_NODES = 150;
export const MAX_PREVIEW_LABELS = 40;
export const PREVIEW_LABEL_MAX_LENGTH = 60;
export const PREVIEW_DEFAULT_NODE_WIDTH = 150;
export const PREVIEW_DEFAULT_NODE_HEIGHT = 40;

export type PreviewNodeStatus = "PENDING" | "IN_PROGRESS" | "DONE" | "SKIP";

export type PreviewNode = {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** "title" for start/end/title nodes (NO_TOPIC_NODE), "topic" otherwise. */
  kind: "topic" | "title";
  resourceCount: number;
  status?: PreviewNodeStatus;
};

export type PreviewEdge = { source: string; target: string };

export type PreviewGraph = {
  nodes: PreviewNode[];
  edges: PreviewEdge[];
  /** Nodes in the source data, before dropping nodes without a position or over the cap. */
  sourceNodeCount: number;
};

type PreviewSource = {
  nodes?: Array<
    | (Pick<NodeResponse, "nodeId" | "label" | "trackingStatus" | "style"> &
        Partial<Pick<NodeResponse, "nodeType" | "resources">>)
    | null
    | undefined
  > | null;
  edges?: Array<Pick<EdgeResponse, "source" | "target"> | null | undefined> | null;
};

const STATUSES: PreviewNodeStatus[] = ["PENDING", "IN_PROGRESS", "DONE", "SKIP"];

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const positiveOr = (value: unknown, fallback: number) =>
  isFiniteNumber(value) && value > 0 ? value : fallback;

export const EMPTY_PREVIEW_GRAPH: PreviewGraph = {
  nodes: [],
  edges: [],
  sourceNodeCount: 0,
};

/**
 * Normalizes the node/edge data of a roadmap response into what the preview draws.
 * Nodes without a finite position are skipped; a missing size falls back to a default.
 */
export function buildPreviewGraph(source: PreviewSource | null | undefined): PreviewGraph {
  const rawNodes = Array.isArray(source?.nodes) ? source.nodes : [];
  const nodes: PreviewNode[] = [];
  const seen = new Set<string>();

  for (const raw of rawNodes) {
    if (nodes.length >= MAX_PREVIEW_NODES) break;
    if (!raw || typeof raw.nodeId !== "string" || seen.has(raw.nodeId)) continue;
    const style = raw.style as Partial<NodeResponse["style"]> | undefined;
    const x = style?.position?.x;
    const y = style?.position?.y;
    if (!isFiniteNumber(x) || !isFiniteNumber(y)) continue;

    const label = (raw.label ?? "").trim();
    const status = STATUSES.find((value) => value === raw.trackingStatus);
    seen.add(raw.nodeId);
    nodes.push({
      id: raw.nodeId,
      label:
        label.length > PREVIEW_LABEL_MAX_LENGTH
          ? `${label.slice(0, PREVIEW_LABEL_MAX_LENGTH - 1)}…`
          : label,
      x,
      y,
      width: positiveOr(style?.measured?.width, PREVIEW_DEFAULT_NODE_WIDTH),
      height: positiveOr(style?.measured?.height, PREVIEW_DEFAULT_NODE_HEIGHT),
      kind: raw.nodeType === "NO_TOPIC_NODE" ? "title" : "topic",
      resourceCount: Array.isArray(raw.resources) ? raw.resources.filter(Boolean).length : 0,
      ...(status ? { status } : {}),
    });
  }

  const rawEdges = Array.isArray(source?.edges) ? source.edges : [];
  const edges: PreviewEdge[] = rawEdges
    .filter(
      (edge): edge is Pick<EdgeResponse, "source" | "target"> =>
        !!edge && seen.has(edge.source) && seen.has(edge.target),
    )
    .map((edge) => ({ source: edge.source, target: edge.target }));

  return { nodes, edges, sourceNodeCount: rawNodes.length };
}

export type PreviewViewBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

const PREVIEW_ASPECT = 16 / 9;

/** Bounding box of all nodes plus padding, widened or heightened to a 16:9 frame so the drawing is centered. */
export function getPreviewViewBox(nodes: PreviewNode[]): PreviewViewBox {
  if (nodes.length === 0) return { x: 0, y: 0, width: 160, height: 90 };

  const minX = Math.min(...nodes.map((node) => node.x));
  const minY = Math.min(...nodes.map((node) => node.y));
  const maxX = Math.max(...nodes.map((node) => node.x + node.width));
  const maxY = Math.max(...nodes.map((node) => node.y + node.height));
  const padding = Math.max(24, Math.max(maxX - minX, maxY - minY) * 0.04);

  let width = maxX - minX + padding * 2;
  let height = maxY - minY + padding * 2;
  if (width / height < PREVIEW_ASPECT) {
    width = height * PREVIEW_ASPECT;
  } else {
    height = width / PREVIEW_ASPECT;
  }

  return {
    x: (minX + maxX) / 2 - width / 2,
    y: (minY + maxY) / 2 - height / 2,
    width,
    height,
  };
}

/** Labels stay only when there are few nodes and the drawing is not shrunk too far to read them. */
export function shouldShowPreviewLabels(nodeCount: number, viewBoxWidth: number): boolean {
  return nodeCount > 0 && nodeCount <= MAX_PREVIEW_LABELS && viewBoxWidth <= 960;
}

const truncateLabel = (label: string | null | undefined) => {
  const trimmed = (label ?? "").trim();
  return trimmed.length > PREVIEW_LABEL_MAX_LENGTH
    ? `${trimmed.slice(0, PREVIEW_LABEL_MAX_LENGTH - 1)}…`
    : trimmed;
};

/** Normalizes the reduced `preview` that the list APIs send (nodes with null coordinates are skipped). */
export function buildPreviewGraphFromPreview(
  preview: RoadmapPreview | null | undefined,
): PreviewGraph {
  const rawNodes = Array.isArray(preview?.nodes) ? preview.nodes : [];
  const nodes: PreviewNode[] = [];
  const seen = new Set<string>();

  for (const raw of rawNodes) {
    if (nodes.length >= MAX_PREVIEW_NODES) break;
    if (!raw || typeof raw.id !== "string" || seen.has(raw.id)) continue;
    if (!isFiniteNumber(raw.x) || !isFiniteNumber(raw.y)) continue;
    seen.add(raw.id);
    nodes.push({
      id: raw.id,
      label: truncateLabel(raw.label),
      x: raw.x,
      y: raw.y,
      width: positiveOr(raw.width, PREVIEW_DEFAULT_NODE_WIDTH),
      height: positiveOr(raw.height, PREVIEW_DEFAULT_NODE_HEIGHT),
      kind: raw.type === "NO_TOPIC_NODE" ? "title" : "topic",
      resourceCount:
        isFiniteNumber(raw.resourceCount) && raw.resourceCount > 0 ? Math.floor(raw.resourceCount) : 0,
    });
  }

  const rawEdges = Array.isArray(preview?.edges) ? preview.edges : [];
  const edges: PreviewEdge[] = rawEdges
    .filter((edge) => !!edge && seen.has(edge.source) && seen.has(edge.target))
    .map((edge) => ({ source: edge.source, target: edge.target }));

  return { nodes, edges, sourceNodeCount: rawNodes.length };
}

/**
 * Picks the data a list card draws from: the server `preview` when the field exists
 * (null means this viewer has no source), otherwise the nodes of an older backend.
 */
export function getRoadmapPreviewGraph(
  roadmap: Pick<RoadmapResponse, "nodes" | "edges" | "preview">,
): PreviewGraph {
  return roadmap.preview === undefined
    ? buildPreviewGraph(roadmap)
    : buildPreviewGraphFromPreview(roadmap.preview);
}

/** Total learning resources across the drawn nodes. */
export const countPreviewResources = (graph: PreviewGraph) =>
  graph.nodes.reduce((total, node) => total + node.resourceCount, 0);
