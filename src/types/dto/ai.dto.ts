import type { EdgeMarkerType } from "@xyflow/react";
import type { CSSProperties } from "react";

// AI Enums (using const objects instead of TypeScript enums for erasableSyntaxOnly compatibility)
export const EAIScope = {
  NODE: "NODE",
  ROADMAP: "ROADMAP",
  GLOBAL: "GLOBAL",
} as const;

export type EAIScope = (typeof EAIScope)[keyof typeof EAIScope];

export const EAIMode = {
  CHAT: "CHAT",
  SUMMARY: "SUMMARY",
  QUIZ: "QUIZ",
  GENERATE: "GENERATE",
} as const;

export type EAIMode = (typeof EAIMode)[keyof typeof EAIMode];

// AI Request/Response DTOs
export interface AIRequest {
  scope: EAIScope;
  mode: EAIMode;
  userPrompt: string;
  options?: Record<string, unknown>;
}

export interface AIResponse {
  scope: EAIScope;
  mode: EAIMode;
  data: unknown;
  createdAt: string; // ISO 8601 format
}

// API Response wrapper
export interface ApiResponse<T> {
  message: string;
  result: T;
}

// Multi AI Quiz Types
export type MultiAIQuiz = {
  roadmapId: string;
  userId: string;
  title: string;
};

export type OptionResponse = {
  id: number;
  text: string;
  correct: boolean;
};

export type QuestionResponse = {
  questionText: string;
  options: OptionResponse[];
};

export type QuestionListResponse = {
  questions: QuestionResponse[];
};

// AI Generated Roadmap Types
export type AIResourceResponse = {
  title: string;
  url: string;
};

export type AIPositionResponse = {
  x: number;
  y: number;
};

export type AINodeResponse = {
  nodeId: string;
  content?: string | undefined;
  label: string | undefined;
  trackingStatus?: string | undefined;
  nodeType?: string;
  style: {
    position: {
      x: number | undefined;
      y: number | undefined;
    };
    measured: {
      width: number | undefined;
      height: number | undefined;
    };
    type?: string | undefined;
    decoration?: CSSProperties | undefined;
  };
};

export type AIEdgeResponse = {
  edgeId: string;
  source: string;
  target: string;
  style: {
    sourceHandle: string | null | undefined;
    targetHandle: string | null | undefined;
    type?: string | undefined;
    animated?: boolean | undefined;
    decoration?: CSSProperties | undefined;
    markerEnd?: EdgeMarkerType | undefined;
    markerStart?: EdgeMarkerType | undefined;
    [key: string]: unknown;
  };
};

export type AIGeneratedRoadmapResponse = {
  name: string;
  description: string;
  roadmapCategoryId: string;
  nodes: AINodeResponse[];
  edges: AIEdgeResponse[];
};

export type AIGenerateRoadmapRequest = {
  topic: string;
  roadmapCategoryId: string;
  description: string;
  maxNodes: number;
};

export type ChatContentNodeRequest = {
  roadmapId: string;
  nodeId: string;
  userId: string;
  question: string;
};

export type ChatContentNodeResponse = {
  roadmapId: string;
  nodeId: string;
  question: string;
  resultContent: string;
};

// Chat Session Types

export const EMessageRole = {
  USER: "USER",
  ASSISTANT: "ASSISTANT",
} as const;

export type EMessageRole = (typeof EMessageRole)[keyof typeof EMessageRole];

export interface ChatSessionRequest {
  contextId: string;
  scope: EAIScope;
}

export interface ChatMessageResponse {
  id: string;
  role: EMessageRole;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatSessionResponse {
  id: string;
  title: string;
  contextId: string;
  messages: ChatMessageResponse[];
  createdAt: string;
  updatedAt: string;
}

export type NodeChatResponse = {
  roadmapId: string;
  nodeId: string;
  userPrompt: string;
  messageResponse: ChatMessageResponse;
  /** Today's chatbot budget after this answer; absent when it is not counted or not known. */
  quota?: { limit: number; remaining: number; resetAt?: string | null } | null;
};
