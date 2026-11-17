import axiosInstance from "./axios-instance";
import type { ApiResponse, PageResponse } from "../types/dto/api-response.dto";
import type { CommunityTopic, CommunityPost, CommunityReply, CommunityPostPayload, CommunityPostType, CommunityReplyPayload, CommunityReplySort, CommunityLike, CommunityReportPayload, CommunityModerationStatus } from "../types/dto/community";
const ROOT = "/roadmap/learning/api/v1/community";
const id = encodeURIComponent;
export const CommunityService = {
    feed: ({ topicId, type, sort = "recent", q, page = 1, size = 20 }: {
        topicId?: string; type?: CommunityPostType; sort?: "recent" | "replies"; q?: string; page?: number; size?: number;
    } = {}): Promise<ApiResponse<PageResponse<CommunityPost[]>>> => axiosInstance.get(`${ROOT}/posts`, {
        params: { page, size, sort, ...(topicId ? { topicId } : {}), ...(type ? { type } : {}), ...(q ? { q } : {}) },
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
    replies: (postId: string, page = 1, size = 20, sort?: CommunityReplySort): Promise<ApiResponse<PageResponse<CommunityReply[]>>> => axiosInstance.get(`${ROOT}/posts/${id(postId)}/replies`, { params: { page, size, ...(sort ? { sort } : {}) } }),
    createReply: (postId: string, body: string | CommunityReplyPayload): Promise<ApiResponse<CommunityReply>> => axiosInstance.post(`${ROOT}/posts/${id(postId)}/replies`, typeof body === "string" ? { body } : body),
    editReply: (replyId: string, body: string | Omit<CommunityReplyPayload, "quotedReplyId">): Promise<ApiResponse<CommunityReply>> => axiosInstance.put(`${ROOT}/replies/${id(replyId)}`, typeof body === "string" ? { body } : body),
    myPosts: (status?: CommunityModerationStatus, page = 1, size = 20): Promise<ApiResponse<PageResponse<CommunityPost[]>>> => axiosInstance.get(`${ROOT}/posts/mine`, { params: { page, size, ...(status ? { status } : {}) } }),
    likePost: (postId: string): Promise<ApiResponse<CommunityLike>> => axiosInstance.put(`${ROOT}/posts/${id(postId)}/like`),
    unlikePost: (postId: string): Promise<ApiResponse<CommunityLike>> => axiosInstance.delete(`${ROOT}/posts/${id(postId)}/like`),
    likeReply: (replyId: string): Promise<ApiResponse<CommunityLike>> => axiosInstance.put(`${ROOT}/replies/${id(replyId)}/like`),
    unlikeReply: (replyId: string): Promise<ApiResponse<CommunityLike>> => axiosInstance.delete(`${ROOT}/replies/${id(replyId)}/like`),
    acceptReply: (postId: string, replyId: string): Promise<ApiResponse<CommunityPost>> => axiosInstance.put(`${ROOT}/posts/${id(postId)}/accepted-reply`, { replyId }),
    unacceptReply: (postId: string): Promise<ApiResponse<CommunityPost>> => axiosInstance.delete(`${ROOT}/posts/${id(postId)}/accepted-reply`),
    reportPost: (postId: string, payload: CommunityReportPayload): Promise<ApiResponse<void>> => axiosInstance.post(`${ROOT}/posts/${id(postId)}/report`, payload),
    reportReply: (replyId: string, payload: CommunityReportPayload): Promise<ApiResponse<void>> => axiosInstance.post(`${ROOT}/replies/${id(replyId)}/report`, payload),
    deleteReply: (replyId: string): Promise<ApiResponse<void>> => axiosInstance.delete(`${ROOT}/replies/${id(replyId)}`),
};
