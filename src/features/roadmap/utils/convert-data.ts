import type { Edge, EdgeChange, Node, NodeChange } from '@xyflow/react';
import type { CSSProperties } from 'react';
import { CustomeNodeTypes } from '../../../constants/roadmap-config';
import type {
  EdgeResponse,
  NodeRequest,
  NodeResponse,
} from '../../../types/dto/roadmap.dto';
import type { Resource } from '../../../types/Node';
import {
  EDGE_STYLE_PRESETS,
  NODE_STYLE_PRESETS,
} from '../constants/style-presets';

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

const getDefaultNodeStyle = (nodeType: string | undefined): CSSProperties => ({
  ...(nodeType === CustomeNodeTypes.RECTANGLE_TOPIC
    ? DEFAULT_TOPIC_STYLE
    : DEFAULT_CARD_STYLE),
  boxSizing: 'border-box',
});

export function convertToTopic(response: NodeResponse): Node {
  const nodeType = response.style?.type ?? CustomeNodeTypes.RECTANGLE_TOPIC;
  const defaultSize = DEFAULT_NODE_SIZES[nodeType] ?? {
    width: 184,
    height: 44,
  };

  const defaultZIndex = nodeType === CustomeNodeTypes.LABELED_GROUP ? -1 : 0;

  return {
    id: response.nodeId,
    position: {
      x: response.style?.position?.x ?? 0,
      y: response.style?.position?.y ?? 0,
    },
    type: nodeType,
    zIndex: response.style?.zIndex ?? defaultZIndex,
    draggable: response.style?.locked === true ? false : undefined,
    data: {
      label: response.label,
      content: response.content,
      resources: response.resources,
      type: response.nodeType,
      trackingStatus: response.trackingStatus,
      ...(nodeType === CustomeNodeTypes.RECTANGLE_TOPIC
        ? {
            stylePresetId: 'roadmap',
            heightMode: 'fixed',
          }
        : {}),
    },
    style: {
      ...getDefaultNodeStyle(nodeType),
      ...(response.style?.decoration ?? {}),
    },
    measured: {
      width: response.style?.measured?.width ?? defaultSize.width,
      height: response.style?.measured?.height ?? defaultSize.height,
    },
  } as Node;
}

export function sortNodesByZIndex<T extends Node>(nodes: T[]): T[] {
  return [...nodes].sort((a, b) => {
    const aZ = a.zIndex ?? 0;
    const bZ = b.zIndex ?? 0;

    if (aZ === bZ) return 0;
    return aZ - bZ;
  });
}

export function convertToTopics(response: NodeResponse[]): Node[] {
  return sortNodesByZIndex(
    response.map((n: NodeResponse) => convertToTopic(n)),
  );
}

export function convertToEdge(response: EdgeResponse): Edge {
  return {
    id: response.edgeId,
    source: response.source,
    sourceHandle: response.style.sourceHandle,
    target: response.target,
    targetHandle: response.style.targetHandle,
    type: response.style.type ?? 'straight',
    animated: response.style.animated ?? false,
    style: {
      ...DEFAULT_EDGE_STYLE,
      ...(response.style?.decoration ?? {}),
    },
    markerEnd:
      response.style?.markerEnd === ''
        ? ''
        : (response.style?.markerEnd ?? DEFAULT_EDGE_MARKER),
    markerStart: response.style?.markerStart,
  };
}

export function convertToEdges(response: EdgeResponse[]): Edge[] {
  return response.map((n: EdgeResponse) => convertToEdge(n));
}

export function convertToNodeRequest(request: Node): NodeRequest {
  const nodeType = request.type ?? CustomeNodeTypes.RECTANGLE_TOPIC;

  return {
    nodeId: request.id,
    content: request.data?.content as string | undefined,
    label: request.data?.label as string | undefined,
    trackingStatus: request.data?.trackingStatus as string | undefined,
    nodeType: request.data?.type as string,
    resources: request.data?.resources as Resource[] | undefined,
    style: {
      position: request.position,
      measured: {
        width: request.measured?.width,
        height: request.measured?.height,
      },
      type: nodeType,
      decoration: {
        ...getDefaultNodeStyle(nodeType),
        ...(request.style ?? {}),
      },
      zIndex: request.zIndex,
      locked: request.draggable === false ? true : undefined,
    },
  };
}

export function convertToEdgeRequest(request: Edge): EdgeResponse {
  return {
    edgeId: request.id,
    source: request.source,
    target: request.target,
    style: {
      sourceHandle: request.sourceHandle,
      targetHandle: request.targetHandle,
      type: request.type ?? 'straight',
      animated: request.animated ?? false,
      decoration: {
        ...DEFAULT_EDGE_STYLE,
        ...(request.style ?? {}),
      },
      markerEnd: request.markerEnd ?? DEFAULT_EDGE_MARKER,
      markerStart: request.markerStart,
    },
  };
}

const validTypes = [
  'remove',
  'update',
  'select',
  'position',
  'dimensions',
  'replace',
] as const;

export function convertEdgeChangesToEdges(
  changes: EdgeChange[],
  currentEdges: Edge[],
): Edge[] {
  return changes
    .map((change) => {
      if ('item' in change && change.type === 'add') {
        console.log('add edge');
        return change.item;
      }

      if (validTypes.includes(change.type)) {
        console.log('change edge');
        const found = currentEdges.find((e) => e.id === change.id);
        if (found) return found;
      }

      return null;
    })
    .filter((e): e is Edge => e !== null);
}

export function convertNodeChangesToNodes(
  changes: NodeChange[],
  currentNodes: Node[],
): Node[] {
  return changes
    .map((change) => {
      if ('item' in change && change.type === 'add') {
        console.log('add node');
        return change.item;
      }

      if (validTypes.includes(change.type)) {
        console.log('change node');
        const found = currentNodes.find((n) => n.id === change.id);
        if (found) return found;
      }

      return null;
    })
    .filter((n): n is Node => n !== null);
}

export function dataURLtoFile(dataUrl: string, filename: string): File {
  const arr = dataUrl.split(',');
  const mime = arr[0].match(/:(.*?);/)![1];
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);

  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }

  return new File([u8arr], filename, { type: mime });
}
