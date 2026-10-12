import { useReactFlow, type Edge } from "@xyflow/react";
import { useContext, useMemo } from "react";
import { useAppSelector } from "../../../store/hooks";
import { HocuspocusContext } from "../context/HocuspocusContext";
import { convertToEdgeRequest } from "../utils/convert-data";

export function useUpdateEdge() {
  const reactFlow = useReactFlow();
  const roadmapId = useAppSelector((state) => state.roadmap.editor.roadmapId);
  const context = useContext(HocuspocusContext);
  const edgesMap = context?.edgesMap ?? null;

  const updateEdge = useMemo(
    () => (id: string, updater: (edges: Edge) => Edge) => {
      let updateEdge = null;
      reactFlow.setEdges((edges) =>
        edges.map((n) => {
          if (n.id === id) {
            updateEdge = updater(n);
            return updateEdge;
          }
          return n;
        }),
      );

      if (updateEdge) {
        if (!roadmapId) return;
        const edgeReq = convertToEdgeRequest(updateEdge);

        if (!edgesMap) return;
        edgesMap.set(edgeReq.edgeId, edgeReq);
      }
    },
    [reactFlow, roadmapId, edgesMap],
  );

  return updateEdge;
}
