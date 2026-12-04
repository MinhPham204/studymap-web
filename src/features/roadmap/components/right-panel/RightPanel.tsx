import { useStore, type Edge } from "@xyflow/react";
import RightNodePanel from "./RightNodePanel";
import RightEdgePanel from "./RightEdgePanel";
import { useAppSelector } from "../../../../store/hooks";

function RightPanel({ edgesOnly = false }: { edgesOnly?: boolean }) {
  const componentId = useAppSelector(
    (state) => state.roadmap.editor.selectedComponent.id,
  );
  const componentType = useAppSelector(
    (state) => state.roadmap.editor.selectedComponent.type,
  );
  const selectedNode = useStore((state) =>
    state.nodes.find((n) => n.id === componentId),
  );

  const selectedEdge = useStore<Edge | undefined>((state) =>
    state.edges.find((n) => n.id === componentId),
  );

  return (
    <div className="h-full overflow-y-auto bg-white">
      {!edgesOnly && componentType === "NODE" && selectedNode ? (
        <RightNodePanel
          id={selectedNode.id}
          data={selectedNode.data}
          position={selectedNode.position}
          measured={selectedNode.measured}
          style={selectedNode.style}
          type={selectedNode.type ?? "default"}
        />
      ) : componentType === "EDGE" && selectedEdge ? (
        <RightEdgePanel
          key={selectedEdge.id}
          id={selectedEdge.id}
          edge={selectedEdge}
        />
      ) : null}
    </div>
  );
}

export default RightPanel;
