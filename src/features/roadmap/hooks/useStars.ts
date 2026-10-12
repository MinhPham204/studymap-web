import { useState, useCallback } from 'react';
import type { StarState } from '../../../types/dto/star.dto';
import { RoadmapService } from '../../../service/roadmap.service';

export function useStars(roadmapId: string, initialState?: StarState) {
  const [starState, setStarState] = useState<StarState>(() => {
    if (initialState) return initialState;
    return { roadmapId, isStarred: false, starCount: 0 };
  });

  const toggleStar = useCallback(async () => {
    // Optimistic update
    setStarState((prev) => ({
      ...prev,
      isStarred: !prev.isStarred,
      starCount: prev.isStarred ? prev.starCount - 1 : prev.starCount + 1,
    }));

    try {
      const response = await RoadmapService.toggleReaction(roadmapId);
      const reaction = response.result;
      if (reaction) {
        // isDeleted: false means starred, isDeleted: true means unstarred
        setStarState((prev) => ({
          ...prev,
          isStarred: !reaction.isDeleted,
        }));
      }
    } catch {
      // Revert on error
      setStarState((prev) => ({
        ...prev,
        isStarred: !prev.isStarred,
        starCount: prev.isStarred ? prev.starCount - 1 : prev.starCount + 1,
      }));
    }
  }, [roadmapId]);

  const setStarCount = useCallback((count: number) => {
    setStarState((prev) => ({
      ...prev,
      starCount: count,
    }));
  }, []);

  return {
    isStarred: starState.isStarred,
    starCount: starState.starCount,
    toggleStar,
    setStarCount,
  };
}

export default useStars;
