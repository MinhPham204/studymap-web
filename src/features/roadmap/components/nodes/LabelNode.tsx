import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { useState } from "react";
import { useUpdateNode } from "../../hooks/useUpdateNode";

export const LabelNode = (
  props: NodeProps<Node> & { disableInlineLabelEdit?: boolean },
) => {
  const { id, data, selected, disableInlineLabelEdit = false } = props;

  const updateNode = useUpdateNode();

  const [isHover, setIsHover] = useState(false);
  const [editing, setEditing] = useState(false);
  const [tempLabel, setTempLabel] = useState(data?.label as string);

  const handleDoubleClick = () => {
    setTempLabel(data?.label as string);
    setEditing(true);
  };

  const commitEdit = () => {
    const v = tempLabel.trim();
    if (v) {
      updateNode(id, (node) => ({ ...node, data: { ...node.data, label: v } }));
    }
    setEditing(false);
  };

  return (
    <div
      style={{
        display: "inline-block",
        minWidth: 50,
        minHeight: 24,
        background: selected ? "rgba(239, 246, 255, 0.95)" : "transparent",
        border: `1.5px solid transparent`,
        borderRadius: 12,
        boxShadow: selected
          ? "0 0 0 2.5px #0284c7, 0 0 0 6px rgba(59, 130, 246, 0.22)"
          : "none",
        transition: "box-shadow 0.15s ease, border-color 0.15s ease, background-color 0.15s ease",
      }}
      className="roadmap-node-surface py-2 px-6 text-center"
      onDoubleClick={disableInlineLabelEdit ? undefined : handleDoubleClick}
      onMouseEnter={() => setIsHover(true)}
      onMouseLeave={() => setIsHover(false)}
    >
      {/* nhận kết nối */}
      <Handle
        id="top-in"
        type="target"
        position={Position.Top}
        isConnectable={true}
        className={isHover ? "opacity-100" : "opacity-0"}
      />
      <Handle
        id="top-out"
        type="source"
        position={Position.Top}
        isConnectable={true}
        className={isHover ? "opacity-100" : "opacity-0"}
      />
      <Handle
        id="left-in"
        type="target"
        position={Position.Left}
        isConnectable={true}
        className={isHover ? "opacity-100" : "opacity-0"}
      />
      <Handle
        id="left-out"
        type="source"
        position={Position.Left}
        isConnectable={true}
        className={isHover ? "opacity-100" : "opacity-0"}
      />
      {editing ? (
        <input
          autoFocus
          value={tempLabel}
          onChange={(e) => setTempLabel(e.target.value)}
          onBlur={commitEdit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commitEdit();
            if (e.key === "Escape") setEditing(false);
          }}
          className="nodrag focus:outline-none"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center font-bold">
          {data?.label as string}
        </div>
      )}
      <Handle
        id="right-in"
        type="target"
        position={Position.Right}
        isConnectable={true}
        className={isHover ? "opacity-100" : "opacity-0"}
      />
      <Handle
        id="right-out"
        type="source"
        position={Position.Right}
        isConnectable={true}
        className={isHover ? "opacity-100" : "opacity-0"}
      />
      <Handle
        id="bottom-out"
        type="target"
        position={Position.Bottom}
        isConnectable={true}
        className={isHover ? "opacity-100" : "opacity-0"}
      />
      {/* Cho phép kết nối */}
      <Handle
        type="source"
        id="bottom-in"
        position={Position.Bottom}
        isConnectable={true}
        className={isHover ? "opacity-100" : "opacity-0"}
      />
    </div>
  );
};

export default LabelNode;
