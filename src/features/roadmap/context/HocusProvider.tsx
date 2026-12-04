import React, { useCallback, useEffect, useRef, useState } from "react";
import type { HocuspocusProvider } from "@hocuspocus/provider";
import * as Y from "yjs";
import type {
  EdgeResponse,
  NodeResponse,
  RoadmapInfo,
} from "../../../types/dto/roadmap.dto";
import { getProvider, removeProvider } from "../hooks/providerRegistry";
import { HocuspocusContext } from "./HocuspocusContext";
import { useKeycloak } from "../../../lib/keycloak-provider";

export interface HocuspocusContextValue {
  provider: HocuspocusProvider | null;
  nodesMap: Y.Map<NodeResponse> | null;
  edgesMap: Y.Map<EdgeResponse> | null;
  roadmapInfoMap: Y.Map<RoadmapInfo> | null;
  undoManager: Y.UndoManager | null;
  persistenceStatus: "saved" | "saving" | "error" | "unconfirmed";
  hasPendingLocalChanges: boolean;
  connectionStatus: "connecting" | "connected" | "disconnected";
  savedCheckpoint: { checkpointId: string; checkpointSequence: number } | null;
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
  const [persistenceStatus, setPersistenceStatus] = useState<"saved" | "saving" | "error" | "unconfirmed">("unconfirmed");
  const [hasPendingLocalChanges, setHasPendingLocalChanges] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<"connecting" | "connected" | "disconnected">("connecting");
  const [savedCheckpoint, setSavedCheckpoint] = useState<{ checkpointId: string; checkpointSequence: number } | null>(null);
  const localEditsSinceAck = useRef(false);
  const { keycloak } = useKeycloak();
  const hocuspocusUrl =
    import.meta.env.VITE_MEMAP_HOCUSPOCUS_WS_URL ?? "ws://127.0.0.1:1234";

  const getToken = useCallback(async () => {
    if (!keycloak.token) throw new Error("Sign in before opening the roadmap editor.");
    await keycloak.updateToken(30);
    if (!keycloak.token) throw new Error("A valid session token is required.");
    return keycloak.token;
  }, [keycloak]);

  useEffect(() => {
    if (!roadmapId) {
      return;
    }

    localEditsSinceAck.current = false;
    setPersistenceStatus("unconfirmed");
    setHasPendingLocalChanges(false);
    setConnectionStatus("connecting");
    setSavedCheckpoint(null);

    const nextProvider = getProvider(hocuspocusUrl, roadmapId, getToken);
    const ydoc = nextProvider.document;
    const nextNodesMap = ydoc.getMap<NodeResponse>("nodes");
    const nextEdgesMap = ydoc.getMap<EdgeResponse>("edges");
    const nextRoadmapInfoMap = ydoc.getMap<RoadmapInfo>("roadmapInfo");
    const nextUndoManager = new Y.UndoManager([nextNodesMap, nextEdgesMap]);
    const onDocumentUpdate = (_update: Uint8Array, origin: unknown) => {
      if (origin !== nextProvider) {
        localEditsSinceAck.current = true;
        setHasPendingLocalChanges(true);
        setPersistenceStatus("saving");
      }
    };
    const onStatus = ({ status }: { status: "connecting" | "connected" | "disconnected" }) => {
      setConnectionStatus(status);
    };
    const toBase64 = (bytes: Uint8Array) =>
      btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
    const onStateless = ({ payload }: { payload: string }) => {
      try {
        const message = JSON.parse(payload);
        if (message.type === "checkpoint_saved") {
          const isCurrentStateSaved = toBase64(Y.encodeStateVector(ydoc)) === message.stateVector;
          setSavedCheckpoint({
            checkpointId: message.checkpointId,
            checkpointSequence: Number(message.checkpointSequence),
          });
          localEditsSinceAck.current = !isCurrentStateSaved;
          setHasPendingLocalChanges(!isCurrentStateSaved);
          setPersistenceStatus(isCurrentStateSaved ? "saved" : "saving");
        } else if (message.type === "checkpoint_failed") {
          setPersistenceStatus("error");
        }
      } catch (error) {
        console.error("Invalid Hocuspocus persistence status:", error);
      }
    };
    ydoc.on("update", onDocumentUpdate);
    nextProvider.on("stateless", onStateless);
    nextProvider.on("status", onStatus);

    setProvider(nextProvider);
    setNodesMap(nextNodesMap);
    setEdgesMap(nextEdgesMap);
    setRoadmapInfoMap(nextRoadmapInfoMap);
    setUndoManager(nextUndoManager);

    return () => {
      nextUndoManager.destroy();
      ydoc.off("update", onDocumentUpdate);
      nextProvider.off("stateless", onStateless);
      nextProvider.off("status", onStatus);
      removeProvider(hocuspocusUrl, roadmapId);
      nextProvider.disconnect();
    };
  }, [roadmapId, hocuspocusUrl, getToken]);

  const value: HocuspocusContextValue = {
    provider,
    nodesMap,
    edgesMap,
    roadmapInfoMap,
    undoManager,
    persistenceStatus,
    hasPendingLocalChanges,
    connectionStatus,
    savedCheckpoint,
  };

  return (
    <HocuspocusContext.Provider value={value}>
      {children}
    </HocuspocusContext.Provider>
  );
};
