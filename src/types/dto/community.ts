export type CommunityPostType = "POST" | "QUESTION";
export interface CommunityTopic {
    id: string;
    name: string;
    description?: string;
}
export interface CommunitySource {
    roadmapId: string;
    status: "AVAILABLE" | "UNAVAILABLE";
    name?: string;
    description?: string;
}
export interface CommunityPost {
    id: string;
    topicId: string;
    topicName?: string | null;
    postType: CommunityPostType;
    title: string;
    body: string;
    bodyFormat?: "PLAIN" | "HTML";
    authorId: string;
    authorName: string;
    replyCount: number;
    createdAt: string;
    updatedAt: string;
    source?: CommunitySource;
    mine: boolean;
}
export interface CommunityReply {
    id: string;
    postId: string;
    authorId: string;
    authorName: string;
    body: string;
    createdAt: string;
    updatedAt: string;
    mine: boolean;
}
export interface CommunityPostPayload {
    bodyFormat?: "PLAIN" | "HTML";
    postType: CommunityPostType;
    title: string;
    body: string;
    sourceRoadmapId?: string;
}
