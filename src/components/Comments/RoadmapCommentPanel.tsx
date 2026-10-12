import { useState } from "react";
import { IoCloseSharp } from "react-icons/io5";
import { FaCommentDots } from "react-icons/fa";
import CommentItem from "./CommentItem";
import CommentInput from "./CommentInput";
import CommentSkeleton from "./CommentSkeleton";
import type { Comment, ReactionType } from "../../types/dto/comment.dto";

interface RoadmapCommentPanelProps {
  isOpen: boolean;
  onClose: () => void;
  comments: Comment[];
  isLoading?: boolean;
  onAddComment: (content: string) => void;
  onReply: (parentId: string, content: string) => void;
  onReact: (commentId: string, reaction: ReactionType) => void;
}

export default function RoadmapCommentPanel({
  isOpen,
  onClose,
  comments,
  isLoading = false,
  onAddComment,
  onReply,
  onReact,
}: RoadmapCommentPanelProps) {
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
    <>
      <div
        className={`fixed inset-0 bg-black/30 z-[100] transition-opacity duration-300 ${
          isOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
        onClick={onClose}
      />

      {/* Slide-out Panel */}
      <div
        className={`fixed top-0 right-0 h-full w-96 max-w-full bg-white shadow-xl z-100 transform transition-transform duration-300 ease-in-out ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-ink-200">
          <div className="flex items-center gap-2">
            <FaCommentDots className="w-5 h-5 text-ink-700" />
            <h2 className="text-lg font-semibold text-ink-900">Comments</h2>
            <span className="text-sm text-ink-500">({comments.length})</span>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-ink-400 hover:text-ink-700 hover:bg-ink-100 transition-colors"
            aria-label="Close comments"
          >
            <IoCloseSharp className="w-5 h-5" />
          </button>
        </div>

        {/* Comments List */}
        <div className="flex flex-col h-[calc(100%-200px)] overflow-y-auto p-4">
          {isLoading && comments.length === 0 ? (
            <div className="space-y-4">
              <div className="space-y-1">
                <div className="h-4 w-32 animate-pulse rounded-full bg-ink-100" />
                <div className="h-3 w-48 animate-pulse rounded-full bg-ink-100" />
              </div>
              <CommentSkeleton count={4} />
            </div>
          ) : comments.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-ink-500">
              <FaCommentDots className="mb-3 h-12 w-12 text-ink-300" />
              <p className="text-sm">No comments yet</p>
              <p className="text-xs">Be the first to comment!</p>
            </div>
          ) : (
            <div className="space-y-2">
              {isLoading && (
                <div className="mb-3 rounded-xl border border-primary-100 bg-primary-50/80 px-3 py-3">
                  <div className="space-y-2">
                    <div className="h-3 w-28 animate-pulse rounded-full bg-primary-100" />
                    <div className="h-2.5 w-40 animate-pulse rounded-full bg-primary-100" />
                  </div>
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
        </div>

        {/* Input Area */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-ink-200 bg-white">
          <CommentInput
            value={newComment}
            onChange={setNewComment}
            onSubmit={handleSubmitComment}
            placeholder="Write a comment..."
            submitLabel="Post"
          />
        </div>
      </div>
    </>
  );
}
