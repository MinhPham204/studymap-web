import {
  Handle,
  NodeResizer,
  Position,
  useStore,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import { useState } from "react";
import type { Resource } from "../../../../types/Node";
import { getResourceHref, isResourcePreviewable } from "./resource-link";

export const ResourceNode = (props: NodeProps<Node>) => {
  const { id, data, selected } = props;

  const node = useStore((state) => state.nodes.find((n) => n.id === id));

  const [isHover, setIsHover] = useState(false);

  const measured = node?.measured;
  const style = node?.style;

  return (
    <div
      style={{
        color: style?.color || "#0f172a",
        display: "inline-block",
        width: measured?.width || 184,
        height: measured?.height || 100,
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
      }}
      className="roadmap-node-surface relative text-center"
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
          backgroundColor: '#0284c7',
          border: '2px solid white'
        }}
      />

      <div className="w-full h-full font-bold text-center">
        <div className="mb-2">{data?.label as string}</div>
        <div
          style={{ borderColor: style?.borderColor || "#000000ff" }}
          className="border-t  my-2"
        ></div>
        <div className="space-y-1">
          {[...(((data?.resources as Resource[]) || []))].sort((left, right) => (left.order ?? 0) - (right.order ?? 0)).map((r, i) => (
            <div key={i}>
              {getResourceHref(r) ? <a
                href={getResourceHref(r) ?? undefined}
                target="_blank"
                rel="noopener noreferrer"
                className="underline cursor-pointer text-primary-600 hover:text-primary-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                onClick={(e) => e.stopPropagation()}
                aria-label={`${r.fileId && !isResourcePreviewable(r) ? "Download" : "Open"} ${r.title}`}
              >{r.fileId && !isResourcePreviewable(r) ? `${r.title} (download)` : r.title}</a>
                : <span className="text-ink-500" aria-label={`${r.title} unavailable`}>{r.title} (unavailable)</span>}
            </div>
          ))}
        </div>
      </div>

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

export default ResourceNode;
