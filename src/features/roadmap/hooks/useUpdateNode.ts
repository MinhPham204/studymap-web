import { useReactFlow, type Node } from "@xyflow/react";
import { useAppSelector } from "../../../store/hooks";
import { convertToNodeRequest, sortNodesByZIndex } from "../utils/convert-data";
import { useContext, useMemo } from "react";
import { HocuspocusContext } from "../context/HocuspocusContext";

export function useUpdateNode() {
  const reactFlow = useReactFlow();
  const roadmapId = useAppSelector((state) => state.roadmap.editor.roadmapId);

  // Use context directly to avoid throwing errors - returns null if not within provider
  const context = useContext(HocuspocusContext);
  const nodesMap = context?.nodesMap ?? null;

  const updateNode = useMemo(() => {
    return (id: string, updater: (node: Node) => Node) => {
      // Early return if no nodesMap available (view mode or no provider)
      if (!nodesMap) {
        console.warn("useUpdateNode: nodesMap not available, skipping update");
        return;
      }

      // Get fresh nodes at call time to avoid stale closure
      let updatedNode: Node | null = null;

      reactFlow.setNodes((nodes) =>
        sortNodesByZIndex(
          nodes.map((n) => {
            if (n.id === id) {
              updatedNode = updater(n);
              return updatedNode;
            }
            return n;
          }),
        ),
      );

      if (updatedNode) {
        if (!roadmapId) return;
        const nodeReq = convertToNodeRequest(updatedNode);

        if (!nodesMap) return;
        nodesMap.set(nodeReq.nodeId, nodeReq);
      }
    };
  }, [nodesMap, reactFlow, roadmapId]);

  return updateNode;
}
