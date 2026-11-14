import { useEffect, useState } from "react";
import { RoadmapService } from "../../../service/roadmap.service";
import type { RoadmapCategory } from "../../../types/dto/roadmap.dto";

let cached: Promise<RoadmapCategory[]> | null = null;

/** Categories for the topic filter. Loaded once per page load; a failure only hides the options. */
export function useRoadmapCategories(): RoadmapCategory[] {
  const [categories, setCategories] = useState<RoadmapCategory[]>([]);

  useEffect(() => {
    let active = true;
    cached ??= RoadmapService.getRoadmapCategories()
      .then((response) => response.result ?? [])
      .catch(() => {
        cached = null;
        return [];
      });
    void cached.then((items) => {
      if (active) setCategories(items);
    });
    return () => {
      active = false;
    };
  }, []);

  return categories;
}
