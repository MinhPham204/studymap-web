export type MyLearningTargetType = "NODE" | "RESOURCE";
export type MyLearningSourceStatus = "AVAILABLE" | "CHANGED" | "NODE_REMOVED" | "ACCESS_LOST" | "ROADMAP_UNAVAILABLE";
export type MyLearningFilter = "ALL" | "BOOKMARKED" | "NEEDS_REVIEW" | "NOTES";
export interface MyLearningItem {
  id: string; targetType: MyLearningTargetType; roadmapId: string; roadmapName: string;
  nodeId: string; nodeLabel: string; resourceUrl?: string | null; resourceTitle?: string | null;
  classId?: string | null; allocationId?: string | null; bookmarked: boolean; needsReview: boolean;
  note?: string | null; updatedAt: string; sourceStatus: MyLearningSourceStatus;
}
export interface MyLearningSaveRequest {
  roadmapId: string; nodeId: string; resourceUrl?: string; allocationId?: string;
  bookmarked?: boolean; needsReview?: boolean; note?: string;
}
export interface MyLearningNodeState {
  item: MyLearningItem | null;
  resources: {title: string; url: string; bookmarked: boolean}[];
}
export interface MyLearningLegacyNote {id: string; roadmapId: string; note: string; updatedAt: string}
