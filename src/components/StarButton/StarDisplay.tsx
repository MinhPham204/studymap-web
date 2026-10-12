import { FaStar } from "react-icons/fa";

interface StarDisplayProps {
  size?: "sm" | "md" | "lg";
  showCount?: boolean;
  totalStar: number;
  isStarred: boolean;
}

export default function StarDisplay({
  size = "sm",
  showCount = false,
  totalStar,
  isStarred,
}: StarDisplayProps) {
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

  return (
    <span
      className={`flex items-center gap-1 ${
        isStarred ? "text-yellow-500" : "text-ink-400"
      }`}
      aria-label={`${totalStar} stars`}
    >
      <FaStar
        className={`${sizeClasses[size]} ${isStarred ? "fill-current" : ""}`}
      />
      {showCount && (
        <span className={`${textSizes[size]} font-medium`}>{totalStar}</span>
      )}
    </span>
  );
}
