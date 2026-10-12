import type { XYPosition } from "@xyflow/react";
import { useEffect, useState, type CSSProperties } from "react";
import type { NodeData } from "../../../../../types/Node";
import {
  NODE_STYLE_PRESETS,
  type NodeStylePreset,
} from "../../../constants/style-presets";
import { useUpdateNode } from "../../../hooks/useUpdateNode";
import BackgroundNode from "./BackgroundNode";
import BorderNode from "./BorderNode";
import Dimension from "./Dimension";
import NodeColor from "./NodeColor";
import TextSize from "./TextSize";
import TextColor from "./components/TextColor";

interface PropertiesProps {
  id: string;
  data: NodeData;
  position: XYPosition;
  measured?: { width?: number; height?: number };
  style: CSSProperties | undefined;
}

function NodeProperties({
  id,
  data,
  position,
  measured,
  style,
}: PropertiesProps) {
  const updateNode = useUpdateNode();
  const [tempLabel, setTempLabel] = useState(data?.label ?? "");
  const [prevLabel, setPreLabel] = useState(data?.label ?? "");
  const activePresetId = (data?.stylePresetId as string | undefined) ?? "roadmap";
  const heightMode = (data?.heightMode as "fixed" | "auto" | undefined) ?? "fixed";

  const handleSetColor = (bg: string, border: string) => {
    updateNode(id, (node) => ({
      ...node,
      style: {
        ...node.style,
        backgroundColor: bg,
        borderColor: border,
      },
    }));
  };

  const handleApplyStylePreset = (preset: NodeStylePreset) => {
    updateNode(id, (node) => ({
      ...node,
      data: {
        ...node.data,
        stylePresetId: preset.id,
      },
      style: {
        ...node.style,
        ...preset.style,
        fontSize: node.style?.fontSize ?? preset.style.fontSize,
      },
    }));
  };

  const handleSetHeightMode = (mode: "fixed" | "auto") => {
    updateNode(id, (node) => ({
      ...node,
      data: {
        ...node.data,
        heightMode: mode,
      },
    }));
  };

  const handleSetBgColor = (color: string) => {
    updateNode(id, (node) => ({
      ...node,
      style: {
        ...node.style,
        backgroundColor: color,
      },
    }));
  };

  const handleSetBorderColor = (color: string) => {
    updateNode(id, (node) => ({
      ...node,
      style: {
        ...node.style,
        borderColor: color,
      },
    }));
  };

  const handleSetTextColor = (color: string) => {
    updateNode(id, (node) => ({
      ...node,
      style: {
        ...node.style,
        color,
      },
    }));
  };

  const handlePositionChange = (position: { x: number; y: number }) => {
    updateNode(id, (node) => ({
      ...node,
      position: {
        x: position.x ?? node.position.x,
        y: position.y ?? node.position.y,
      },
    }));
  };

  const handleMeasuredChange = (measured: { w: number; h: number }) => {
    updateNode(id, (node) => ({
      ...node,
      measured: {
        width: measured.w ?? node.measured?.width,
        height: measured.h ?? node.measured?.height,
      },
    }));
  };

  const handleSetTextSize = (size: string | number) => {
    updateNode(id, (node) => ({
      ...node,
      style: {
        ...node.style,
        fontSize: size,
      },
    }));
  };

  useEffect(() => {
    setTempLabel(data?.label ?? "");
  }, [id, data?.label]);

  return (
    <div className="flex flex-col gap-4">
      {/* Label Input */}
      <div className="bg-ink-50 rounded-xl p-3">
        <label className="flex items-center gap-2 mb-2">
          <span className="font-medium text-sm text-ink-700">Label</span>
        </label>
        <input
          value={tempLabel}
          onChange={(e) => {
            setTempLabel(e.target.value);
          }}
          onBlur={() => {
            const v = tempLabel.trim();
            if (!v) {
              setTempLabel(prevLabel);
              return;
            }
            updateNode(id, (node) => ({
              ...node,
              data: { ...node.data, label: v },
            }));
          }}
          onFocus={() => {
            setPreLabel(tempLabel);
          }}
          className="w-full px-3 py-2 border border-ink-300 rounded-lg text-sm focus:border-primary-500 focus:ring-1 focus:ring-primary-500 outline-none transition-all"
          placeholder="Enter node label..."
        />
      </div>

      {/* Dimension */}
      <Dimension
        measured={measured}
        position={position}
        onPositionChange={handlePositionChange}
        onMeasuredChange={handleMeasuredChange}
      />

      {/* Style Presets */}
      <div className="bg-ink-50 rounded-xl p-3">
        <label className="font-medium text-sm text-ink-700 mb-2 block">
          Node Style Switch
        </label>
        <div className="grid grid-cols-2 gap-2">
          {NODE_STYLE_PRESETS.map((preset) => {
            const isActive = activePresetId === preset.id;

            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleApplyStylePreset(preset)}
                className={`rounded-xl border p-2.5 text-left transition-all duration-200 ${
                  isActive
                    ? "border-primary-500 bg-primary-50 shadow-sm"
                    : "border-ink-200 bg-white hover:border-primary-300 hover:shadow-sm"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-ink-800">
                      {preset.name}
                    </p>
                    <p className="text-[11px] text-ink-500">
                      {preset.description}
                    </p>
                  </div>
                  <div
                    className="min-w-[76px] max-w-[76px] truncate text-center text-[11px]"
                    style={preset.style}
                  >
                    {preset.previewLabel}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Height Mode */}
      <div className="bg-ink-50 rounded-xl p-3">
        <label className="font-medium text-sm text-ink-700 mb-2 block">
          Node Height
        </label>
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-ink-200 bg-white p-1">
          <button
            type="button"
            onClick={() => handleSetHeightMode("fixed")}
            className={`rounded-lg px-3 py-2 text-sm font-medium transition-all ${
              heightMode === "fixed"
                ? "bg-ink-900 text-white"
                : "text-ink-600 hover:bg-ink-100"
            }`}
          >
            Fixed
          </button>
          <button
            type="button"
            onClick={() => handleSetHeightMode("auto")}
            className={`rounded-lg px-3 py-2 text-sm font-medium transition-all ${
              heightMode === "auto"
                ? "bg-ink-900 text-white"
                : "text-ink-600 hover:bg-ink-100"
            }`}
          >
            Auto
          </button>
        </div>
        <p className="mt-2 text-[11px] text-ink-500">
          Use `Fixed` to keep the node from expanding vertically while editing.
        </p>
      </div>

      {/* Quick Node Colors */}
      <div className="bg-ink-50 rounded-xl p-3">
        <label className="font-medium text-sm text-ink-700 mb-2 block">
          Quick Colors
        </label>
        <NodeColor
          bgColor={style?.backgroundColor || "#fbbf24"}
          borderColor={style?.borderColor || "#000000"}
          onChange={handleSetColor}
        />
      </div>

      {/* Fill Color */}
      <BackgroundNode
        color={style?.backgroundColor || "#fbbf24"}
        onChange={handleSetBgColor}
      />

      {/* Border Color */}
      <BorderNode
        color={style?.borderColor || "#000000"}
        onChange={handleSetBorderColor}
      />

      {/* Text Color */}
      <TextColor
        color={style?.color || "#000000"}
        onChange={handleSetTextColor}
      />

      {/* Text Size */}
      <TextSize
        textSize={style?.fontSize || 14}
        onTextSizeChange={handleSetTextSize}
      />
    </div>
  );
}

export default NodeProperties;
