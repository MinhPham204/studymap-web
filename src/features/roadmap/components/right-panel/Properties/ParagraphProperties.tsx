import type { XYPosition } from "@xyflow/react";
import { useEffect, useState, type CSSProperties } from "react";
import type { NodeData } from "../../../../../types/Node";
import { useUpdateNode } from "../../../hooks/useUpdateNode";
import BackgroundNode from "./BackgroundNode";
import BorderNode from "./BorderNode";
import TextColor from "./components/TextColor";
import Dimension from "./Dimension";
import TextSize from "./TextSize";
import TextAlign from "./components/TextAlign";

interface PropertiesProps {
  id: string;
  data: NodeData;
  position: XYPosition;
  measured?: { width?: number; height?: number };
  style: CSSProperties | undefined;
}

function ParagraphProperties({
  id,
  data,
  position,
  measured,
  style,
}: PropertiesProps) {
  const updateNode = useUpdateNode();
  const [tempLabel, setTempLabel] = useState(data?.label ?? "");
  const [prevLabel, setPreLabel] = useState(data?.label ?? "");

  const handlePositionChange = (position: { x: number; y: number }) => {
    updateNode(id, (node) => ({
      ...node,
      position: {
        x: position.x ?? node.position.x,
        y: position.y ?? node.position.y,
      },
    }));
  };

  const handleSetBgColor = (color: string) => {
    console.log("background-node: ", color);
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
  const handleSetTextSize = (size: string | number) => {
    updateNode(id, (node) => ({
      ...node,
      style: {
        ...node.style,
        fontSize: size,
      },
    }));
  };
  const handleSetTextAlign = (
    align: "left" | "center" | "right" | "justify"
  ) => {
    updateNode(id, (node) => ({
      ...node,
      style: {
        ...node.style,
        textAlign: align,
      },
    }));
  };
  const handleSetTextColor = (color: string) => {
    updateNode(id, (node) => ({
      ...node,
      style: {
        ...node.style,
        color: color,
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
  useEffect(() => {}, [updateNode]);

  const safeTextAlign = ((): "left" | "center" | "right" | "justify" => {
    const a = style?.textAlign as string | undefined;
    if (a === "left" || a === "center" || a === "right" || a === "justify") {
      return a;
    }
    return "center";
  })();

  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="font-thin text-sm text-ink-600 text-[14px]">
          PARAGRAPH
        </div>
        <textarea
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
          className="w-full p-2 border border-ink-300 rounded-md mt-1"
        />
      </div>
      <Dimension
        measured={measured}
        position={position}
        onPositionChange={handlePositionChange}
        onMeasuredChange={handleMeasuredChange}
      />

      <BackgroundNode
        color={style?.backgroundColor || "#fbbf24"}
        onChange={handleSetBgColor}
      />
      <BorderNode
        color={style?.borderColor || "#000000"}
        onChange={handleSetBorderColor}
      />
      <TextColor
        color={style?.color || "#000000"}
        onChange={handleSetTextColor}
      />
      <TextSize
        textSize={style?.fontSize || 14}
        onTextSizeChange={handleSetTextSize}
      />
      <TextAlign textAlign={safeTextAlign} onChange={handleSetTextAlign} />
    </div>
  );
}

export default ParagraphProperties;
