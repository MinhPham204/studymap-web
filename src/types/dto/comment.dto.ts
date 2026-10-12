// Comment types for roadmap and node-level comments

export type ReactionType = 'like' | 'dislike';

export interface CommentReaction {
  like: number;
  dislike: number;
  userReaction?: ReactionType | null;
}

export interface CommentAuthor {
  userId: string;
  displayName: string;
  avatarUrl: string;
}

export interface CommentResponse {
  id: string;
  roadmapId: string;
  nodeId?: string;
  replyTo?: string;
  userId: string;
  content: string;
  likeCount: number;
  dislikeCount: number;
  userReaction?: ReactionType | null;
  authorProfile: CommentAuthor;
  replies?: CommentResponse[];
  createdDate: string;
  updatedDate: string;
}

// Frontend-friendly comment shape used by components
export interface Comment {
  id: string;
  roadmapId: string;
  nodeId?: string;
  userId: string;
  author: CommentAuthor;
  content: string;
  createdAt: string;
  parentId?: string;
  reactions: CommentReaction;
  replies?: Comment[];
}

export interface RoadmapComment extends Comment {
  roadmapId: string;
  nodeId?: undefined;
}

export interface NodeComment extends Comment {
  roadmapId: string;
  nodeId: string;
}

export interface CommentCreateRequest {
  content: string;
  replyTo?: string;
}

export interface CommentReactionRequest {
  commentId: string;
  reaction: ReactionType;
}

// Map API response to frontend Comment shape
export function mapCommentResponse(res: CommentResponse): Comment {
  return {
    id: res.id,
    roadmapId: res.roadmapId,
    nodeId: res.nodeId,
    userId: res.userId,
    author: res.authorProfile,
    content: res.content,
    createdAt: res.createdDate,
    parentId: res.replyTo,
    reactions: {
      like: res.likeCount,
      dislike: res.dislikeCount,
      userReaction: res.userReaction ?? null,
    },
    replies: res.replies?.map(mapCommentResponse) ?? [],
  };
}
