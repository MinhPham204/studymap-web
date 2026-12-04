import {
  Handle,
  NodeResizer,
  Position,
  useNodes,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import { useState } from "react";

export const ParagraphNode = (
  props: NodeProps<Node> & { disableInlineLabelEdit?: boolean },
) => {
  const { id, data, selected } = props;
  const { disableInlineLabelEdit = false } = props;

  const nodes = useNodes();
  const node = nodes.find((n) => n.id === id); 

   // const updateNode = useUpdateNode();

  const [isHover, setIsHover] = useState(false);
  const [editing, setEditing] = useState(false);

  const measured = node?.measured;
  const style = node?.style;

  const handleDoubleClick = () => {
    setEditing(true);
  };

  // const handleTextChange = (text: string) => {
  //   // setEditing(false);
  //   updateNode(id, (node) => ({
  //     ...node,
  //     data: { ...node.data, label: text },
  //   }));
  // };

  return (
    <div
      style={{
        color: style?.color || "#0f172a",
        display: "inline-block",
        width: measured?.width || 184,
        height: measured?.height || 44,
        boxSizing: "border-box",
        textAlign: style?.textAlign || "center",
        backgroundColor: style?.backgroundColor || "#ffffff",
        border: `1.5px solid ${selected ? "transparent" : style?.borderColor || "#cbd5e1"}`,
        borderRadius: style?.borderRadius || 12,
        boxShadow: selected
          ? "0 0 0 2.5px #0284c7, 0 0 0 6px rgba(59, 130, 246, 0.22)"
          : isHover
            ? "0 8px 18px rgba(15, 23, 42, 0.08)"
            : "none",
        transform: isHover || selected ? "translateY(-1px)" : "translateY(0)",
        transition: "transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease",
        overflow: "visible",
      }}
      className="roadmap-node-surface relative text-center"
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
      <NodeResizer
        color="#0ea5e9"
        isVisible={selected}
        minWidth={100}
        minHeight={30}
        lineStyle={{ borderWidth: 0 }}
        handleStyle={{
          width: 8,
          height: 8,
          borderRadius: 2,
          backgroundColor: "#0284c7",
          border: "2px solid white",
        }}
      />
      {editing ? (
        <input
          autoFocus
          value={data?.label as string}
          // onChange={(e) => handleTextChange(e.target.value)}
          className="nodrag focus:outline-none"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center whitespace-pre-wrap font-bold">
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

export default ParagraphNode;
