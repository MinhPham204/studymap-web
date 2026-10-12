import type { XYPosition } from "@xyflow/react";
import { useEffect, useState, type CSSProperties } from "react";
import { HiOutlineArrowsRightLeft } from "react-icons/hi2";
import type { NodeData } from "../../../../../types/Node";
import { useUpdateNode } from "../../../hooks/useUpdateNode";
import TextSize from "./TextSize";
import TextColor from "./components/TextColor";

interface PropertiesProps {
  id: string;
  data: NodeData;
  position: XYPosition;
  measured?: { width?: number; height?: number };
  style: CSSProperties | undefined;
}
const round = (value?: number, decimals = 1) => {
  if (value === undefined || isNaN(value)) return 0;
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
};

function LabelProperties({ id, data, position, style }: PropertiesProps) {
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

  const handleSetTextSize = (size: string | number) => {
    updateNode(id, (node) => ({
      ...node,
      style: {
        ...node.style,
        fontSize: size,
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
  useEffect(() => {}, [updateNode]);
  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="font-thin text-sm text-ink-600 text-[14px]">LABEL</div>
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
          className="w-full p-2 border border-ink-300 rounded-md mt-1"
        />
      </div>
      <div className="grid grid-flow-row grid-cols-2 gap-4">
        <div className="flex flex-row items-center gap-2">
          <div className="font-thin text-sm text-ink-600 text-[14px]">X</div>
          <input
            className="min-w-15"
            type="number"
            value={round(position?.x, 1)}
            onChange={(e) => {
              const pos = { x: Number(e.target.value), y: position.y };
              handlePositionChange(pos);
            }}
          />
        </div>
        <div className="flex flex-row items-center gap-2">
          <div className="font-thin text-sm text-ink-600 text-[14px]">Y</div>
          <input
            className="min-w-15"
            type="number"
            value={round(position?.y, 1)}
            onChange={(e) => {
              const pos = { x: position.x, y: Number(e.target.value) };
              handlePositionChange(pos);
            }}
          />
        </div>
      </div>
      <div
        className="flex flex-row items-center gap-2 justify-center 
                    bg-ink-200 py-1 rounded-sm font-bold"
      >
        <HiOutlineArrowsRightLeft />
        <div>Auto size</div>
      </div>
      <TextColor
        color={style?.color || "#000000"}
        onChange={handleSetTextColor}
      />
      <TextSize
        textSize={style?.fontSize || 14}
        onTextSizeChange={handleSetTextSize}
      />
    </div>
  );
}

export default LabelProperties;
