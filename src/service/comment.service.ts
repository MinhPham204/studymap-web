import type { ApiResponse, PageResponse } from '../types/dto/api-response.dto';
import type {
  CommentCreateRequest,
  CommentResponse,
} from '../types/dto/comment.dto';
import axiosInstance from './axios-instance';

const CONTEXT_PATH = '/roadmap/api/roadmap';
const COMMENT_REACTION_PATH = '/roadmap/api/roadmap/comments';

export const CommentService = {
  getRoadmapComments: (
    roadmapId: string,
    params: { page: number; size: number },
  ): Promise<ApiResponse<PageResponse<CommentResponse[]>>> => {
    const url = `${CONTEXT_PATH}/${roadmapId}/comments`;
    return axiosInstance.get(url, { params });
  },

  getNodeComments: (
    roadmapId: string,
    nodeId: string,
    params: { page: number; size: number },
  ): Promise<ApiResponse<PageResponse<CommentResponse[]>>> => {
    const url = `${CONTEXT_PATH}/${roadmapId}/nodes/${nodeId}/comments`;
    return axiosInstance.get(url, { params });
  },

  createRoadmapComment: (
    roadmapId: string,
    payload: CommentCreateRequest,
  ): Promise<ApiResponse<CommentResponse>> => {
    const url = `${CONTEXT_PATH}/${roadmapId}/comments`;
    return axiosInstance.post(url, payload);
  },

  createNodeComment: (
    roadmapId: string,
    nodeId: string,
    payload: CommentCreateRequest,
  ): Promise<ApiResponse<CommentResponse>> => {
    const url = `${CONTEXT_PATH}/${roadmapId}/nodes/${nodeId}/comments`;
    return axiosInstance.post(url, payload);
  },

  replyRoadmapComment: (
    roadmapId: string,
    replyTo: string,
    content: string,
  ): Promise<ApiResponse<CommentResponse>> => {
    const url = `${CONTEXT_PATH}/${roadmapId}/comments`;
    return axiosInstance.post(url, { replyTo, content });
  },

  reactToRoadmapComment: (
    commentId: string,
    reaction: 'like' | 'dislike',
  ): Promise<ApiResponse<CommentResponse>> => {
    const url = `${COMMENT_REACTION_PATH}/${commentId}/reactions`;
    return axiosInstance.post(url, { content: reaction.toUpperCase() });
  },
};
