export const GenerationJobStatus = {
  PENDING: "PENDING",
  PROCESSING: "PROCESSING",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
} as const;
export type GenerationJobStatus = (typeof GenerationJobStatus)[keyof typeof GenerationJobStatus];

export const StepType = {
  RESEARCH: "RESEARCH",
  STRUCTURE: "STRUCTURE",
  LAYOUT: "LAYOUT",
  CONTENT_EXPANSION: "CONTENT_EXPANSION",
} as const;
export type StepType = (typeof StepType)[keyof typeof StepType];

export const StepStatus = {
  PENDING: "PENDING",
  PROCESSING: "PROCESSING",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
  SKIPPED: "SKIPPED",
} as const;
export type StepStatus = (typeof StepStatus)[keyof typeof StepStatus];

export interface JobStepDto {
  stepId: string;
  stepType: StepType;
  stepOrder: number;
  status: StepStatus;
  acknowledged: boolean;
  errorCode?: string;
  errorMessage?: string;
  startedAt?: string;
  completedAt?: string;
}

export interface GenerationJobResponse {
  jobId: string;
  statusUrl: string;
  streamUrl: string;
  retryCount: number;
  createdAt: string;
}

export interface JobStatusResponse {
  jobId: string;
  userId: string;
  status: GenerationJobStatus;
  progress: number; // 0-100
  topic: string;
  description?: string;
  maxNodes?: number;
  data?: {
    name: string;
    description: string;
    roadmapCategoryId: string;
    nodes: unknown[];
    edges: unknown[];
  };
  errorCode?: string;
  errorMessage?: string;
  retryCount: number;
  steps: JobStepDto[];
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface GenerationJob {
  jobId: string;
  userId: string;
  status: GenerationJobStatus;
  progress: number;
  topic: string;
  description?: string;
  maxNodes?: number;
  data?: {
    name: string;
    nodes: unknown[];
    edges: unknown[];
  };
  errorCode?: string;
  errorMessage?: string;
  retryCount: number;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface GenerationJobsHistoryResponse {
  jobs: GenerationJob[];
  total: number;
  limit: number;
  page: number;
}
