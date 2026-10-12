import { useState, useCallback } from 'react';
import type { Comment, ReactionType } from '../../../types/dto/comment.dto';
import { mapCommentResponse } from '../../../types/dto/comment.dto';
import { CommentService } from '../../../service/comment.service';

function findCommentById(
  comments: Comment[],
  commentId: string,
): Comment | null {
  for (const comment of comments) {
    if (comment.id === commentId) {
      return comment;
    }
    if (comment.replies?.length) {
      const foundInReplies = findCommentById(comment.replies, commentId);
      if (foundInReplies) {
        return foundInReplies;
      }
    }
  }
  return null;
}

function updateCommentReaction(
  comments: Comment[],
  commentId: string,
  nextReaction: ReactionType,
): Comment[] {
  return comments.map((comment) => {
    if (comment.id === commentId) {
      const currentReaction = comment.reactions.userReaction ?? null;

      if (currentReaction === nextReaction) {
        return comment;
      }

      const nextLikeCount =
        comment.reactions.like +
        (nextReaction === 'like' ? 1 : 0) -
        (currentReaction === 'like' ? 1 : 0);
      const nextDislikeCount =
        comment.reactions.dislike +
        (nextReaction === 'dislike' ? 1 : 0) -
        (currentReaction === 'dislike' ? 1 : 0);

      return {
        ...comment,
        reactions: {
          ...comment.reactions,
          like: Math.max(0, nextLikeCount),
          dislike: Math.max(0, nextDislikeCount),
          userReaction: nextReaction,
        },
      };
    }

    if (comment.replies?.length) {
      return {
        ...comment,
        replies: updateCommentReaction(
          comment.replies,
          commentId,
          nextReaction,
        ),
      };
    }

    return comment;
  });
}

function appendReplyToCommentTree(
  comments: Comment[],
  parentId: string,
  reply: Comment,
): Comment[] {
  return comments.map((comment) => {
    if (comment.id === parentId) {
      return {
        ...comment,
        replies: [...(comment.replies || []), reply],
      };
    }

    if (comment.replies?.length) {
      return {
        ...comment,
        replies: appendReplyToCommentTree(comment.replies, parentId, reply),
      };
    }

    return comment;
  });
}

export function useComments(roadmapId: string) {
  const [roadmapComments, setRoadmapComments] = useState<Comment[]>([]);
  const [nodeComments, setNodeComments] = useState<Record<string, Comment[]>>(
    {},
  );
  const [loadingNodeIds, setLoadingNodeIds] = useState<Record<string, boolean>>(
    {},
  );
  const [fetchedNodeIds, setFetchedNodeIds] = useState<Record<string, boolean>>(
    {},
  );
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [hasFetched, setHasFetched] = useState(false);

  // Fetch roadmap comments from API
  const fetchComments = useCallback(
    async (pageNum: number = 1) => {
      if (!roadmapId) return;
      setIsLoading(true);
      try {
        const response = await CommentService.getRoadmapComments(roadmapId, {
          page: pageNum,
          size: 10,
        });
        const pageData = response.result;
        if (pageData) {
          const mapped = pageData.data.map(mapCommentResponse);
          if (pageNum === 1) {
            setRoadmapComments(mapped);
          } else {
            setRoadmapComments((prev) => [...prev, ...mapped]);
          }
          setPage(pageData.currentPage);
          setTotalPages(pageData.totalPages);
        }
      } catch (error) {
        console.error('Failed to fetch comments:', error);
      } finally {
        setIsLoading(false);
        setHasFetched(true);
      }
    },
    [roadmapId],
  );

  // Fetch comments on demand (call when opening the panel)
  const openComments = useCallback(() => {
    if (!hasFetched) {
      fetchComments(1);
    }
  }, [hasFetched, fetchComments]);

  // Load more comments
  const loadMoreComments = useCallback(() => {
    if (page < totalPages && !isLoading) {
      fetchComments(page + 1);
    }
  }, [page, totalPages, isLoading, fetchComments]);

  const fetchNodeComments = useCallback(
    async (nodeId: string, pageNum: number = 1) => {
      if (!roadmapId || !nodeId) return;

      setLoadingNodeIds((prev) => ({ ...prev, [nodeId]: true }));

      try {
        const response = await CommentService.getNodeComments(
          roadmapId,
          nodeId,
          {
            page: pageNum,
            size: 10,
          },
        );
        const pageData = response.result;
        if (pageData) {
          const mapped = pageData.data.map(mapCommentResponse);
          setNodeComments((prev) => ({ ...prev, [nodeId]: mapped }));
          setFetchedNodeIds((prev) => ({ ...prev, [nodeId]: true }));
        }
      } catch (error) {
        console.error('Failed to fetch node comments:', error);
      } finally {
        setLoadingNodeIds((prev) => ({ ...prev, [nodeId]: false }));
      }
    },
    [roadmapId],
  );

  const openNodeComments = useCallback(
    (nodeId: string) => {
      if (!nodeId || fetchedNodeIds[nodeId] || loadingNodeIds[nodeId]) {
        return;
      }
      fetchNodeComments(nodeId, 1);
    },
    [fetchNodeComments, fetchedNodeIds, loadingNodeIds],
  );

  // Add a new roadmap-level comment
  const addRoadmapComment = useCallback(
    async (content: string, parentId?: string) => {
      try {
        const response = parentId
          ? await CommentService.replyRoadmapComment(
              roadmapId,
              parentId,
              content,
            )
          : await CommentService.createRoadmapComment(roadmapId, { content });
        const newComment = response.result;
        if (newComment) {
          const mapped = mapCommentResponse(newComment);
          if (parentId) {
            // Add reply to existing comment
            setRoadmapComments((prev) =>
              prev.map((comment) => {
                if (comment.id === parentId) {
                  return {
                    ...comment,
                    replies: [...(comment.replies || []), mapped],
                  };
                }
                return comment;
              }),
            );
          } else {
            // Add as new top-level comment
            setRoadmapComments((prev) => [mapped, ...prev]);
          }
          return mapped;
        }
      } catch (error) {
        console.error('Failed to add comment:', error);
      }
    },
    [roadmapId],
  );

  // Add a new node-level comment
  const addNodeComment = useCallback(
    async (nodeId: string, content: string, parentId?: string) => {
      if (!roadmapId || !nodeId) return;

      try {
        const response = await CommentService.createNodeComment(
          roadmapId,
          nodeId,
          {
            content,
            replyTo: parentId,
          },
        );

        const newComment = response.result;
        if (!newComment) return;

        const mapped = mapCommentResponse(newComment);

        setNodeComments((prev) => {
          const current = prev[nodeId] || [];

          if (parentId) {
            return {
              ...prev,
              [nodeId]: appendReplyToCommentTree(current, parentId, mapped),
            };
          }

          return {
            ...prev,
            [nodeId]: [mapped, ...current],
          };
        });

        return mapped;
      } catch (error) {
        console.error('Failed to add node comment:', error);
      }
    },
    [roadmapId],
  );

  // Toggle reaction on a roadmap comment
  const toggleRoadmapReaction = useCallback(
    async (commentId: string, reaction: ReactionType) => {
      const targetComment = findCommentById(roadmapComments, commentId);
      if (!targetComment) return;

      const previousReaction = targetComment.reactions.userReaction ?? null;
      if (previousReaction === reaction) {
        return;
      }

      setRoadmapComments((prev) =>
        updateCommentReaction(prev, commentId, reaction),
      );

      try {
        await CommentService.reactToRoadmapComment(commentId, reaction);
      } catch (error) {
        // Re-sync from API if optimistic update fails.
        fetchComments(1);
        console.error('Failed to toggle reaction:', error);
      }
    },
    [fetchComments, roadmapComments],
  );

  // Toggle reaction on a node comment
  const toggleNodeReaction = useCallback(
    async (nodeId: string, commentId: string, reaction: ReactionType) => {
      const commentsOfNode = nodeComments[nodeId] || [];
      const targetComment = findCommentById(commentsOfNode, commentId);

      if (!targetComment) return;

      const previousReaction = targetComment.reactions.userReaction ?? null;
      if (previousReaction === reaction) {
        return;
      }

      setNodeComments((prev) => ({
        ...prev,
        [nodeId]: updateCommentReaction(
          prev[nodeId] || [],
          commentId,
          reaction,
        ),
      }));

      try {
        await CommentService.reactToRoadmapComment(commentId, reaction);
      } catch (error) {
        // Re-sync node comments if optimistic update fails.
        fetchNodeComments(nodeId, 1);
        console.error('Failed to toggle node reaction:', error);
      }
    },
    [fetchNodeComments, nodeComments],
  );

  // Get comments for a specific node
  const getCommentsForNode = useCallback(
    (nodeId: string): Comment[] => {
      return nodeComments[nodeId] || [];
    },
    [nodeComments],
  );

  const isNodeCommentsLoading = useCallback(
    (nodeId: string): boolean => {
      return loadingNodeIds[nodeId] || false;
    },
    [loadingNodeIds],
  );

  return {
    roadmapComments,
    nodeComments,
    openNodeComments,
    addRoadmapComment,
    addNodeComment,
    toggleRoadmapReaction,
    toggleNodeReaction,
    getCommentsForNode,
    isNodeCommentsLoading,
    loadMoreComments,
    openComments,
    isLoading,
    hasMore: page < totalPages,
  };
}

export default useComments;
