import { createContext, useContext } from "react";

interface RoadmapSnapshotContextType {
  registerViewport: (el: HTMLElement | null) => void;
  capture: () => Promise<void>;
}

export const RoadmapSnapshotContext =
  createContext<RoadmapSnapshotContextType | null>(null);

export function useRoadmapSnapshot() {
  const ctx = useContext(RoadmapSnapshotContext);
  if (!ctx) {
    throw new Error(
      "useRoadmapSnapshot must be used within RoadmapSnapshotProvider"
    );
  }
  return ctx;
}
