import { useEffect, useRef, useState } from "react";
import { useReactFlow, useStore } from "@xyflow/react";

const SNAP_THRESHOLD = 6; // px in flow coordinates

export type GuideLine = {
  orientation: "horizontal" | "vertical";
  position: number; // flow-space coordinate
};

type AlignmentGuidesProps = {
  draggingNodeId: string | null;
};

export function AlignmentGuides({ draggingNodeId }: AlignmentGuidesProps) {
  const [guides, setGuides] = useState<GuideLine[]>([]);
  const { getViewport } = useReactFlow();
  const nodes = useStore((s) => s.nodes);
  const prevDraggingRef = useRef<string | null>(null);

  useEffect(() => {
    if (!draggingNodeId) {
      setGuides([]);
      prevDraggingRef.current = null;
      return;
    }

    const dragging = nodes.find((n) => n.id === draggingNodeId);
    if (!dragging) return;

    const dw = dragging.measured?.width ?? 184;
    const dh = dragging.measured?.height ?? 44;
    const dLeft = dragging.position.x;
    const dRight = dragging.position.x + dw;
    const dCX = dragging.position.x + dw / 2;
    const dTop = dragging.position.y;
    const dBottom = dragging.position.y + dh;
    const dCY = dragging.position.y + dh / 2;

    const newGuides: GuideLine[] = [];

    for (const node of nodes) {
      if (node.id === draggingNodeId) continue;

      const nw = node.measured?.width ?? 184;
      const nh = node.measured?.height ?? 44;
      const nLeft = node.position.x;
      const nRight = node.position.x + nw;
      const nCX = node.position.x + nw / 2;
      const nTop = node.position.y;
      const nBottom = node.position.y + nh;
      const nCY = node.position.y + nh / 2;

      // Vertical guides (x-axis alignment)
      const verticals: number[] = [];
      if (Math.abs(dLeft - nLeft) < SNAP_THRESHOLD) verticals.push(nLeft);
      if (Math.abs(dLeft - nRight) < SNAP_THRESHOLD) verticals.push(nRight);
      if (Math.abs(dLeft - nCX) < SNAP_THRESHOLD) verticals.push(nCX);
      if (Math.abs(dRight - nLeft) < SNAP_THRESHOLD) verticals.push(nLeft);
      if (Math.abs(dRight - nRight) < SNAP_THRESHOLD) verticals.push(nRight);
      if (Math.abs(dRight - nCX) < SNAP_THRESHOLD) verticals.push(nCX);
      if (Math.abs(dCX - nLeft) < SNAP_THRESHOLD) verticals.push(nLeft);
      if (Math.abs(dCX - nRight) < SNAP_THRESHOLD) verticals.push(nRight);
      if (Math.abs(dCX - nCX) < SNAP_THRESHOLD) verticals.push(nCX);

      for (const pos of verticals) {
        if (!newGuides.some((g) => g.orientation === "vertical" && Math.abs(g.position - pos) < 0.5)) {
          newGuides.push({ orientation: "vertical", position: pos });
        }
      }

      // Horizontal guides (y-axis alignment)
      const horizontals: number[] = [];
      if (Math.abs(dTop - nTop) < SNAP_THRESHOLD) horizontals.push(nTop);
      if (Math.abs(dTop - nBottom) < SNAP_THRESHOLD) horizontals.push(nBottom);
      if (Math.abs(dTop - nCY) < SNAP_THRESHOLD) horizontals.push(nCY);
      if (Math.abs(dBottom - nTop) < SNAP_THRESHOLD) horizontals.push(nTop);
      if (Math.abs(dBottom - nBottom) < SNAP_THRESHOLD) horizontals.push(nBottom);
      if (Math.abs(dBottom - nCY) < SNAP_THRESHOLD) horizontals.push(nCY);
      if (Math.abs(dCY - nTop) < SNAP_THRESHOLD) horizontals.push(nTop);
      if (Math.abs(dCY - nBottom) < SNAP_THRESHOLD) horizontals.push(nBottom);
      if (Math.abs(dCY - nCY) < SNAP_THRESHOLD) horizontals.push(nCY);

      for (const pos of horizontals) {
        if (!newGuides.some((g) => g.orientation === "horizontal" && Math.abs(g.position - pos) < 0.5)) {
          newGuides.push({ orientation: "horizontal", position: pos });
        }
      }
    }

    setGuides(newGuides);
  }, [draggingNodeId, nodes]);

  if (guides.length === 0) return null;

  const { x: vpX, y: vpY, zoom } = getViewport();

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ zIndex: 1000 }}
    >
      {guides.map((guide, i) => {
        if (guide.orientation === "vertical") {
          // flow-space x → screen x
          const screenX = guide.position * zoom + vpX;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: screenX,
                top: 0,
                bottom: 0,
                width: 1,
                background: "#f43f5e",
                opacity: 0.85,
                transform: "translateX(-0.5px)",
              }}
            />
          );
        } else {
          const screenY = guide.position * zoom + vpY;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                top: screenY,
                left: 0,
                right: 0,
                height: 1,
                background: "#f43f5e",
                opacity: 0.85,
                transform: "translateY(-0.5px)",
              }}
            />
          );
        }
      })}
    </div>
  );
}
