export type RoadmapTabId = "my" | "shared";

export const roadmapTabId = (id: RoadmapTabId) => `roadmap-tab-${id}`;
export const roadmapPanelId = (id: RoadmapTabId) => `roadmap-panel-${id}`;
