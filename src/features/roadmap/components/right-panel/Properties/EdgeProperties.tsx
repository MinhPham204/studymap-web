import type { MarkerType, Edge } from "@xyflow/react";
import { IoColorPaletteOutline } from "react-icons/io5";
import { TbArrowBigRight, TbLine, TbLineHeight, TbRoute } from "react-icons/tb";
import {
  EDGE_STYLE_PRESETS,
  type EdgeStylePreset,
} from "../../../constants/style-presets";
import { useUpdateEdge } from "../../../hooks/useUpdateEdge";
import EdgeArrow from "./EdgeArrow";
import EdgeColor from "./EdgeColor";
import EdgePath from "./EdgePath";
import EdgeStroke from "./EdgeStroke";
import EdgeWidth from "./EdgeWidth";

type EdgeProp = {
  id: string;
  edge?: Edge;
};

export default function EdgeProperties(prop: EdgeProp) {
  const edge = prop.edge;
  const currentColor = (edge?.style?.stroke as string) || "#0f172a";
  const currentWidth = (edge?.style?.strokeWidth as number) || 2;
  const currentStroke = (edge?.style?.strokeDasharray as string) || "none";
  const currentPath = edge?.type || "default";
  const currentArrow =
    typeof edge?.markerEnd === "object"
      ? (edge.markerEnd?.type as string) || "arrow"
      : edge?.markerEnd
        ? "arrow"
        : "none";
  const updateEdge = useUpdateEdge();

  const getPreviewPath = (type: EdgeStylePreset["type"]) => {
    switch (type) {
      case "straight":
        return "M3 21 L29 7";
      case "step":
        return "M3 21 L12 21 L12 12 L29 12 L29 7";
      case "smoothstep":
        return "M3 21 C8 21 10 12 16 12 L22 12 C26 12 29 9 29 7";
      default:
        return "M3 21 C9 10 20 10 29 7";
    }
  };

  const handleApplyEdgePreset = (preset: EdgeStylePreset) => {
    updateEdge(prop.id, (currentEdge) => ({
      ...currentEdge,
      type: preset.type,
      animated: preset.animated ?? currentEdge.animated,
      style: {
        ...currentEdge.style,
        ...preset.style,
      },
      markerEnd: preset.markerEnd ? { ...preset.markerEnd } : undefined,
    }));
  };

  const handleEdgeColor = (color: string) => {
    updateEdge(prop.id, (currentEdge) => ({
      ...currentEdge,
      style: {
        ...currentEdge.style,
        stroke: color,
      },
      markerEnd:
        typeof currentEdge.markerEnd === "string"
          ? currentEdge.markerEnd
          : currentEdge.markerEnd
            ? {
                ...currentEdge.markerEnd,
                color,
              }
            : undefined,
    }));
  };

  const handleEdgeStroke = (dashed: string) => {
    updateEdge(prop.id, (currentEdge) => ({
      ...currentEdge,
      style: {
        ...currentEdge.style,
        strokeDasharray: dashed === "none" ? undefined : dashed,
      },
    }));
  };

  const handleEdgeWidth = (width: number) => {
    updateEdge(prop.id, (currentEdge) => ({
      ...currentEdge,
      style: {
        ...currentEdge.style,
        strokeWidth: width,
      },
      markerEnd:
        typeof currentEdge.markerEnd === "string"
          ? currentEdge.markerEnd
          : currentEdge.markerEnd
            ? {
                ...currentEdge.markerEnd,
                width: width * 5,
                height: width * 5,
                color: (currentEdge.style?.stroke as string) || "#0f172a",
              }
            : undefined,
    }));
  };

  const handleEdgeType = (type: string) => {
    updateEdge(prop.id, (currentEdge) => ({
      ...currentEdge,
      type,
    }));
  };

  const handleEdgeArrow = (arrow: string) => {
    updateEdge(prop.id, (currentEdge) => {
      if (arrow === "none") {
        return {
          ...currentEdge,
          markerEnd: "",  // empty string sentinel = no arrow; persists through Yjs ?? fallback
        };
      }

      return {
        ...currentEdge,
        markerEnd:
          typeof currentEdge.markerEnd === "string" || !currentEdge.markerEnd
            ? {
                type: arrow as MarkerType,
                width: ((currentEdge.style?.strokeWidth as number) || 2) * 5,
                height: ((currentEdge.style?.strokeWidth as number) || 2) * 5,
                color: (currentEdge.style?.stroke as string) || "#0f172a",
              }
            : {
                ...currentEdge.markerEnd,
                type: arrow as MarkerType,
                color: (currentEdge.style?.stroke as string) || "#0f172a",
              },
      };
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl p-4 border border-ink-200 shadow-sm hover:shadow-md transition-shadow duration-200">
        <div className="flex items-center gap-2 mb-3">
          <div className="bg-primary-600 p-1.5 rounded-lg">
            <IoColorPaletteOutline className="text-white text-sm" />
          </div>
          <span className="font-medium text-ink-700 text-sm">Preset Styles</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {EDGE_STYLE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleApplyEdgePreset(preset)}
              className="rounded-xl border border-ink-200 bg-ink-50 p-2 text-left transition-all duration-200 hover:border-primary-300 hover:bg-white"
            >
              <svg viewBox="0 0 32 24" className="mb-1 h-8 w-full overflow-visible">
                <path
                  d={getPreviewPath(preset.type)}
                  fill="none"
                  stroke={(preset.style.stroke as string) || "#0f172a"}
                  strokeWidth={Number(preset.style.strokeWidth) || 2}
                  strokeDasharray={preset.style.strokeDasharray as number | undefined}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <p className="text-xs font-semibold text-ink-800">{preset.name}</p>
              <p className="text-[10px] text-ink-500">{preset.description}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Edge Color Section */}
      <div className="bg-white rounded-xl p-4 border border-ink-200 shadow-sm hover:shadow-md transition-shadow duration-200">
        <div className="flex items-center gap-2 mb-3">
          <div className="bg-pink-600 p-1.5 rounded-lg">
            <IoColorPaletteOutline className="text-white text-sm" />
          </div>
          <span className="font-medium text-ink-700 text-sm">Edge Color</span>
        </div>
        <EdgeColor changeColor={handleEdgeColor} initialColor={currentColor} />
      </div>

      {/* Edge Width Section */}
      <div className="bg-white rounded-xl p-4 border border-ink-200 shadow-sm hover:shadow-md transition-shadow duration-200">
        <div className="flex items-center gap-2 mb-3">
          <div className="bg-violet-600 p-1.5 rounded-lg">
            <TbLineHeight className="text-white text-sm" />
          </div>
          <span className="font-medium text-ink-700 text-sm">Edge Width</span>
        </div>
        <EdgeWidth changeWidth={handleEdgeWidth} initialWidth={currentWidth} />
      </div>

      {/* Edge Arrow Section */}
      <div className="bg-white rounded-xl p-4 border border-ink-200 shadow-sm hover:shadow-md transition-shadow duration-200">
        <div className="flex items-center gap-2 mb-3">
          <div className="bg-primary-600 p-1.5 rounded-lg">
            <TbArrowBigRight className="text-white text-sm" />
          </div>
          <span className="font-medium text-ink-700 text-sm">Arrow Style</span>
        </div>
        <EdgeArrow changeArrow={handleEdgeArrow} initialArrow={currentArrow} />
      </div>

      {/* Stroke Style Section */}
      <div className="bg-white rounded-xl p-4 border border-ink-200 shadow-sm hover:shadow-md transition-shadow duration-200">
        <div className="flex items-center gap-2 mb-3">
          <div className="bg-emerald-600 p-1.5 rounded-lg">
            <TbLine className="text-white text-sm" />
          </div>
          <span className="font-medium text-ink-700 text-sm">
            Stroke Style
          </span>
        </div>
        <EdgeStroke
          changeStroke={handleEdgeStroke}
          initialStroke={currentStroke || "none"}
        />
      </div>

      {/* Path Type Section */}
      <div className="bg-white rounded-xl p-4 border border-ink-200 shadow-sm hover:shadow-md transition-shadow duration-200">
        <div className="flex items-center gap-2 mb-3">
          <div className="bg-amber-600 p-1.5 rounded-lg">
            <TbRoute className="text-white text-sm" />
          </div>
          <span className="font-medium text-ink-700 text-sm">Path Type</span>
        </div>
        <EdgePath changeType={handleEdgeType} initialPath={currentPath} />
      </div>
    </div>
  );
}
