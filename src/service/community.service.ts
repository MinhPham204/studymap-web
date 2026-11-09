import axiosInstance from "./axios-instance";
import type { ApiResponse, PageResponse } from "../types/dto/api-response.dto";
import type { CommunityTopic, CommunityPost, CommunityReply, CommunityPostPayload, CommunityPostType } from "../types/dto/community";
const ROOT = "/roadmap/learning/api/v1/community";
const id = encodeURIComponent;
export const CommunityService = {
    feed: ({ topicId, type, sort = "recent", page = 1, size = 20 }: {
        topicId?: string; type?: CommunityPostType; sort?: "recent" | "replies"; page?: number; size?: number;
    } = {}): Promise<ApiResponse<PageResponse<CommunityPost[]>>> => axiosInstance.get(`${ROOT}/posts`, {
        params: { page, size, sort, ...(topicId ? { topicId } : {}), ...(type ? { type } : {}) },
    }),
    topics: (): Promise<ApiResponse<CommunityTopic[]>> => axiosInstance.get(`${ROOT}/topics`),
    createTopic: (payload: {
        name: string;
        description?: string;
    }): Promise<ApiResponse<CommunityTopic>> => axiosInstance.post(`${ROOT}/topics`, payload),
    posts: (topicId: string, page = 1, size = 20, type?: CommunityPostType): Promise<ApiResponse<PageResponse<CommunityPost[]>>> => axiosInstance.get(`${ROOT}/topics/${id(topicId)}/posts`, { params: { page, size, ...(type ? { type } : {}) } }),
    createPost: (topicId: string, payload: CommunityPostPayload): Promise<ApiResponse<CommunityPost>> => axiosInstance.post(`${ROOT}/topics/${id(topicId)}/posts`, payload),
    post: (postId: string): Promise<ApiResponse<CommunityPost>> => axiosInstance.get(`${ROOT}/posts/${id(postId)}`),
    editPost: (postId: string, payload: Omit<CommunityPostPayload, "postType">): Promise<ApiResponse<CommunityPost>> => axiosInstance.put(`${ROOT}/posts/${id(postId)}`, payload),
    deletePost: (postId: string): Promise<ApiResponse<void>> => axiosInstance.delete(`${ROOT}/posts/${id(postId)}`),
    replies: (postId: string, page = 1, size = 20): Promise<ApiResponse<PageResponse<CommunityReply[]>>> => axiosInstance.get(`${ROOT}/posts/${id(postId)}/replies`, { params: { page, size } }),
    createReply: (postId: string, body: string): Promise<ApiResponse<CommunityReply>> => axiosInstance.post(`${ROOT}/posts/${id(postId)}/replies`, { body }),
    editReply: (replyId: string, body: string): Promise<ApiResponse<CommunityReply>> => axiosInstance.put(`${ROOT}/replies/${id(replyId)}`, { body }),
    deleteReply: (replyId: string): Promise<ApiResponse<void>> => axiosInstance.delete(`${ROOT}/replies/${id(replyId)}`),
};
