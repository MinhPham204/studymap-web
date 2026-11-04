import { useEffect, useState, type CSSProperties } from "react";
import type { XYPosition } from "@xyflow/react";
import type { NodeData } from "../../../../../types/Node";
import { useUpdateNode } from "../../../hooks/useUpdateNode";
import BackgroundNode from "./BackgroundNode";
import BorderNode from "./BorderNode";
import Dimension from "./Dimension";
import TextAlign from "./components/TextAlign";
import TextColor from "./components/TextColor";
import TextSize from "./TextSize";

interface PropertiesProps {
  id: string;
  data: NodeData;
  position: XYPosition;
  measured?: { width?: number; height?: number };
  style: CSSProperties | undefined;
  onManageResources?: () => void;
}

function ResourceProperties({ id, data, position, measured, style, onManageResources }: PropertiesProps) {
  const updateNode = useUpdateNode();
  const [label, setLabel] = useState(data.label ?? "");

  useEffect(() => setLabel(data.label ?? ""), [data.label]);

  const updateStyle = (patch: CSSProperties) => updateNode(id, (node) => ({
    ...node,
    style: { ...node.style, ...patch },
  }));

  const textAlign = ["left", "center", "right", "justify"].includes(String(style?.textAlign))
    ? (style?.textAlign as "left" | "center" | "right" | "justify")
    : "center";

  return (
    <div className="flex flex-col gap-4">
      <label className="text-sm text-ink-600">
        LABEL
        <input
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          onBlur={() => {
            const next = label.trim();
            if (!next) {
              setLabel(data.label ?? "");
              return;
            }
            updateNode(id, (node) => ({ ...node, data: { ...node.data, label: next } }));
          }}
          className="mt-1 w-full rounded-md border border-ink-300 p-2"
        />
      </label>

      <Dimension
        measured={measured}
        position={position}
        onPositionChange={(next) => updateNode(id, (node) => ({ ...node, position: { x: next.x ?? node.position.x, y: next.y ?? node.position.y } }))}
        onMeasuredChange={(next) => updateNode(id, (node) => ({ ...node, measured: { ...node.measured, width: next.w ?? node.measured?.width, height: next.h ?? node.measured?.height } }))}
      />

      <div className="rounded-xl border border-ink-200 bg-ink-50 p-3">
        <p className="mb-2 text-xs leading-5 text-ink-600">{(data.resources || []).length} resources on this node</p>
        <button type="button" onClick={onManageResources} className="w-full rounded-xl bg-ink-900 px-4 py-3 font-medium text-white shadow-sm transition-all hover:bg-ink-800 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
          Manage Resources
        </button>
      </div>

      <BackgroundNode color={style?.backgroundColor || "#fbbf24"} onChange={(value) => updateStyle({ backgroundColor: value })} />
      <BorderNode color={style?.borderColor || "#000000"} onChange={(value) => updateStyle({ borderColor: value })} />
      <TextColor color={style?.color || "#000000"} onChange={(value) => updateStyle({ color: value })} />
      <TextSize textSize={style?.fontSize || 14} onTextSizeChange={(value) => updateStyle({ fontSize: value })} />
      <TextAlign textAlign={textAlign} onChange={(value) => updateStyle({ textAlign: value })} />
    </div>
  );
}

export default ResourceProperties;
