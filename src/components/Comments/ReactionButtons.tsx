import { FaThumbsUp, FaThumbsDown } from "react-icons/fa";
import type { ReactionType } from "../../types/dto/comment.dto";

interface ReactionButtonsProps {
  likeCount: number;
  dislikeCount: number;
  userReaction?: ReactionType | null;
  onReact: (reaction: ReactionType) => void;
  size?: "sm" | "md";
}

export default function ReactionButtons({
  likeCount,
  dislikeCount,
  userReaction,
  onReact,
  size = "md",
}: ReactionButtonsProps) {
  const iconSizes = {
    sm: "w-3 h-3",
    md: "w-4 h-4",
  };

  const textSizes = {
    sm: "text-xs",
    md: "text-sm",
  };

  return (
    <div className="flex items-center gap-3">
      <button
        onClick={() => onReact("like")}
        className={`flex items-center gap-1 px-2 py-1 rounded-md transition-colors ${
          userReaction === "like"
            ? "bg-primary-100 text-primary-600"
            : "text-ink-500 hover:bg-ink-100 hover:text-ink-700"
        }`}
        aria-label="Like"
        title="Like"
      >
        <FaThumbsUp className={iconSizes[size]} />
        <span className={textSizes[size]}>{likeCount}</span>
      </button>
      <button
        onClick={() => onReact("dislike")}
        className={`flex items-center gap-1 px-2 py-1 rounded-md transition-colors ${
          userReaction === "dislike"
            ? "bg-red-100 text-red-600"
            : "text-ink-500 hover:bg-ink-100 hover:text-ink-700"
        }`}
        aria-label="Dislike"
        title="Dislike"
      >
        <FaThumbsDown className={iconSizes[size]} />
        <span className={textSizes[size]}>{dislikeCount}</span>
      </button>
    </div>
  );
}
