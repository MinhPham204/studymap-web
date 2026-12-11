import { useEffect, useRef, useState, type RefObject } from "react";
import { useReactFlow, useStore, type Node } from "@xyflow/react";
import { FaRegEdit } from "react-icons/fa";

type NodeFloatingToolbarProps = {
  node: Node;
  hostRef: RefObject<HTMLDivElement | null>;
  visible: boolean;
  onEdit: () => void;
};

type ToolbarPosition = { left: number; top: number };

export default function NodeFloatingToolbar({
  node,
  hostRef,
  visible,
  onEdit,
}: NodeFloatingToolbarProps) {
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<ToolbarPosition | null>(null);
  const transform = useStore((state) => state.transform);
  const reactFlow = useReactFlow();
  const flowToScreenPositionRef = useRef(reactFlow.flowToScreenPosition);
  flowToScreenPositionRef.current = reactFlow.flowToScreenPosition;

  useEffect(() => {
    const host = hostRef.current;
    const toolbar = toolbarRef.current;
    if (!visible || !host || !toolbar) {
      setPosition(null);
      return;
    }

    const hostRect = host.getBoundingClientRect();
    const width = toolbar.offsetWidth || 104;
    const height = toolbar.offsetHeight || 44;
    const nodeWidth = node.measured?.width ?? (typeof node.width === "number" ? node.width : 184);
    const nodeHeight = node.measured?.height ?? (typeof node.height === "number" ? node.height : 44);
    const topCenter = flowToScreenPositionRef.current({
      x: node.position.x + nodeWidth / 2,
      y: node.position.y,
    });
    const bottomCenter = flowToScreenPositionRef.current({
      x: node.position.x + nodeWidth / 2,
      y: node.position.y + nodeHeight,
    });

    if (
      topCenter.x < hostRect.left || topCenter.x > hostRect.right ||
      bottomCenter.y < hostRect.top || topCenter.y > hostRect.bottom
    ) {
      setPosition(null);
      return;
    }

    const margin = 8;
    const left = Math.min(
      Math.max(topCenter.x - width / 2, hostRect.left + margin),
      hostRect.right - width - margin,
    );
    const above = topCenter.y - height - 10 >= hostRect.top + margin;
    const candidateTop = above ? topCenter.y - height - 10 : bottomCenter.y + 10;
    const top = Math.min(
      Math.max(candidateTop, hostRect.top + margin),
      hostRect.bottom - height - margin,
    );
    setPosition({ left, top });
  }, [hostRef, node, transform, visible]);

  if (!visible) return null;

  return (
    <div
      ref={toolbarRef}
      role="toolbar"
      aria-label="Selected node actions"
      className={`fixed z-[120] flex items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 shadow-lg transition-[opacity,transform] duration-150 motion-reduce:transition-none ${position ? "opacity-100 scale-100" : "pointer-events-none opacity-0 scale-95"}`}
      style={position ? { left: position.left, top: position.top } : { left: -10000, top: -10000 }}
      onMouseDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        onClick={onEdit}
        aria-label="Edit selected node"
        title="Edit"
        className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary-700 px-3 text-sm font-semibold text-white transition-colors hover:bg-primary-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2"
      >
        <FaRegEdit aria-hidden="true" className="h-4 w-4" />
        <span>Edit</span>
      </button>
    </div>
  );
}
