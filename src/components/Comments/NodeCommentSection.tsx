import { useState } from "react";
import { FaCommentDots } from "react-icons/fa";
import CommentItem from "./CommentItem";
import CommentInput from "./CommentInput";
import CommentSkeleton from "./CommentSkeleton";
import type { Comment, ReactionType } from "../../types/dto/comment.dto";

interface NodeCommentSectionProps {
  nodeId: string;
  nodeLabel: string;
  comments: Comment[];
  isLoading?: boolean;
  onAddComment: (content: string) => void;
  onReply: (parentId: string, content: string) => void;
  onReact: (commentId: string, reaction: ReactionType) => void;
}

export default function NodeCommentSection({
  nodeLabel,
  comments,
  isLoading = false,
  onAddComment,
  onReply,
  onReact,
}: NodeCommentSectionProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [newComment, setNewComment] = useState("");

  const handleSubmitComment = () => {
    if (newComment.trim()) {
      onAddComment(newComment.trim());
      setNewComment("");
    }
  };

  const handleReply = (parentId: string, content: string) => {
    onReply(parentId, content);
  };

  return (
    <div className="border-t border-ink-200 mt-4 pt-4">
      {/* Section Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex items-center justify-between w-full text-left mb-3"
      >
        <div className="flex items-center gap-2">
          <FaCommentDots className="w-4 h-4 text-[#0369a1]" />
          <span className="text-sm font-medium text-ink-900">
            Comments on "{nodeLabel}"
          </span>
          <span className="text-xs text-ink-500">({comments.length})</span>
        </div>
        <span className="text-xs text-ink-400">
          {isExpanded ? "Hide" : "Show"}
        </span>
      </button>

      {/* Comments Content */}
      {isExpanded && (
        <div className="space-y-3">
          {/* Existing Comments */}
          {isLoading && comments.length === 0 ? (
            <div className="space-y-3 rounded-2xl border border-ink-100 bg-ink-50/60 p-3">
              <div className="space-y-1">
                <div className="h-3.5 w-36 animate-pulse rounded-full bg-ink-100" />
                <div className="h-3 w-52 animate-pulse rounded-full bg-ink-100" />
              </div>
              <CommentSkeleton count={3} compact />
            </div>
          ) : comments.length === 0 ? (
            <p className="text-sm text-ink-500 text-center py-2">
              No comments yet for this node
            </p>
          ) : (
            <div className="max-h-60 overflow-y-auto space-y-2">
              {isLoading && (
                <div className="rounded-xl border border-primary-100 bg-primary-50/80 px-3 py-2">
                  <div className="h-3 w-24 animate-pulse rounded-full bg-primary-100" />
                </div>
              )}
              {comments.map((comment) => (
                <CommentItem
                  key={comment.id}
                  comment={comment}
                  onReply={handleReply}
                  onReact={onReact}
                />
              ))}
            </div>
          )}

          {/* Add Comment Input */}
          <div className="pt-2 border-t border-ink-100">
            <CommentInput
              value={newComment}
              onChange={setNewComment}
              onSubmit={handleSubmitComment}
              placeholder="Add a comment..."
              submitLabel="Add"
            />
          </div>
        </div>
      )}
    </div>
  );
}
