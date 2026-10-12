import { FaStar } from "react-icons/fa";
import type { StarState } from "../../types/dto/star.dto";
import useStars from "../../features/roadmap/hooks/useStars";

interface StarButtonProps {
  roadmapId: string;
  size?: "sm" | "md" | "lg";
  showCount?: boolean;
  initialState?: StarState;
  totalStar?: number;
  isStarred?: boolean;
}

export default function StarButton({
  roadmapId,
  size = "md",
  showCount = false,
  initialState,
  totalStar,
  isStarred: initialIsStarred = false,
}: StarButtonProps) {
  const effectiveInitialState: StarState | undefined = initialState ?? (
    totalStar !== undefined
      ? { roadmapId, isStarred: initialIsStarred, starCount: totalStar }
      : undefined
  );

  const { isStarred, starCount, toggleStar } = useStars(
    roadmapId,
    effectiveInitialState,
  );

  const sizeClasses = {
    sm: "w-4 h-4",
    md: "w-5 h-5",
    lg: "w-6 h-6",
  };

  const textSizes = {
    sm: "text-xs",
    md: "text-sm",
    lg: "text-base",
  };

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleStar();
  };

  return (
    <button
      onClick={handleClick}
      className={`flex items-center gap-1 transition-colors duration-200 ${
        isStarred
          ? "text-yellow-500 hover:text-yellow-600"
          : "text-ink-400 hover:text-yellow-500"
      }`}
      aria-label={isStarred ? "Unstar this roadmap" : "Star this roadmap"}
      title={isStarred ? "Unstar" : "Star"}
    >
      <FaStar
        className={`${sizeClasses[size]} ${isStarred ? "fill-current" : ""}`}
      />
      {showCount && (
        <span className={`${textSizes[size]} font-medium`}>{starCount}</span>
      )}
    </button>
  );
}

export function StarButtonWithTotal({
  roadmapId,
  size = "md",
  showCount = true,
  totalStar,
}: {
  roadmapId: string;
  size?: "sm" | "md" | "lg";
  showCount?: boolean;
  totalStar: number;
}) {
  const { isStarred, starCount, toggleStar } = useStars(roadmapId);

  const sizeClasses = {
    sm: "w-4 h-4",
    md: "w-5 h-5",
    lg: "w-6 h-6",
  };

  const textSizes = {
    sm: "text-xs",
    md: "text-sm",
    lg: "text-base",
  };

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleStar();
  };

  return (
    <button
      onClick={handleClick}
      className={`flex items-center gap-1 transition-colors duration-200 ${
        isStarred
          ? "text-yellow-500 hover:text-yellow-600"
          : "text-ink-400 hover:text-yellow-500"
      }`}
      aria-label={isStarred ? "Unstar this roadmap" : "Star this roadmap"}
      title={isStarred ? "Unstar" : "Star"}
    >
      <FaStar
        className={`${sizeClasses[size]} ${isStarred ? "fill-current" : ""}`}
      />
      {showCount && (
        <span className={`${textSizes[size]} font-medium`}>{starCount}</span>
      )}
      {totalStar - starCount > 0 && (
        <span className="text-xs font-medium text-ink-500">
          {totalStar - starCount}
        </span>
      )}
    </button>
  );
}
