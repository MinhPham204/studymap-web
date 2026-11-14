import React, { useMemo } from "react";
import {
  getPreviewViewBox,
  shouldShowPreviewLabels,
  type PreviewGraph,
  type PreviewNode,
} from "../../utils/roadmap-preview";
import { DEFAULT_CATEGORY_COLOR, type CategoryColor } from "../../utils/roadmap-category-color";

type RoadmapPreviewProps = {
  graph: PreviewGraph;
  name: string;
  /** Colour set of the roadmap's category. */
  color?: CategoryColor;
  /** Shown instead of the drawing when the roadmap has no node positions. */
  fallbackLabel?: string;
  className?: string;
};

function edgePath(from: PreviewNode, to: PreviewNode) {
  const x1 = from.x + from.width / 2;
  const y1 = from.y + from.height / 2;
  const x2 = to.x + to.width / 2;
  const y2 = to.y + to.height / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;

  if (Math.abs(dy) >= Math.abs(dx)) {
    const mid = y1 + dy / 2;
    return `M ${x1} ${y1} C ${x1} ${mid}, ${x2} ${mid}, ${x2} ${y2}`;
  }
  const mid = x1 + dx / 2;
  return `M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`;
}

const truncate = (label: string, width: number) => {
  const max = Math.max(4, Math.floor(width / 8) - 1);
  return label.length > max ? `${label.slice(0, max - 1)}…` : label;
};

/** Width in pixels the preview is assumed to be drawn at; detail sizes are derived from it so they stay visible. */
const PREVIEW_ASSUMED_WIDTH = 400;
const MIN_NODE_WIDTH_PX = 28;
const MIN_NODE_HEIGHT_PX = 10;
const MAX_NODE_GROWTH = 1.6;

/** Share of the node width a placeholder text line takes; varies a little per label so nodes do not look cloned. */
const barRatio = (label: string) => 0.4 + (label.length % 4) * 0.08;

function RoadmapPreview({
  graph,
  name,
  color = DEFAULT_CATEGORY_COLOR,
  fallbackLabel,
  className = "",
}: RoadmapPreviewProps) {
  const { nodes, edges, sourceNodeCount } = graph;
  const box = useMemo(() => getPreviewViewBox(nodes), [nodes]);
  const showLabels = shouldShowPreviewLabels(nodes.length, box.width);
  // One screen pixel in drawing units: small details are sized from this so they survive heavy shrinking.
  const unit = box.width / PREVIEW_ASSUMED_WIDTH;
  const byId = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes]);

  if (nodes.length === 0) {
    return (
      <div
        role="img"
        aria-label={`${name} — no diagram available`}
        style={{ backgroundColor: color.tint }}
        className={`flex h-full w-full items-center justify-center ${className}`}
      >
        <span className="px-4 text-center text-sm font-semibold" style={{ color: color.text }}>
          {fallbackLabel || "No diagram yet"}
        </span>
      </div>
    );
  }

  return (
    <svg
      role="img"
      aria-label={`${name} — ${sourceNodeCount} ${sourceNodeCount === 1 ? "node" : "nodes"}`}
      viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
      preserveAspectRatio="xMidYMid meet"
      style={{ backgroundColor: color.tint }}
      className={`h-full w-full ${className}`}
    >
      <g fill="none" stroke={color.line}>
        {edges.map((edge, index) => {
          const from = byId.get(edge.source);
          const to = byId.get(edge.target);
          if (!from || !to) return null;
          return (
            <path
              key={`${edge.source}-${edge.target}-${index}`}
              d={edgePath(from, to)}
              strokeWidth={1.8}
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
      </g>
      <g>
        {nodes.map((node) => {
          const isTitle = node.kind === "title";
          const isDone = node.status === "DONE";
          const solid = isTitle || isDone;
          const fill = isTitle ? color.strong : isDone ? color.node : node.status === "SKIP" ? color.tint : "#ffffff";
          const stroke = isTitle ? color.strong : node.status === "SKIP" ? color.bar : color.node;
          // Grow tiny nodes a little (never more than MAX_NODE_GROWTH) so they stay readable when the map is shrunk.
          const w = Math.min(Math.max(node.width, MIN_NODE_WIDTH_PX * unit), node.width * MAX_NODE_GROWTH);
          const h = Math.min(Math.max(node.height, MIN_NODE_HEIGHT_PX * unit), node.height * MAX_NODE_GROWTH);
          const x = node.x - (w - node.width) / 2;
          const y = node.y - (h - node.height) / 2;
          const dotRadius = Math.min(2.8 * unit, h * 0.5);
          const barHeight = Math.min(2.2 * unit, h * 0.3);
          return (
            <g key={node.id} data-kind={node.kind}>
              <rect
                x={x}
                y={y}
                width={w}
                height={h}
                rx={isTitle ? h / 2 : Math.min(8, h / 4)}
                fill={fill}
                stroke={stroke}
                strokeWidth={1.5}
                vectorEffect="non-scaling-stroke"
              />
              {showLabels && node.label ? (
                <text
                  x={x + w / 2}
                  y={y + h / 2}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={Math.min(14, h * 0.38)}
                  fontWeight={isTitle ? 700 : 600}
                  fill={solid ? "#ffffff" : color.text}
                >
                  {truncate(node.label, w)}
                </text>
              ) : !showLabels && !isTitle ? (
                <line
                  x1={x + w * 0.14}
                  x2={x + w * (0.14 + barRatio(node.label))}
                  y1={y + h / 2}
                  y2={y + h / 2}
                  stroke={isDone ? "#ffffff" : color.line}
                  strokeWidth={barHeight}
                  strokeLinecap="round"
                />
              ) : null}
              {!isTitle && node.resourceCount > 0 ? (
                <circle
                  data-resource-dot
                  cx={x + w}
                  cy={y}
                  r={dotRadius}
                  fill={color.dot}
                  stroke="#ffffff"
                  strokeWidth={1.2}
                  vectorEffect="non-scaling-stroke"
                />
              ) : null}
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export default React.memo(RoadmapPreview);
