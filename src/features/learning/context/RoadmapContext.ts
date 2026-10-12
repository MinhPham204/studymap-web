import { createContext, useContext } from "react";

export interface RoadmapContextType {
  roadmaps: { id: string; name: string }[];
  loadRoadmaps: (reset?: boolean) => void;
  hasMoreRoadmaps: boolean;
  isRoadmapsLoading: boolean;
}

const RoadmapContext = createContext<RoadmapContextType | undefined>(undefined);

export function useRoadmaps() {
  const context = useContext(RoadmapContext);
  if (context === undefined) {
    throw new Error("useRoadmaps must be used within a RoadmapProvider");
  }
  return context;
}
export default RoadmapContext;
