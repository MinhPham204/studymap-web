import { useCallback, useState, useEffect, useRef, type ReactNode } from "react";
import { RoadmapService } from "../../../service/roadmap.service";
import type { RoadmapResponse } from "../../../types/dto/roadmap.dto";
import RoadmapContext from "./RoadmapContext";
export function RoadmapProvider({ children }: { children: ReactNode }) {
  const [roadmaps, setRoadmaps] = useState<{ id: string; name: string }[]>([]);
  const [hasMoreRoadmaps, setHasMoreRoadmaps] = useState(true);
  const [isRoadmapsLoading, setIsRoadmapsLoading] = useState(false);
  const pageRef = useRef(1);
  const loadingRef = useRef(false);

  const loadRoadmaps = useCallback(
    async (reset = false) => {
      if (reset) {
        setRoadmaps([]);
        pageRef.current = 1;
        setHasMoreRoadmaps(true);
      }

      if (loadingRef.current) return;

      try {
        loadingRef.current = true;
        setIsRoadmapsLoading(true);
        const page = reset ? 1 : pageRef.current;
        const response = await RoadmapService.getMyRoadmap({
          size: 5,
          page: page,
          search: "",
        });
        const newRoadmaps = response.result?.data || [];
        const mappedRoadmaps = newRoadmaps.map((r: RoadmapResponse) => ({
          id: r.id,
          name: r.name,
        }));

        setRoadmaps((prev) =>
          reset ? mappedRoadmaps : [...prev, ...mappedRoadmaps],
        );
        pageRef.current = page + 1;
        setHasMoreRoadmaps(newRoadmaps.length === 5);
      } catch (err) {
        console.log("Failed to fetch roadmaps: ", err);
      } finally {
        loadingRef.current = false;
        setIsRoadmapsLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    loadRoadmaps(true);
  }, [loadRoadmaps]);

  return (
    <RoadmapContext.Provider
      value={{
        roadmaps,
        loadRoadmaps,
        hasMoreRoadmaps,
        isRoadmapsLoading,
      }}
    >
      {children}
    </RoadmapContext.Provider>
  );
}
