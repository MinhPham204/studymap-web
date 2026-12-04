import { useState, useEffect, useRef } from "react";
import { HiOutlineSparkles } from "react-icons/hi2";
import { IoChevronDown, IoChevronUp, IoCloseSharp, IoRefreshOutline } from "react-icons/io5";
import { useNavigate } from "react-router-dom";
import { FaLightbulb, FaMagic } from "react-icons/fa";
import { JobStatusBadge } from "../../../components/generation/JobStatusBadge";
import StepTimeline from "../../../components/generation/StepTimeline";
import { TimeElapsed } from "../../../components/generation/TimeElapsed";
import { GenerationJobService } from "../../../service/generation.service";
import { RoadmapService } from "../../../service/roadmap.service";
import { AIService } from "../../../service/ai.service";
import { useGenerationHistory } from "../../../hooks/useGenerationHistory";
import { EAIMode, EAIScope } from "../../../types/dto/ai.dto";
import { GenerationJobStatus } from "../../../types/dto/generation.dto";
import type { GenerationJobResponse, JobStepDto } from "../../../types/dto/generation.dto";
import type { RoadmapCategory } from "../../../types/dto/roadmap.dto";
import { creditErrorMessage, isInsufficientCredits } from "../../ai-credit/ai-credit";
import { AiCostHint, InsufficientCreditsNotice } from "../../ai-credit/AiCreditNotices";

const STATUS_OPTIONS: { label: string; value: GenerationJobStatus | undefined }[] = [
  { label: "All", value: undefined },
  { label: "Pending", value: GenerationJobStatus.PENDING },
  { label: "Processing", value: GenerationJobStatus.PROCESSING },
  { label: "Completed", value: GenerationJobStatus.COMPLETED },
  { label: "Failed", value: GenerationJobStatus.FAILED },
];

const EXAMPLE_PROMPTS = [
  "Java Backend Developer from beginner to advanced",
  "React.js for beginners",
  "Machine Learning and AI",
  "DevOps and Cloud Computing",
  "Full-stack Web Development",
];

function AIGenerations() {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState<GenerationJobStatus | undefined>();
  const [expandedJobs, setExpandedJobs] = useState<Set<string>>(new Set());
  const [jobSteps, setJobSteps] = useState<Record<string, JobStepDto[]>>({});
  const [loadingSteps, setLoadingSteps] = useState<Set<string>>(new Set());

  // Inline generation form state
  const [showForm, setShowForm] = useState(false);
  const [topic, setTopic] = useState("");
  const [description, setDescription] = useState("");
  const [maxNodes, setMaxNodes] = useState(15);
  const [roadmapCategoryId, setRoadmapCategoryId] = useState("");
  const [roadmapCategories, setRoadmapCategories] = useState<RoadmapCategory[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitInsufficient, setSubmitInsufficient] = useState(false);

  const { jobs, loading, error, hasMore, loadMore, refresh } = useGenerationHistory({
    status: statusFilter,
  });

  // Fetch categories when form opens
  useEffect(() => {
    if (!showForm) return;
    RoadmapService.getRoadmapCategories()
      .then(res => setRoadmapCategories(res.result || []))
      .catch(() => {});
  }, [showForm]);

  const fetchSteps = async (jobId: string) => {
    setLoadingSteps(prev => new Set(prev).add(jobId));
    try {
      const response = await GenerationJobService.getJobStatus(jobId);
      const steps = response.result?.steps;
      if (steps) {
        setJobSteps(prev => ({ ...prev, [jobId]: steps }));
      }
  } catch (e) {
      console.error("Error fetching steps:", e);
    } finally {
      setLoadingSteps(prev => {
        const next = new Set(prev);
        next.delete(jobId);
        return next;
      });
    }
  };

  const toggleJobExpanded = (jobId: string) => {
    const newExpanded = new Set(expandedJobs);
    if (newExpanded.has(jobId)) {
      newExpanded.delete(jobId);
    } else {
      newExpanded.add(jobId);
      if (!jobSteps[jobId]) {
        fetchSteps(jobId);
      }
    }
    setExpandedJobs(newExpanded);
  };

  // Poll for step updates when a processing job is expanded
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const hasExpandedProcessing = Array.from(expandedJobs).some(jobId => {
      const job = jobs.find(j => j.jobId === jobId);
      return job && job.status.toUpperCase() === "PROCESSING";
    });

    if (hasExpandedProcessing && expandedJobs.size > 0) {
      pollingRef.current = setInterval(() => {
        expandedJobs.forEach(jobId => {
          const job = jobs.find(j => j.jobId === jobId);
          if (job && job.status.toUpperCase() === "PROCESSING") {
            fetchSteps(jobId);
          }
        });
      }, 5000);
    }

    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
    };
  }, [expandedJobs, jobs, jobSteps]);

  // Also poll job list when there are processing jobs
  useEffect(() => {
    const hasProcessingJob = jobs.some(job => job.status.toUpperCase() === "PROCESSING");
    if (!hasProcessingJob) return;

    const interval = setInterval(() => {
      refresh();
    }, 10000);

    return () => clearInterval(interval);
  }, [jobs, refresh]);

  const handleRetry = (retryTopic: string) => {
    setTopic(retryTopic);
    setDescription("");
    setMaxNodes(15);
    setRoadmapCategoryId("");
    setSubmitError(null);
    setShowForm(true);
  };

  const handleFormClose = () => {
    setShowForm(false);
    setTopic("");
    setDescription("");
    setMaxNodes(15);
    setRoadmapCategoryId("");
    setSubmitError(null);
    setSubmitInsufficient(false);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      setSubmitError("Please enter a topic for your roadmap");
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    setSubmitInsufficient(false);

    try {
      const response = await AIService.process({
        scope: EAIScope.ROADMAP,
        mode: EAIMode.GENERATE,
        userPrompt: `Generate roadmap with topic: ${topic}`,
        options: {
          topic: topic.trim(),
          description: description.trim(),
          maxNodes,
          roadmapCategoryId,
        },
      });

      const jobData = response.result?.data as GenerationJobResponse;
      if (!jobData?.jobId) throw new Error("No jobId returned");

      handleFormClose();
      navigate(`/roadmap/generation/${jobData.jobId}`);
    } catch (err) {
      console.error("Error submitting roadmap generation:", err);
      setSubmitError(creditErrorMessage(err) ?? "Request failed. Please try again.");
      setSubmitInsufficient(isInsufficientCredits(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExampleClick = (example: string) => {
    setTopic(example);
  };

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold text-ink-900">AI Generation History</h2>
          <p className="text-sm text-ink-500 mt-1">Track and manage your AI roadmap generations</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-ink-900 text-white text-sm font-semibold hover:bg-ink-700 transition-colors"
        >
          <HiOutlineSparkles className="w-4 h-4" />
          Generate New
        </button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 mb-6">
        <span className="text-sm font-medium text-ink-600">Status:</span>
        <div className="flex gap-1.5">
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.value ?? "all"}
              onClick={() => setStatusFilter(opt.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                statusFilter === opt.value
                  ? "bg-ink-900 text-white"
                  : "bg-ink-100 text-ink-600 hover:bg-ink-200"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <button
          onClick={refresh}
          disabled={loading}
          className="ml-auto flex items-center gap-1.5 text-sm text-ink-500 hover:text-ink-800 disabled:opacity-40 transition-colors"
        >
          <IoRefreshOutline className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="mb-4 rounded-xl bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Loading skeleton */}
      {loading && jobs.length === 0 && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-xl border border-ink-100 p-4 animate-pulse">
              <div className="flex items-center justify-between mb-3">
                <div className="h-4 w-48 bg-ink-100 rounded" />
                <div className="h-6 w-20 bg-ink-100 rounded-full" />
              </div>
              <div className="h-3 w-64 bg-ink-100 rounded mb-2" />
              <div className="h-3 w-32 bg-ink-100 rounded" />
            </div>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && jobs.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="w-14 h-14 rounded-2xl bg-purple-100 flex items-center justify-center mb-4">
            <HiOutlineSparkles className="w-7 h-7 text-purple-500" />
          </div>
          <p className="text-ink-700 font-semibold mb-1">No generations yet</p>
          <p className="text-sm text-ink-400 mb-5">Create your first AI-generated roadmap</p>
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-ink-900 text-white text-sm font-semibold hover:bg-ink-700 transition-colors"
          >
            <HiOutlineSparkles className="w-4 h-4" />
            Generate Roadmap
          </button>
        </div>
      )}

      {/* Job list */}
      {jobs.length > 0 && (
        <div className="space-y-3">
          {jobs.map((job) => {
            const isExpanded = expandedJobs.has(job.jobId);
            const steps = jobSteps[job.jobId] || [];
            const isLoadingSteps = loadingSteps.has(job.jobId);

            return (
            <div
              key={job.jobId}
              className="rounded-xl border border-ink-200 p-4 hover:border-ink-300 transition-colors"
            >
              <div className="flex items-start justify-between gap-4 mb-2">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-ink-900 truncate">{job.topic}</p>
                  {job.description && (
                    <p className="text-sm text-ink-500 mt-0.5 line-clamp-1">{job.description}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <JobStatusBadge status={job.status} size="sm" />
                  <button
                    onClick={() => toggleJobExpanded(job.jobId)}
                    className="flex items-center gap-1 text-xs text-ink-500 hover:text-ink-800 transition-colors"
                  >
                    {isLoadingSteps ? (
                      <span className="w-4 h-4 border-2 border-ink-300 border-t-ink-600 rounded-full animate-spin" />
                    ) : isExpanded ? (
                      <IoChevronUp className="w-4 h-4" />
                    ) : (
                      <IoChevronDown className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Meta */}
              <div className="flex items-center gap-4 text-xs text-ink-400 mb-3">
                <span>{new Date(job.createdAt).toLocaleDateString("en-US", {
                  day: "2-digit", month: "2-digit", year: "numeric",
                  hour: "2-digit", minute: "2-digit",
                })}</span>
                <span>·</span>
                <span>
                  <TimeElapsed startTime={job.createdAt} endTime={job.completedAt} />
                </span>
                {job.maxNodes && <span>· {job.maxNodes} nodes</span>}
              </div>

              {/* Progress bar for PROCESSING */}
              {job.status.toUpperCase() === "PROCESSING" && (
                <div className="mb-3">
                  <div className="flex justify-between text-xs text-ink-400 mb-1">
                    <span>Processing...</span>
                    <span>{job.progress}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-ink-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-purple-500 rounded-full transition-all duration-500 animate-pulse"
                      style={{ width: `${Math.max(job.progress, 5)}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Error info for FAILED */}
              {job.status.toUpperCase() === "FAILED" && job.errorMessage && (
                <div className="mb-3 rounded-lg bg-red-50 border border-red-100 px-3 py-2">
                  <p className="text-xs text-red-700">{job.errorMessage}</p>
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-2 flex-wrap">
                {job.status.toUpperCase() === "COMPLETED" && (
                  <button
                    onClick={() => navigate(`/roadmap/ai-prev/${job.jobId}`)}
                    className="text-xs px-3 py-1.5 rounded-lg bg-green-100 text-green-700 hover:bg-green-200 font-medium transition-colors"
                  >
                    View & Edit Roadmap
                  </button>
                )}
                {job.status.toUpperCase() === "PROCESSING" && (
                  <button
                    onClick={() => navigate(`/roadmap/generation/${job.jobId}`)}
                    className="text-xs px-3 py-1.5 rounded-lg bg-purple-100 text-purple-700 hover:bg-purple-200 font-medium transition-colors"
                  >
                    View Progress
                  </button>
                )}
                {job.status.toUpperCase() === "PENDING" && (
                  <button
                    onClick={() => navigate(`/roadmap/generation/${job.jobId}`)}
                    className="text-xs px-3 py-1.5 rounded-lg bg-yellow-100 text-yellow-700 hover:bg-yellow-200 font-medium transition-colors"
                  >
                    View Status
                  </button>
                )}
                {job.status.toUpperCase() === "FAILED" && (
                  <button
                    onClick={() => handleRetry(job.topic)}
                    className="text-xs px-3 py-1.5 rounded-lg bg-ink-900 text-white hover:bg-ink-700 font-medium transition-colors flex items-center gap-1"
                  >
                    <HiOutlineSparkles className="w-3 h-3" />
                    Retry
                  </button>
                )}
              </div>

              {/* Expandable Steps */}
              {isExpanded && (
                <div className="mt-4 pt-4 border-t border-ink-100">
                  <p className="text-xs font-semibold text-ink-600 mb-3">Step Details</p>
                  {steps.length > 0 ? (
                    <StepTimeline
                      steps={steps}
                      jobId={job.jobId}
                      onRetryStep={() => {}}
                      onDismissStep={() => {}}
                      retryingStepId={null}
                    />
                  ) : (
                    <p className="text-xs text-ink-400">No step information available.</p>
                  )}
                </div>
              )}
            </div>
            );
          })}
        </div>
      )}

      {/* Load more */}
      {hasMore && (
        <div className="flex justify-center mt-6">
          <button
            onClick={loadMore}
            disabled={loading}
            className="px-6 py-2.5 rounded-xl border border-ink-200 text-sm text-ink-600 font-medium hover:bg-ink-50 disabled:opacity-50 transition-colors"
          >
            {loading ? "Loading..." : "Load More"}
          </button>
        </div>
      )}

      {/* Inline Generation Form */}
      {showForm && (
        <>
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[119]"
            onClick={handleFormClose}
          />
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[120] w-full max-w-2xl">
            <div className="bg-white rounded-xl shadow-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-ink-100 flex items-center justify-between">
                <h2 className="text-ink-900 font-semibold text-base">Generate Roadmap with AI</h2>
                <button
                  type="button"
                  onClick={handleFormClose}
                  className="p-2 rounded-lg text-ink-400 hover:text-ink-700 hover:bg-ink-100 transition-colors"
                >
                  <IoCloseSharp className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleFormSubmit} className="p-6 space-y-5 max-h-[60vh] overflow-y-auto">
                <div>
                  <label className="flex items-center gap-2 text-sm font-semibold text-ink-700 mb-2">
                    <FaMagic className="w-4 h-4 text-blue-500" />
                    Roadmap Topic <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="e.g. Java Backend Developer, React.js, Machine Learning..."
                    className="w-full rounded-xl border-2 border-ink-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 px-4 py-3 text-sm outline-none transition-all"
                    disabled={isSubmitting}
                  />
                </div>

                <div>
                  <label className="flex items-center gap-2 text-sm font-semibold text-ink-700 mb-2">
                    <FaLightbulb className="w-4 h-4 text-amber-500" />
                    Detailed Description <span className="text-ink-400 text-xs">(optional)</span>
                  </label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe your learning goals, current skill level, or any special requirements..."
                    rows={3}
                    className="w-full rounded-xl border-2 border-ink-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 px-4 py-3 text-sm outline-none transition-all resize-none"
                    disabled={isSubmitting}
                  />
                </div>

                <div>
                  <label className="text-sm font-semibold text-ink-700 mb-2 block">
                    Category <span className="text-ink-400 text-xs">(optional)</span>
                  </label>
                  <select
                    value={roadmapCategoryId}
                    onChange={(e) => setRoadmapCategoryId(e.target.value)}
                    disabled={isSubmitting}
                    className="w-full rounded-xl border-2 border-ink-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 px-4 py-3 text-sm outline-none transition-all bg-white"
                  >
                    <option value="">Select a category (optional)</option>
                    {roadmapCategories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-sm font-semibold text-ink-700 mb-2 block">
                    Number of Nodes (5–30)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={30}
                    value={maxNodes}
                    onChange={(e) => setMaxNodes(Number(e.target.value))}
                    className="w-full rounded-xl border-2 border-ink-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 px-4 py-3 text-sm outline-none transition-all"
                    disabled={isSubmitting}
                  />
                </div>

                <div>
                  <label className="flex items-center gap-2 text-sm font-semibold text-ink-700 mb-3">
                    <FaLightbulb className="w-4 h-4 text-amber-500" />
                    Quick Suggestions
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {EXAMPLE_PROMPTS.map((example, index) => (
                      <button
                        key={index}
                        type="button"
                        onClick={() => handleExampleClick(example)}
                        disabled={isSubmitting}
                        className="px-3 py-2 text-xs bg-ink-100 hover:bg-blue-100 hover:text-blue-700 rounded-lg transition-colors border border-transparent hover:border-blue-200 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {example}
                      </button>
                    ))}
                  </div>
                </div>

              </form>

              {/* Outside the scrolling form so a refusal is visible right after pressing the button. */}
              {submitError && (
                submitInsufficient ? (
                  <InsufficientCreditsNotice message={submitError} className="mx-6 mb-4" />
                ) : (
                  <div role="alert" className="mx-6 mb-4 rounded-xl bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-700">
                    {submitError}
                  </div>
                )
              )}

              <div className="px-6 py-4 bg-ink-50 border-t border-ink-100 flex items-center justify-end gap-3">
                <AiCostHint operation="roadmap-generate" className="mr-auto" />
                <button
                  type="button"
                  onClick={handleFormClose}
                  disabled={isSubmitting}
                  className="px-5 py-2.5 rounded-xl text-ink-600 hover:bg-ink-200 transition-colors font-medium disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleFormSubmit}
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-xl border border-ink-900 text-ink-900 font-semibold hover:bg-ink-900 hover:text-white transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <>
                      <HiOutlineSparkles className="w-5 h-5" />
                      <span>Generate Roadmap</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default AIGenerations;
