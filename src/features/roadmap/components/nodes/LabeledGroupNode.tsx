import {
  Handle,
  NodeResizer,
  Position,
  useNodes,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import { useState } from "react";

export const LabeledGroupNode = (props: NodeProps<Node>) => {
  const { id, data, selected } = props;

  const nodes = useNodes();
  const node = nodes.find((n) => n.id === id);

  const [isHover, setIsHover] = useState(false);

  const measured = node?.measured;

  return (
    <div
      className="roadmap-node-surface relative text-center overflow-visible"
      style={{
        width: measured?.width || 184,
        height: measured?.height || 44,
        boxSizing: "border-box",
        borderRadius: 12,
        boxShadow: selected
          ? "0 0 0 2.5px #0284c7, 0 0 0 6px rgba(59, 130, 246, 0.22)"
          : "none",
        transition: "box-shadow 0.15s ease",
      }}
      onMouseEnter={() => setIsHover(true)}
      onMouseLeave={() => setIsHover(false)}
    >
      {/* label bay ra ngoài */}
      <div className="absolute left-0 translate-x-1 -top-7 -translate-x-1/2 whitespace-nowrap font-bold z-10">
        {data?.label as string}
      </div>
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

export default LabeledGroupNode;
