// Star/Favorite feature types

export interface StarState {
  roadmapId: string;
  isStarred: boolean;
  starCount: number;
}

export interface StarMap {
  [roadmapId: string]: StarState;
}

export interface StarToggleRequest {
  roadmapId: string;
}

export interface StarCountResponse {
  roadmapId: string;
  starCount: number;
  isStarred: boolean;
}
