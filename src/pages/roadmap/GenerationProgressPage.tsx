import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { FaArrowLeft } from "react-icons/fa";
import { useGenerationSSE } from "../../hooks/useGenerationSSE";
import { GenerationJobService } from "../../service/generation.service";
import { ProgressBar } from "../../components/generation/ProgressBar";
import { JobStatusBadge } from "../../components/generation/JobStatusBadge";
import { TimeElapsed } from "../../components/generation/TimeElapsed";
import { Spinner } from "../../components/generation/Spinner";
import StepTimeline from "../../components/generation/StepTimeline";
import { setSteps } from "../../store/slices/generation/generationSlice";
import type { RootState, AppDispatch } from "../../store/store";
import { GenerationJobStatus } from "../../types/dto/generation.dto";
import { creditErrorMessage, isInsufficientCredits } from "../../features/ai-credit/ai-credit";
import { AiCostHint, InsufficientCreditsNotice } from "../../features/ai-credit/AiCreditNotices";

const MAX_RETRIES = 3;

export default function GenerationProgressPage() {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const { pct, status, data, error, loading, reconnect } = useGenerationSSE(jobId ?? null);
  const steps = useSelector((state: RootState) => state.generation.steps);

  const [retryCount, setRetryCount] = useState(0);
  const [retryError, setRetryError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [retryingStepId, setRetryingStepId] = useState<string | null>(null);
  // Kept apart from retryError so the retry button stays: the user can try again after adding credit.
  const [creditError, setCreditError] = useState<{ message: string; insufficient: boolean } | null>(null);
  const [jobCreatedAt] = useState(() => new Date().toISOString());
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const stepPollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Fetch steps immediately on mount so StepTimeline isn't empty while waiting for first poll
  useEffect(() => {
    if (!jobId) return;
    GenerationJobService.getJobStatus(jobId)
      .then((res) => { if (res.result?.steps) dispatch(setSteps(res.result.steps)); })
      .catch(() => {});
  }, [jobId, dispatch]);

  // Poll step details every 3s while processing so StepTimeline stays current
  useEffect(() => {
    if (!jobId) return;
    if (status === "COMPLETED" || status === "FAILED") {
      if (stepPollingRef.current) clearInterval(stepPollingRef.current);
      return;
    }
    stepPollingRef.current = setInterval(async () => {
      try {
        const response = await GenerationJobService.getJobStatus(jobId);
        if (response.result?.steps) dispatch(setSteps(response.result.steps));
      } catch { /* keep polling */ }
    }, 3000);
    return () => { if (stepPollingRef.current) clearInterval(stepPollingRef.current); };
  }, [jobId, status, dispatch]);

  // Auto-navigate to preview once complete (brief delay to show success state)
  useEffect(() => {
    if (status === "COMPLETED" && jobId) {
      const t = setTimeout(() => navigate(`/roadmap/ai-prev/${jobId}`), 1500);
      return () => clearTimeout(t);
    }
  }, [status, jobId, navigate]);

  if (!jobId) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Invalid Job ID</h1>
          <button
            onClick={() => navigate("/roadmap/generate")}
            className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
          >
            Back to Generate
          </button>
        </div>
      </div>
    );
  }

  if (loading && status === "CONNECTING") {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Spinner label="Connecting..." />
      </div>
    );
  }

  const handleRetry = async () => {
    if (retrying) return;
    setRetrying(true);
    setRetryError(null);
    setCreditError(null);
    try {
      await GenerationJobService.retryGeneration(jobId);
      setRetryCount((c) => c + 1);
      reconnect(jobId);
    } catch (err: unknown) {
      const creditMessage = creditErrorMessage(err);
      if (creditMessage) {
        setCreditError({ message: creditMessage, insufficient: isInsufficientCredits(err) });
        return;
      }
      const axiosErr = err as { response?: { status: number; data?: { code?: string } } };
      if (axiosErr.response?.status === 409) {
        setRetryError("Maximum retries reached — please generate a new roadmap.");
      } else {
        setRetryError("Retry failed. Please try again.");
      }
    } finally {
      setRetrying(false);
    }
  };

  const handleStepRetry = async (stepId: string) => {
    setRetryingStepId(stepId);
    setCreditError(null);
    try {
      await GenerationJobService.retryStep(jobId, stepId);
      reconnect(jobId);
    } catch (err: unknown) {
      const creditMessage = creditErrorMessage(err);
      const axiosErr = err as { response?: { status: number } };
      if (creditMessage) {
        setCreditError({ message: creditMessage, insufficient: isInsufficientCredits(err) });
      } else if (axiosErr.response?.status === 409) {
        setRetryError("Step cannot be retried.");
      } else {
        setRetryError("Retry failed. Please try again.");
      }
    } finally {
      setRetryingStepId(null);
    }
  };

  const handleDismissStep = async (stepId: string) => {
    try {
      await GenerationJobService.acknowledgeStep(jobId, stepId);
      const response = await GenerationJobService.getJobStatus(jobId);
      if (response.result) {
        dispatch(setSteps(response.result.steps ?? []));
      }
    } catch {
      setRetryError("Failed to dismiss step.");
    }
  };

  const isLive = status === "CONNECTING" || status === "PROCESSING";
  const isPolling = status === "POLLING";

  const displayStatus = status === "COMPLETED"
    ? GenerationJobStatus.COMPLETED
    : status === "FAILED"
    ? GenerationJobStatus.FAILED
    : GenerationJobStatus.PROCESSING;

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="mx-auto max-w-2xl">
        <div className="rounded-lg bg-white p-8 shadow-sm">
          <div className="mb-8 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => navigate("/dashboard")}
                className="flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
              >
                <FaArrowLeft className="w-4 h-4" />
                Back
              </button>
              <h1 className="text-3xl font-bold text-gray-900">Roadmap Generation</h1>
            </div>
            <div className="flex items-center gap-2">
              {(status === "CONNECTING" || status === "PROCESSING" || status === "POLLING") && (
                <button
                  onClick={() => setShowCancelDialog(true)}
                  className="rounded-lg border border-red-300 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
                >
                  Cancel
                </button>
              )}
              {isLive && (
                <span className="flex items-center gap-1 rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-blue-500 animate-pulse" />
                  Live
                </span>
              )}
              {isPolling && (
                <span className="flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
                  Polling
                </span>
              )}
              <JobStatusBadge status={displayStatus} size="lg" />
            </div>
          </div>

          <div className="mb-8 grid grid-cols-2 gap-4 bg-gray-50 rounded-lg p-4">
            <div>
              <p className="text-sm text-gray-600">Job ID</p>
              <p className="font-medium text-gray-900 text-sm truncate">{jobId}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Time Elapsed</p>
              <p className="font-medium text-gray-900">
                <TimeElapsed startTime={jobCreatedAt} endTime={status === "COMPLETED" || status === "FAILED" ? new Date().toISOString() : undefined} />
              </p>
            </div>
            {retryCount > 0 && (
              <div>
                <p className="text-sm text-gray-600">Attempt</p>
                <p className="font-medium text-gray-900">{retryCount + 1} of {MAX_RETRIES}</p>
              </div>
            )}
          </div>

          {(status === "CONNECTING" || status === "PROCESSING" || status === "POLLING") && (
            <div className="mb-8 space-y-6">
              <StepTimeline
                steps={steps}
                jobId={jobId}
                onRetryStep={handleStepRetry}
                onDismissStep={handleDismissStep}
                retryingStepId={retryingStepId}
              />
              <ProgressBar percentage={pct} label="Progress" showPercentage={true} />
              <p className="text-center text-gray-600 text-sm">
                Generating your personalized roadmap. This may take a few moments.
              </p>
            </div>
          )}

          {status === "COMPLETED" && data && (
            <div className="mb-8 space-y-6">
              <div className="rounded-lg bg-green-50 p-6 text-center">
                <p className="text-lg font-semibold text-green-800">✓ Roadmap Generated!</p>
                <p className="mt-2 text-green-700">Your roadmap is ready to view and customize.</p>
              </div>
              <div>
                <h3 className="font-medium text-gray-900 mb-2">Roadmap Details</h3>
                <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                  <p className="text-sm text-gray-600">
                    <span className="font-medium">Name:</span> {data.name}
                  </p>
                  <p className="text-sm text-gray-600">
                    <span className="font-medium">Nodes:</span> {data.nodes?.length ?? 0}
                  </p>
                  <p className="text-sm text-gray-600">
                    <span className="font-medium">Connections:</span> {data.edges?.length ?? 0}
                  </p>
                </div>
              </div>
            </div>
          )}

          {status === "FAILED" && (
            <div className="mb-8 space-y-4">
              <div className="rounded-lg bg-red-50 p-6">
                <p className="text-lg font-semibold text-red-800">✗ Generation Failed</p>
                {error && (
                  <p className="mt-2 text-red-700">
                    <span className="font-medium">Error:</span> {error}
                  </p>
                )}
              </div>

              <StepTimeline
                steps={steps}
                jobId={jobId}
                onRetryStep={handleStepRetry}
                onDismissStep={handleDismissStep}
                retryingStepId={retryingStepId}
              />

              {retryError && (
                <div className="rounded-lg bg-yellow-50 p-4 text-sm text-yellow-700">
                  {retryError}
                </div>
              )}

              {creditError && (
                creditError.insufficient ? (
                  <InsufficientCreditsNotice message={creditError.message} />
                ) : (
                  <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    {creditError.message}
                  </div>
                )
              )}

              {/* Retrying the generation or one of its steps is a new run and is billed like one. */}
              <AiCostHint operation="roadmap-generate" className="block text-center" />

              {retryCount < MAX_RETRIES && !retryError && (
                <button
                  onClick={handleRetry}
                  disabled={retrying}
                  className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-center font-medium text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
                >
                  {retrying ? "Retrying..." : "Retry Generation"}
                </button>
              )}

              {(retryCount >= MAX_RETRIES || retryError?.includes("Maximum")) && (
                <div className="rounded-lg bg-gray-50 p-4 text-center text-sm text-gray-600">
                  Maximum retries reached — please generate a new roadmap.
                  <button
                    onClick={() => navigate("/roadmap/generate")}
                    className="mt-3 block w-full rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 transition-colors"
                  >
                    Generate New
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col gap-3 pt-4 border-t border-gray-200">
            {status === "COMPLETED" && data && (
              <button
                onClick={() => navigate(`/roadmap/ai-prev/${jobId}`)}
                className="rounded-lg bg-blue-600 px-4 py-2.5 text-center font-medium text-white hover:bg-blue-700 transition-colors"
              >
                View Roadmap
              </button>
            )}

            <button
              onClick={() => navigate("/roadmap/generation/history")}
              className="rounded-lg border border-gray-300 px-4 py-2.5 text-center font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              View History
            </button>
          </div>
        </div>
      </div>

      {/* Cancel Confirmation Dialog */}
      {showCancelDialog && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center px-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden">
            <div className="px-6 pt-6 pb-4">
              <h3 className="text-base font-bold text-gray-900 mb-2">Cancel Generation?</h3>
              <p className="text-sm text-gray-500 leading-relaxed">
                The roadmap is still being generated in the background. If you leave, you can
                find it later in your generation history.
              </p>
            </div>
            <div className="px-6 pb-6 flex gap-3">
              <button
                onClick={() => setShowCancelDialog(false)}
                className="flex-1 px-4 py-2.5 rounded-xl border-2 border-gray-200 text-gray-700 font-semibold hover:bg-gray-50 transition-colors text-sm"
              >
                Keep Waiting
              </button>
              <button
                onClick={() => navigate("/dashboard")}
                className="flex-1 px-4 py-2.5 rounded-xl bg-red-600 text-white font-semibold hover:bg-red-700 transition-colors text-sm"
              >
                Leave
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
