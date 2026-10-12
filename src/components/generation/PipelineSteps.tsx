import type { SSEStep, SSEStatus } from "../../hooks/useGenerationSSE";

interface Step {
  key: string;
  label: string;
}

const STEPS: Step[] = [
  { key: "research", label: "Research" },
  { key: "structure", label: "Structure" },
  { key: "layout", label: "Layout" },
  { key: "content", label: "Content" },
];

type StepState = "pending" | "active" | "complete" | "error";

function getStepState(
  stepKey: string,
  currentStep: SSEStep,
  status: SSEStatus
): StepState {
  const stepOrder = STEPS.map((s) => s.key);
  const currentIdx = currentStep ? stepOrder.indexOf(currentStep) : -1;
  const thisIdx = stepOrder.indexOf(stepKey);

  if (status === "FAILED" && currentStep === stepKey) return "error";
  if (currentIdx > thisIdx) return "complete";
  if (currentIdx === thisIdx) return "active";
  return "pending";
}

function StepIcon({ state }: { state: StepState }) {
  if (state === "complete") {
    return (
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-green-500 text-white text-sm font-bold">
        ✓
      </span>
    );
  }
  if (state === "active") {
    return (
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-500">
        <svg className="h-4 w-4 animate-spin text-white" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
        </svg>
      </span>
    );
  }
  if (state === "error") {
    return (
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-red-500 text-white text-sm font-bold">
        ✕
      </span>
    );
  }
  return (
    <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-gray-300 bg-white" />
  );
}

interface PipelineStepsProps {
  currentStep: SSEStep;
  pct: number;
  status: SSEStatus;
}

export function PipelineSteps({ currentStep, pct: _pct, status }: PipelineStepsProps) {
  return (
    <div className="flex items-center justify-between w-full">
      {STEPS.map((step, idx) => {
        const state = getStepState(step.key, currentStep, status);
        const isLast = idx === STEPS.length - 1;

        return (
          <div key={step.key} className="flex flex-1 items-center">
            <div className="flex flex-col items-center gap-1">
              <StepIcon state={state} />
              <span
                className={`text-xs font-medium ${
                  state === "complete"
                    ? "text-green-600"
                    : state === "active"
                    ? "text-blue-600"
                    : state === "error"
                    ? "text-red-600"
                    : "text-gray-400"
                }`}
              >
                {step.label}
              </span>
            </div>
            {!isLast && (
              <div
                className={`flex-1 h-0.5 mx-2 ${
                  getStepState(STEPS[idx + 1].key, currentStep, status) !== "pending" ||
                  state === "complete"
                    ? "bg-green-400"
                    : "bg-gray-200"
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
