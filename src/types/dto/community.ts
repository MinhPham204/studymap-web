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
export interface CommunityVideo {
    fileId: string;
    contentType: string;
    size: number;
    durationMillis: number;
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
    likeCount?: number;
    likedByMe?: boolean;
    authorRole?: CommunityAuthorRole | null;
    acceptedReplyId?: string | null;
    solved?: boolean;
    hidden?: boolean;
    moderationStatus?: CommunityModerationStatus;
    rejectionReason?: string | null;
    pendingRevision?: CommunityPendingRevision | null;
    acceptedReply?: CommunityReply | null;
    video?: CommunityVideo | null;
}
export type CommunityAuthorRole = "TEACHER" | "STUDENT";
export type CommunityModerationStatus = "PENDING" | "APPROVED" | "REJECTED";
export type CommunityBodyFormat = "PLAIN" | "HTML";
export type CommunityReplySort = "oldest" | "newest" | "liked";
export type CommunityReportReason = "SPAM" | "HARASSMENT" | "INAPPROPRIATE" | "ACADEMIC_DISHONESTY" | "MISINFORMATION" | "OTHER";
export interface CommunityPendingRevision {
    title: string;
    body: string;
    bodyFormat?: CommunityBodyFormat;
    sourceRoadmapId?: string | null;
    submittedAt: string;
    status: CommunityModerationStatus;
    rejectionReason?: string | null;
    video?: CommunityVideo | null;
    videoChanged?: boolean;
}
export interface CommunityQuote {
    replyId: string;
    authorName?: string | null;
    excerpt?: string | null;
    available: boolean;
}
export interface CommunityLike {
    likeCount: number;
    likedByMe: boolean;
}
export interface CommunityReportPayload {
    reason: CommunityReportReason;
    note?: string;
}
export interface CommunityReplyPayload {
    body: string;
    bodyFormat?: CommunityBodyFormat;
    quotedReplyId?: string;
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
    likeCount?: number;
    likedByMe?: boolean;
    authorRole?: CommunityAuthorRole | null;
    bodyFormat?: CommunityBodyFormat;
    quote?: CommunityQuote | null;
    hidden?: boolean;
}
export interface CommunityPostPayload {
    bodyFormat?: "PLAIN" | "HTML";
    postType: CommunityPostType;
    title: string;
    body: string;
    sourceRoadmapId?: string;
    /** Absent keeps the current clip, "" removes it, an id sets it. */
    videoFileId?: string;
}
