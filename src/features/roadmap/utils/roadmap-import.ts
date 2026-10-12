import type { CSSProperties } from 'react';
import { CustomeNodeTypes } from '../../../constants/roadmap-config';
import type { Resource } from '../../../types/Node';
import type {
  EdgeResponse,
  NodeResponse,
  RoadmapInfo,
} from '../../../types/dto/roadmap.dto';
import {
  NODE_STYLE_PRESETS,
  EDGE_STYLE_PRESETS,
} from '../constants/style-presets';

type PositionLike = {
  x?: number;
  y?: number;
};

type SizeLike = {
  width?: number;
  height?: number;
};

export type RoadmapImportNode = {
  id?: string;
  label?: string;
  content?: string;
  type?: string;
  position?: PositionLike;
  measured?: SizeLike;
  size?: SizeLike;
  trackingStatus?: string;
  resources?: Resource[];
  style?: CSSProperties;
  linksTo?: string[];
};

export type RoadmapImportEdge = {
  id?: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
  animated?: boolean;
  style?: CSSProperties;
};

export type RoadmapImportFile = {
  name?: string;
  description?: string;
  nodes: RoadmapImportNode[];
  edges?: RoadmapImportEdge[];
};

const DEFAULT_TOPIC_STYLE =
  NODE_STYLE_PRESETS.find((preset) => preset.id === 'roadmap')?.style ?? {};
const DEFAULT_CARD_STYLE =
  NODE_STYLE_PRESETS.find((preset) => preset.id === 'soft')?.style ?? {};
const DEFAULT_EDGE_STYLE = EDGE_STYLE_PRESETS.find(
  (preset) => preset.id === 'roadmap',
)?.style ?? {
  stroke: '#0f172a',
  strokeWidth: 2.4,
};
const DEFAULT_EDGE_MARKER = EDGE_STYLE_PRESETS.find(
  (preset) => preset.id === 'roadmap',
)?.markerEnd;

const DEFAULT_NODE_SIZES: Record<string, { width: number; height: number }> = {
  [CustomeNodeTypes.RECTANGLE_TOPIC]: { width: 184, height: 44 },
  [CustomeNodeTypes.LABEL]: { width: 160, height: 40 },
  [CustomeNodeTypes.LABELED_GROUP]: { width: 184, height: 44 },
  [CustomeNodeTypes.PARAGRAPH]: { width: 220, height: 72 },
  [CustomeNodeTypes.RESOURCE]: { width: 220, height: 100 },
};

const DEFAULT_VERTICAL_LAYOUT = {
  startX: 80,
  startY: 40,
  gapY: 150,
};

export const ROADMAP_IMPORT_TEMPLATE: RoadmapImportFile = {
  name: 'Frontend Basics',
  description: 'A sample roadmap file that can be imported into the editor.',
  nodes: [
    {
      id: 'html',
      label: 'HTML',
      content:
        '<p>Learn semantic HTML, forms, and accessibility fundamentals.</p>',
      position: { x: 80, y: 40 },
    },
    {
      id: 'css',
      label: 'CSS',
      content: '<p>Understand selectors, the box model, flexbox, and grid.</p>',
      position: { x: 80, y: 190 },
    },
    {
      id: 'javascript',
      label: 'JavaScript',
      content:
        '<p>Practice variables, functions, DOM APIs, and async programming.</p>',
      position: { x: 80, y: 340 },
    },
  ],
  edges: [
    { source: 'html', target: 'css' },
    { source: 'css', target: 'javascript' },
  ],
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const asFiniteNumber = (value: unknown, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;

const asString = (value: unknown, fallback = '') =>
  typeof value === 'string' ? value : fallback;

const normalizeNodeType = (value: unknown) => {
  if (typeof value !== 'string') {
    return CustomeNodeTypes.RECTANGLE_TOPIC;
  }

  const normalized = value.trim().toLowerCase();

  if (
    normalized === 'rounded-rectangle' ||
    normalized === 'rounded rectangle' ||
    normalized === 'rectangle' ||
    normalized === 'rectangle topic'
  ) {
    return CustomeNodeTypes.RECTANGLE_TOPIC;
  }

  const supportedTypes = Object.values(CustomeNodeTypes);

  return supportedTypes.includes(value)
    ? value
    : CustomeNodeTypes.RECTANGLE_TOPIC;
};

const normalizeTrackingStatus = (value: unknown) => {
  if (typeof value !== 'string') {
    return undefined;
  }

  const normalized = value
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');
  const allowedStatuses = new Set(['PENDING', 'IN_PROGRESS', 'DONE', 'SKIP']);

  return allowedStatuses.has(normalized) ? normalized : undefined;
};

const buildDefaultNodeStyle = (nodeType: string): CSSProperties => ({
  ...(nodeType === CustomeNodeTypes.RECTANGLE_TOPIC
    ? DEFAULT_TOPIC_STYLE
    : DEFAULT_CARD_STYLE),
  boxSizing: 'border-box',
});

const createId = (prefix: string) => {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }

  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
};

export const parseRoadmapImportText = (text: string): RoadmapImportFile => {
  const parsed = JSON.parse(text) as unknown;

  if (!isObject(parsed)) {
    throw new Error('The import file must be a JSON object.');
  }

  if (!Array.isArray(parsed.nodes) || parsed.nodes.length === 0) {
    throw new Error('The import file must include a non-empty `nodes` array.');
  }

  return {
    name:
      asString(parsed.name, 'Imported Roadmap').trim() || 'Imported Roadmap',
    description: asString(parsed.description).trim(),
    nodes: parsed.nodes as RoadmapImportNode[],
    edges: Array.isArray(parsed.edges)
      ? (parsed.edges as RoadmapImportEdge[])
      : undefined,
  };
};

export const buildRoadmapFromImport = (
  file: RoadmapImportFile,
  options: { category?: RoadmapInfo['category'] } = {},
): {
  roadmapInfo: RoadmapInfo;
  nodes: NodeResponse[];
  edges: EdgeResponse[];
} => {
  const fallbackCategory = options.category ?? {
    id: '',
    name: 'Imported',
    description: 'Imported from a roadmap file.',
  };

  const nodeIdSet = new Set<string>();
  const linkedTargets = new Map<string, string[]>();

  const nodes = file.nodes.map((rawNode, index) => {
    const rawNodeRecord = (isObject(rawNode) ? rawNode : {}) as Record<
      string,
      unknown
    >;
    const nodeType = normalizeNodeType(rawNodeRecord.type);
    const fallbackPosition = {
      x: DEFAULT_VERTICAL_LAYOUT.startX,
      y: DEFAULT_VERTICAL_LAYOUT.startY + index * DEFAULT_VERTICAL_LAYOUT.gapY,
    };
    const measuredSource = isObject(rawNodeRecord.measured)
      ? rawNodeRecord.measured
      : isObject(rawNodeRecord.size)
        ? rawNodeRecord.size
        : {};
    const defaultSize = DEFAULT_NODE_SIZES[nodeType] ?? {
      width: 184,
      height: 44,
    };
    const nodeId = asString(rawNodeRecord.id).trim() || createId('node');
    const nodeLabel =
      asString(rawNodeRecord.label, `Node ${index + 1}`).trim() ||
      `Node ${index + 1}`;
    const linksTo = Array.isArray(rawNodeRecord.linksTo)
      ? rawNodeRecord.linksTo.filter(
          (item): item is string =>
            typeof item === 'string' && item.trim().length > 0,
        )
      : [];

    nodeIdSet.add(nodeId);
    linkedTargets.set(nodeId, linksTo);

    return {
      nodeId,
      label: nodeLabel,
      content: asString(rawNodeRecord.content),
      trackingStatus: normalizeTrackingStatus(rawNodeRecord.trackingStatus),
      nodeType:
        nodeType === CustomeNodeTypes.RECTANGLE_TOPIC
          ? 'TOPIC_NODE'
          : 'NO_TOPIC_NODE',
      resources: Array.isArray(rawNodeRecord.resources)
        ? (rawNodeRecord.resources.filter(
            (resource): resource is Resource =>
              isObject(resource) && typeof resource.url === 'string',
          ) as Resource[])
        : undefined,
      style: {
        position: {
          x: asFiniteNumber(
            isObject(rawNodeRecord.position)
              ? rawNodeRecord.position.x
              : undefined,
            fallbackPosition.x,
          ),
          y: asFiniteNumber(
            isObject(rawNodeRecord.position)
              ? rawNodeRecord.position.y
              : undefined,
            fallbackPosition.y,
          ),
        },
        measured: {
          width: asFiniteNumber(measuredSource.width, defaultSize.width),
          height: asFiniteNumber(measuredSource.height, defaultSize.height),
        },
        type: nodeType,
        decoration: {
          ...buildDefaultNodeStyle(nodeType),
          ...(isObject(rawNodeRecord.style)
            ? (rawNodeRecord.style as CSSProperties)
            : {}),
        },
      },
    } satisfies NodeResponse;
  });

  const explicitEdges = (file.edges ?? []).map((rawEdge, index) => {
    const rawEdgeRecord = (isObject(rawEdge) ? rawEdge : {}) as Record<
      string,
      unknown
    >;
    const source = asString(rawEdgeRecord.source).trim();
    const target = asString(rawEdgeRecord.target).trim();

    if (!source || !target) {
      throw new Error(
        `Edge #${index + 1} must include both \`source\` and \`target\`.`,
      );
    }

    if (!nodeIdSet.has(source) || !nodeIdSet.has(target)) {
      throw new Error(
        `Edge \`${source} -> ${target}\` references a node that does not exist.`,
      );
    }

    return {
      edgeId:
        asString(rawEdgeRecord.id).trim() ||
        `edge-${source}-${target}-${index}`,
      source,
      target,
      style: {
        sourceHandle:
          rawEdgeRecord.sourceHandle === null ||
          typeof rawEdgeRecord.sourceHandle === 'string'
            ? rawEdgeRecord.sourceHandle
            : 'bottom-in',
        targetHandle:
          rawEdgeRecord.targetHandle === null ||
          typeof rawEdgeRecord.targetHandle === 'string'
            ? rawEdgeRecord.targetHandle
            : 'top-in',
        type: 'straight',
        animated: rawEdgeRecord.animated === true,
        decoration: {
          ...DEFAULT_EDGE_STYLE,
          ...(isObject(rawEdgeRecord.style)
            ? (rawEdgeRecord.style as CSSProperties)
            : {}),
        },
        markerEnd: DEFAULT_EDGE_MARKER,
        markerStart: undefined,
      },
    } satisfies EdgeResponse;
  });

  const derivedEdges = Array.from(linkedTargets.entries()).flatMap(
    ([source, targets]) =>
      targets.map((target, index) => {
        if (!nodeIdSet.has(target)) {
          throw new Error(
            `Node \`${source}\` links to unknown node \`${target}\`.`,
          );
        }

        return {
          edgeId: `edge-${source}-${target}-${index}`,
          source,
          target,
          style: {
            sourceHandle: 'bottom-in',
            targetHandle: 'top-in',
            type: 'straight',
            animated: false,
            decoration: { ...DEFAULT_EDGE_STYLE },
            markerEnd: DEFAULT_EDGE_MARKER,
            markerStart: undefined,
          },
        } satisfies EdgeResponse;
      }),
  );

  const edgeKeySet = new Set<string>();
  const edges = [...explicitEdges, ...derivedEdges].filter((edge) => {
    const key = `${edge.source}->${edge.target}`;

    if (edgeKeySet.has(key)) {
      return false;
    }

    edgeKeySet.add(key);
    return true;
  });

  return {
    roadmapInfo: {
      name: (file.name ?? 'Imported Roadmap').trim() || 'Imported Roadmap',
      description: file.description?.trim() ?? '',
      category: fallbackCategory,
    },
    nodes,
    edges,
  };
};

export const buildRoadmapExportFile = (params: {
  roadmapInfo: Pick<RoadmapInfo, 'name' | 'description'>;
  nodes: NodeResponse[];
  edges: EdgeResponse[];
}): RoadmapImportFile => ({
  name: params.roadmapInfo.name,
  description: params.roadmapInfo.description ?? '',
  nodes: params.nodes.map((node) => ({
    id: node.nodeId,
    label: node.label,
    content: node.content,
    type: node.style?.type,
    position: {
      x: node.style?.position?.x,
      y: node.style?.position?.y,
    },
    measured: {
      width: node.style?.measured?.width,
      height: node.style?.measured?.height,
    },
    trackingStatus: node.trackingStatus,
    resources: node.resources,
    style: node.style?.decoration,
  })),
  edges: params.edges.map((edge) => ({
    id: edge.edgeId,
    source: edge.source,
    target: edge.target,
    sourceHandle: edge.style?.sourceHandle,
    targetHandle: edge.style?.targetHandle,
    animated: edge.style?.animated,
    style: edge.style?.decoration,
  })),
});

const sanitizeFileName = (value: string) => {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-+|-+$/g, '');

  return normalized || 'roadmap';
};

export const downloadRoadmapJsonFile = (
  file: RoadmapImportFile,
  fallbackName = 'roadmap',
) => {
  const blob = new Blob([JSON.stringify(file, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = `${sanitizeFileName(file.name || fallbackName)}.json`;
  link.style.display = 'none';

  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};
