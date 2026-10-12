import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  getSmoothStepPath,
  getStraightPath,
  Position,
  useReactFlow,
} from "@xyflow/react";
import { useState } from "react";

const DEFAULT_EDGE_WIDTH = 2.4;

const normalizeStrokeWidth = (strokeWidth: React.CSSProperties["strokeWidth"]) => {
  const numericWidth =
    typeof strokeWidth === "number"
      ? strokeWidth
      : Number(strokeWidth ?? DEFAULT_EDGE_WIDTH);

  return Number.isFinite(numericWidth) && numericWidth > 0
    ? numericWidth
    : DEFAULT_EDGE_WIDTH;
};

const normalizeStrokeDasharray = (
  strokeDasharray: React.CSSProperties["strokeDasharray"],
  strokeWidth: number,
) => {
  const rawValue =
    typeof strokeDasharray === "number"
      ? String(strokeDasharray)
      : strokeDasharray?.toString().trim();

  if (!rawValue) return undefined;

  if (rawValue === "2,8" || rawValue === "2,12") {
    const dot = Math.max(2, Math.round(strokeWidth * 0.9));
    const gap = Math.max(12, Math.round(strokeWidth * 4.5));
    return `${dot},${gap}`;
  }

  return rawValue;
};

type EdgeProps = {
  id: string;
  sourceX: number;
  sourceY: number;
  targetX: number;
  targetY: number;
  sourcePosition?: Position;
  targetPosition?: Position;
  style?: React.CSSProperties;
  markerEnd?: string;
  /** ReactFlow edge type — drives path shape */
  type?: string;
  data?: {
    label?: string;
    /** Legacy: prefer edge.type over data.edgeType */
    edgeType?: string;
  };
  selected?: boolean;
};

export function StraightEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style,
  markerEnd,
  type,
  data,
  selected,
}: EdgeProps) {
  const [isHovered, setIsHovered] = useState(false);
  const { deleteElements } = useReactFlow();

  // Resolve path shape: edge.type takes priority, data.edgeType is the legacy fallback
  const pathShape = type ?? data?.edgeType ?? "straight";
  let edgePath: string;
  let labelX: number;
  let labelY: number;

  if (pathShape === "default" || pathShape === "bezier") {
    [edgePath, labelX, labelY] = getBezierPath({
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition,
    });
  } else if (pathShape === "step") {
    [edgePath, labelX, labelY] = getSmoothStepPath({
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition,
      borderRadius: 0,
    });
  } else if (pathShape === "smoothstep") {
    [edgePath, labelX, labelY] = getSmoothStepPath({
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition,
      borderRadius: 8,
    });
  } else {
    [edgePath, labelX, labelY] = getStraightPath({
      sourceX,
      sourceY,
      targetX,
      targetY,
    });
  }

  const handleDeleteEdge = (e: React.MouseEvent) => {
    e.stopPropagation();
    deleteElements({ edges: [{ id }] });
  };

  const baseStrokeWidth = normalizeStrokeWidth(style?.strokeWidth);
  const resolvedStrokeDasharray = normalizeStrokeDasharray(
    style?.strokeDasharray,
    baseStrokeWidth,
  );

  return (
    <>
      {/* Invisible wider path for easier hover/click */}
      <path
        d={edgePath}
        fill="none"
        strokeWidth={20}
        stroke="transparent"
        className="cursor-pointer"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      />

      {/* Blue glow behind the edge when selected */}
      {selected && (
        <path
          d={edgePath}
          fill="none"
          stroke="#0ea5e9"
          strokeWidth={8}
          strokeOpacity={0.25}
          strokeLinecap="round"
          style={{ pointerEvents: "none" }}
        />
      )}
      
      {/* Actual visible edge */}
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd || undefined}
        style={{
          ...style,
          strokeWidth:
            isHovered || selected ? baseStrokeWidth + 0.6 : baseStrokeWidth,
          strokeDasharray: resolvedStrokeDasharray,
          stroke: selected ? "#0284c7" : isHovered ? "#0ea5e9" : style?.stroke || "#0f172a",
          strokeLinecap: "round",
          strokeLinejoin: "round",
          transition: "stroke 0.2s, stroke-width 0.2s",
        }}
      />

      {/* Edge label and delete button */}
      <EdgeLabelRenderer>
        <div
          style={{
            position: "absolute",
            transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
            pointerEvents: "all",
          }}
          className="nodrag nopan"
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          {/* Delete button - appears on hover */}
          {isHovered && (
            <button
              onClick={handleDeleteEdge}
              className="flex items-center justify-center w-6 h-6 bg-red-500 hover:bg-red-600 text-white rounded-full shadow-lg transition-all duration-200 transform hover:scale-110"
              title="Delete edge"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-3.5 w-3.5"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
          )}
          {/* Label if provided */}
          {data?.label && !isHovered && !selected && (
            <div className="px-2 py-1 bg-white border border-ink-200 rounded text-xs text-ink-600 shadow-sm">
              {data.label}
            </div>
          )}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}

// Animated edge for visual feedback
export function AnimatedEdge(props: EdgeProps) {
  const [edgePath] = getStraightPath({
    sourceX: props.sourceX,
    sourceY: props.sourceY,
    targetX: props.targetX,
    targetY: props.targetY,
  });

  return (
    <>
      <BaseEdge
        id={props.id}
        path={edgePath}
        style={{
          ...props.style,
          strokeDasharray: 5,
          animation: "dashdraw 0.5s linear infinite",
        }}
      />
      <style>
        {`
          @keyframes dashdraw {
            from {
              stroke-dashoffset: 10;
            }
            to {
              stroke-dashoffset: 0;
            }
          }
        `}
      </style>
    </>
  );
}
