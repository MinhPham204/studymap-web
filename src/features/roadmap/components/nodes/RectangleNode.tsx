import {
  Handle,
  NodeResizer,
  Position,
  useNodes,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import { useRef, useState } from "react";
import { FaCheck } from "react-icons/fa6";
import { LuClock3, LuLoaderCircle } from "react-icons/lu";
import { RiSkipForwardLine } from "react-icons/ri";
import {
  NodeTrackingEnum,
  type NodeTracking,
} from "../../../../types/dto/roadmap.dto";
import { useUpdateNode } from "../../hooks/useUpdateNode";

const STATUS_BADGES: Record<
  NodeTracking,
  { icon: React.ReactNode; className: string; title: string }
> = {
  [NodeTrackingEnum.PENDING]: {
    icon: <LuClock3 className="w-2.5 h-2.5 text-white" />,
    className: "bg-ink-400",
    title: "Pending",
  },
  [NodeTrackingEnum.DONE]: {
    icon: <FaCheck className="w-2.5 h-2.5 text-white" />,
    className: "bg-green-500",
    title: "Done",
  },
  [NodeTrackingEnum.IN_PROGRESS]: {
    icon: <LuLoaderCircle className="w-2.5 h-2.5 text-white" />,
    className: "bg-amber-500",
    title: "In Progress",
  },
  [NodeTrackingEnum.SKIP]: {
    icon: <RiSkipForwardLine className="w-2.5 h-2.5 text-white" />,
    className: "bg-ink-800",
    title: "Skipped",
  },
};

export const RectangleNode = (
  props: NodeProps<Node> & { disableInlineLabelEdit?: boolean },
) => {
  const { id, data, selected, disableInlineLabelEdit = false } = props;

  const nodes = useNodes();
  const node = nodes.find((n) => n.id === id);
  const updateNode = useUpdateNode();

  const [isHover, setIsHover] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const measured = node?.measured;
  const style = node?.style;
  const trackingStatus = data?.trackingStatus as NodeTracking | undefined;
  const statusBadge = trackingStatus ? STATUS_BADGES[trackingStatus] : undefined;

  const resolvedFontSize =
    typeof style?.fontSize === "number"
      ? style.fontSize
      : Number.parseInt(String(style?.fontSize ?? "14"), 10) || 14;
  const resolvedBorderRadius =
    typeof style?.borderRadius === "number"
      ? `${style.borderRadius}px`
      : style?.borderRadius || "10px";
  const heightMode =
    (data?.heightMode as "fixed" | "auto" | undefined) === "auto"
      ? "auto"
      : "fixed";
  const baseHeight = measured?.height || 44;
  const handleClassName =
    isHover || selected
      ? "roadmap-node-handle opacity-100"
      : "roadmap-node-handle opacity-0";
  const selectedBoxShadow = selected
    ? "0 0 0 2.5px #0284c7, 0 0 0 6px rgba(59, 130, 246, 0.22)"
    : isHover
      ? "0 8px 18px rgba(15, 23, 42, 0.08)"
      : "none";

  const handleDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditValue((data?.label as string) || "");
    setIsEditing(true);
    // Auto-resize textarea after render
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
        textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
        textareaRef.current.select();
      }
    }, 0);
  };

  const commitEdit = () => {
    const trimmed = editValue.trim();
    if (trimmed !== ((data?.label as string) || "")) {
      updateNode(id, (n) => ({
        ...n,
        data: { ...n.data, label: trimmed },
      }));
    }
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      commitEdit();
    }
    if (e.key === "Escape") {
      setIsEditing(false);
    }
    e.stopPropagation();
  };

  return (
    <div
      style={{
        display: "inline-block",
        color: style?.color || "#0f172a",
        width: measured?.width || 184,
        minHeight: baseHeight,
        height: heightMode === "auto" ? "auto" : baseHeight,
        boxSizing: "border-box",
        borderRadius: resolvedBorderRadius,
        boxShadow: selectedBoxShadow,
        transform: isHover || selected ? "translateY(-1px)" : "translateY(0)",
        transition: "transform 0.15s ease, box-shadow 0.15s ease",
        overflow: "visible",
      }}
      className="roadmap-node-surface relative w-full text-center"
      onMouseEnter={() => setIsHover(true)}
      onMouseLeave={() => setIsHover(false)}
    >
      <Handle
        id="top-in"
        type="target"
        position={Position.Top}
        isConnectable={true}
        className={handleClassName}
      />
      <Handle
        id="top-out"
        type="source"
        position={Position.Top}
        isConnectable={true}
        className={handleClassName}
      />
      <Handle
        id="left-in"
        type="target"
        position={Position.Left}
        isConnectable={true}
        className={handleClassName}
      />
      <Handle
        id="left-out"
        type="source"
        position={Position.Left}
        isConnectable={true}
        className={handleClassName}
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

      {/* Label area */}
      <div
        className={`flex w-full justify-center ${
          heightMode === "auto" ? "items-start py-1" : "h-full items-center"
        }`}
      >
        {isEditing ? (
          <textarea
            ref={textareaRef}
            value={editValue}
            onChange={(e) => {
              setEditValue(e.target.value);
              e.target.style.height = "auto";
              e.target.style.height = `${e.target.scrollHeight}px`;
            }}
            onBlur={commitEdit}
            onKeyDown={handleKeyDown}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            rows={1}
            style={{
              fontSize: resolvedFontSize,
              fontWeight: style?.fontWeight || 700,
              letterSpacing: style?.letterSpacing || "-0.01em",
              lineHeight: style?.lineHeight || 1.2,
              color: style?.color || "#0f172a",
              background: "transparent",
              resize: "none",
              overflow: "hidden",
              width: "90%",
              textAlign: "center",
              outline: "none",
              border: "none",
              padding: "0",
            }}
            className="rounded"
          />
        ) : (
          <div
            onDoubleClick={disableInlineLabelEdit ? undefined : handleDoubleClick}
            title={disableInlineLabelEdit ? undefined : "Double-click to edit label"}
            style={{
              fontSize: resolvedFontSize,
              fontWeight: style?.fontWeight || 700,
              letterSpacing: style?.letterSpacing || "-0.01em",
              lineHeight: style?.lineHeight || 1.2,
              wordBreak: "break-word",
              display: heightMode === "fixed" ? "-webkit-box" : "block",
              WebkitLineClamp: heightMode === "fixed" ? 2 : "unset",
              WebkitBoxOrient: heightMode === "fixed" ? "vertical" : "initial",
              overflow: heightMode === "fixed" ? "hidden" : "visible",
            }}
            className="w-full whitespace-pre-wrap"
          >
            {data?.label as string}
          </div>
        )}
      </div>

      {/* Status badge */}
      {statusBadge && (
        <div
          title={statusBadge.title}
          className={`absolute top-0 right-0 z-10 h-5 w-5 translate-x-1/2 -translate-y-1/2 rounded-full ${
            trackingStatus === NodeTrackingEnum.IN_PROGRESS
              ? "animate-spin border-[2.5px] border-amber-500 border-t-transparent bg-white shadow-sm"
              : `flex items-center justify-center border-2 border-white shadow-md ${statusBadge.className}`
          }`}
        >
          {trackingStatus !== NodeTrackingEnum.IN_PROGRESS && statusBadge.icon}
        </div>
      )}

      <Handle
        id="right-in"
        type="target"
        position={Position.Right}
        isConnectable={true}
        className={handleClassName}
      />
      <Handle
        id="right-out"
        type="source"
        position={Position.Right}
        isConnectable={true}
        className={handleClassName}
      />
      <Handle
        id="bottom-out"
        type="target"
        position={Position.Bottom}
        isConnectable={true}
        className={handleClassName}
      />
      <Handle
        type="source"
        id="bottom-in"
        position={Position.Bottom}
        isConnectable={true}
        className={handleClassName}
      />
    </div>
  );
};

export default RectangleNode;
