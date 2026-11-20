import type { JobStepDto, StepStatus } from "../../types/dto/generation.dto";

interface StepTimelineProps {
  steps: JobStepDto[];
  jobId: string;
  onRetryStep: (stepId: string) => void;
  onDismissStep: (stepId: string) => void;
  retryingStepId: string | null;
}

const STEP_LABELS: Record<string, string> = {
  RESEARCH: "Research",
  STRUCTURE: "Structure",
  LAYOUT: "Layout",
  CONTENT_EXPANSION: "Content Expansion",
};

function getStatusIcon(status: StepStatus) {
  switch (status) {
    case "PENDING":
      return (
        <div className="h-5 w-5 rounded-full border-2 border-gray-300" />
      );
    case "PROCESSING":
      return (
        <div className="h-5 w-5 rounded-full border-2 border-ink-200 border-t-ink-600 animate-spin" />
      );
    case "COMPLETED":
      return (
        <div className="h-5 w-5 rounded-full bg-green-500 flex items-center justify-center">
          <svg className="h-3 w-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
          </svg>
        </div>
      );
    case "FAILED":
      return (
        <div className="h-5 w-5 rounded-full bg-red-500 flex items-center justify-center">
          <svg className="h-3 w-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </div>
      );
    case "SKIPPED":
      return (
        <div className="h-5 w-5 rounded-full border-2 border-gray-300 bg-gray-100 flex items-center justify-center">
          <span className="text-xs text-gray-400">-</span>
        </div>
      );
  }
}

function getDuration(step: JobStepDto): string | null {
  if (!step.startedAt) return null;
  const end = step.completedAt ? new Date(step.completedAt).getTime() : Date.now();
  const start = new Date(step.startedAt).getTime();
  const diff = Math.round((end - start) / 1000);
  if (diff < 60) return `${diff}s`;
  return `${Math.floor(diff / 60)}m ${diff % 60}s`;
}

export default function StepTimeline({
  steps,
  jobId: _jobId,
  onRetryStep,
  onDismissStep,
  retryingStepId,
}: StepTimelineProps) {
  if (steps.length === 0) {
    return (
      <div className="space-y-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="flex items-center gap-3 animate-pulse">
            <div className="h-5 w-5 rounded-full bg-gray-200" />
            <div className="h-4 w-32 rounded bg-gray-200" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-0">
      {steps.map((step, index) => {
        const isLast = index === steps.length - 1;
        const isFailedUnacknowledged =
          step.status === "FAILED" && !step.acknowledged;
        const isFailedAcknowledged =
          step.status === "FAILED" && step.acknowledged;

        return (
          <div key={step.stepId} className="flex gap-3">
            <div className="flex flex-col items-center">
              {getStatusIcon(step.status)}
              {!isLast && (
                <div
                  className={`w-0.5 flex-1 ${
                    step.status === "COMPLETED"
                      ? "bg-green-300"
                      : step.status === "FAILED"
                      ? "bg-red-300"
                      : step.status === "PROCESSING"
                      ? "bg-blue-300"
                      : "bg-gray-200"
                  }`}
                />
              )}
            </div>
            <div className="flex-1 pb-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-900">
                  {STEP_LABELS[step.stepType] ?? step.stepType}
                </span>
                <div className="flex items-center gap-2">
                  {getDuration(step) && (
                    <span className="text-xs text-gray-500">
                      {getDuration(step)}
                    </span>
                  )}
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                      step.status === "COMPLETED"
                        ? "bg-green-100 text-green-700"
                        : step.status === "FAILED"
                        ? "bg-red-100 text-red-700"
                        : step.status === "PROCESSING"
                        ? "bg-blue-100 text-blue-700"
                        : step.status === "SKIPPED"
                        ? "bg-gray-100 text-gray-500"
                        : "bg-gray-100 text-gray-500"
                    }`}
                  >
                    {step.status}
                  </span>
                </div>
              </div>

              {step.status === "FAILED" && step.errorMessage && (
                <p className="mt-1 text-xs text-red-600">{step.errorMessage}</p>
              )}

              {isFailedUnacknowledged && (
                <div className="mt-2 flex gap-2">
                  <button
                    onClick={() => onRetryStep(step.stepId)}
                    disabled={retryingStepId === step.stepId}
                    className="rounded-md bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
                  >
                    {retryingStepId === step.stepId ? "Retrying..." : "Retry this step"}
                  </button>
                  <button
                    onClick={() => onDismissStep(step.stepId)}
                    className="rounded-md border border-gray-300 px-3 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {isFailedAcknowledged && step.errorMessage && (
                <p className="mt-1 text-xs text-gray-500">
                  Dismissed: {step.errorMessage}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
