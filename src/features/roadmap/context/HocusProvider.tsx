import React, { useEffect, useState } from "react";
import type { HocuspocusProvider } from "@hocuspocus/provider";
import * as Y from "yjs";
import type {
  EdgeResponse,
  NodeResponse,
  RoadmapInfo,
} from "../../../types/dto/roadmap.dto";
import { getProvider, removeProvider } from "../hooks/providerRegistry";
import { HocuspocusContext } from "./HocuspocusContext";

export interface HocuspocusContextValue {
  provider: HocuspocusProvider | null;
  nodesMap: Y.Map<NodeResponse> | null;
  edgesMap: Y.Map<EdgeResponse> | null;
  roadmapInfoMap: Y.Map<RoadmapInfo> | null;
  undoManager: Y.UndoManager | null;
}

interface HocuspocusProviderProps {
  children: React.ReactNode;
  roadmapId: string;
}

export const HocusProvider: React.FC<HocuspocusProviderProps> = ({
  children,
  roadmapId,
}) => {
  const [provider, setProvider] = useState<HocuspocusProvider | null>(null);
  const [nodesMap, setNodesMap] = useState<Y.Map<NodeResponse> | null>(null);
  const [edgesMap, setEdgesMap] = useState<Y.Map<EdgeResponse> | null>(null);
  const [roadmapInfoMap, setRoadmapInfoMap] =
    useState<Y.Map<RoadmapInfo> | null>(null);
  const [undoManager, setUndoManager] = useState<Y.UndoManager | null>(null);
  const hocuspocusUrl =
    import.meta.env.VITE_MEMAP_HOCUSPOCUS_WS_URL ?? "ws://127.0.0.1:1234";

  useEffect(() => {
    if (!roadmapId) {
      return;
    }

    const nextProvider = getProvider(hocuspocusUrl, roadmapId);
    const ydoc = nextProvider.document;
    const nextNodesMap = ydoc.getMap<NodeResponse>("nodes");
    const nextEdgesMap = ydoc.getMap<EdgeResponse>("edges");
    const nextRoadmapInfoMap = ydoc.getMap<RoadmapInfo>("roadmapInfo");
    const nextUndoManager = new Y.UndoManager([nextNodesMap, nextEdgesMap]);

    setProvider(nextProvider);
    setNodesMap(nextNodesMap);
    setEdgesMap(nextEdgesMap);
    setRoadmapInfoMap(nextRoadmapInfoMap);
    setUndoManager(nextUndoManager);

    return () => {
      nextUndoManager.destroy();
      removeProvider(hocuspocusUrl, roadmapId);
      nextProvider.disconnect();
    };
  }, [roadmapId, hocuspocusUrl]);

  const value: HocuspocusContextValue = {
    provider,
    nodesMap,
    edgesMap,
    roadmapInfoMap,
    undoManager,
  };

  return (
    <HocuspocusContext.Provider value={value}>
      {children}
    </HocuspocusContext.Provider>
  );
};
