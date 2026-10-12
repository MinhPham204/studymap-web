import { useState } from "react";
import { FaReply } from "react-icons/fa";
import ReactionButtons from "./ReactionButtons";
import type { Comment, ReactionType } from "../../types/dto/comment.dto";
import CommentInput from "./CommentInput";

interface CommentItemProps {
  comment: Comment;
  onReply: (parentId: string, content: string) => void;
  onReact: (commentId: string, reaction: ReactionType) => void;
  isReply?: boolean;
}

function formatRelativeTime(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 60) return "Just now";
  if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
  if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
  if (diffInSeconds < 604800)
    return `${Math.floor(diffInSeconds / 86400)}d ago`;
  return date.toLocaleDateString();
}

export default function CommentItem({
  comment,
  onReply,
  onReact,
  isReply = false,
}: CommentItemProps) {
  const [showReplyInput, setShowReplyInput] = useState(false);
  const [replyContent, setReplyContent] = useState("");

  const handleSubmitReply = () => {
    if (replyContent.trim()) {
      onReply(comment.id, replyContent.trim());
      setReplyContent("");
      setShowReplyInput(false);
    }
  };

  const handleReact = (reaction: ReactionType) => {
    onReact(comment.id, reaction);
  };

  return (
    <div className={`${isReply ? "ml-8 mt-3" : "mb-4"}`}>
      <div className="flex gap-3">
        {/* Avatar */}
        <div className="flex-shrink-0">
          <img
            src={comment.author.avatarUrl || "/images/avatar.jpg"}
            alt={comment.author.displayName}
            className="w-8 h-8 rounded-full object-cover"
            onError={(e) => { (e.target as HTMLImageElement).src = "/images/avatar.jpg"; }}
          />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-center gap-2 mb-1">
            <span className="font-medium text-sm text-ink-900">
              {comment.author.displayName}
            </span>
            <span className="text-xs text-ink-500">
              {formatRelativeTime(comment.createdAt)}
            </span>
          </div>

          {/* Comment text */}
          <p className="text-sm text-ink-700 mb-2 whitespace-pre-wrap">
            {comment.content}
          </p>

          {/* Actions */}
          <div className="flex items-center gap-4">
            <ReactionButtons
              likeCount={comment.reactions.like}
              dislikeCount={comment.reactions.dislike}
              userReaction={comment.reactions.userReaction}
              onReact={handleReact}
              size="sm"
            />

            {!isReply && (
              <button
                onClick={() => setShowReplyInput(!showReplyInput)}
                className="flex items-center gap-1 text-xs text-ink-500 hover:text-ink-700 transition-colors"
              >
                <FaReply className="w-3 h-3" />
                Reply
              </button>
            )}
          </div>

          {/* Reply Input */}
          {showReplyInput && (
            <div className="mt-3">
              <CommentInput
                placeholder="Write a reply..."
                value={replyContent}
                onChange={setReplyContent}
                onSubmit={handleSubmitReply}
                onCancel={() => {
                  setShowReplyInput(false);
                  setReplyContent("");
                }}
                submitLabel="Reply"
              />
            </div>
          )}

          {/* Replies */}
          {comment.replies && comment.replies.length > 0 && (
            <div className="mt-3 border-l-2 border-ink-200 pl-2">
              {comment.replies.map((reply) => (
                <CommentItem
                  key={reply.id}
                  comment={reply}
                  onReply={onReply}
                  onReact={onReact}
                  isReply={true}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
