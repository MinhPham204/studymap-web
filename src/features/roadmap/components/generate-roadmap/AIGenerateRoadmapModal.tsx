import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { FaLightbulb, FaMagic } from "react-icons/fa";
import { HiOutlineSparkles } from "react-icons/hi2";
import { IoCloseSharp, IoSparkles } from "react-icons/io5";
import FloatingSelect from "../../../../components/FloatingSelect/FloatingSelect";
import { GenerationJobService } from "../../../../service/generation.service";
import { RoadmapService } from "../../../../service/roadmap.service";
import type { RoadmapCategory } from "../../../../types/dto/roadmap.dto";
import { AIService } from "../../../../service/ai.service";
import { EAIMode, EAIScope } from "../../../../types/dto/ai.dto";
import type { GenerationJobResponse } from "../../../../types/dto/generation.dto";
import { creditErrorMessage, isInsufficientCredits } from "../../../ai-credit/ai-credit";
import { AiCostHint, InsufficientCreditsNotice } from "../../../ai-credit/AiCreditNotices";

interface AIGenerateRoadmapModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTopic?: string;
}

interface GenerateRoadmapFormData {
  topic: string;
  description: string;
  maxNodes: number;
  roadmapCategoryId: string;
}

type ModalView = "form" | "progress";

const EXAMPLE_PROMPTS = [
  "Java Backend Developer from beginner to advanced",
  "React.js for beginners",
  "Machine Learning and AI",
  "DevOps and Cloud Computing",
  "Full-stack Web Development",
];

const STATUS_LABELS: Record<string, string> = {
  PENDING: "Queued for processing...",
  PROCESSING: "AI is generating your roadmap...",
  COMPLETED: "Complete! Redirecting...",
  FAILED: "Roadmap generation failed",
};

const POLL_INTERVAL_MS = 3000;

function AIGenerateRoadmapModal({ isOpen, onClose, defaultTopic = "" }: AIGenerateRoadmapModalProps) {
  const navigate = useNavigate();
  const [roadmapCategories, setRoadmapCategories] = useState<RoadmapCategory[]>([]);
  const [view, setView] = useState<ModalView>("form");
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<string>("PENDING");
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Refusal shown in the form itself; the typed topic and options stay as they were.
  const [submitError, setSubmitError] = useState<{ message: string; insufficient: boolean } | null>(null);
  const [topic, setTopic] = useState("");
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<GenerateRoadmapFormData>({
    defaultValues: { topic: defaultTopic, description: "", maxNodes: 15, roadmapCategoryId: "" },
  });

  const stopPolling = () => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  };

  const resetModal = () => {
    setView("form");
    setJobId(null);
    setJobStatus("PENDING");
    setProgress(0);
    setErrorMessage(null);
    setSubmitError(null);
    reset();
  };

  const handleClose = () => {
    stopPolling();
    const currentJobId = jobId;
    const currentStatus = jobStatus;
    resetModal();
    onClose();
    if (currentJobId && currentStatus !== "FAILED" && currentStatus !== "COMPLETED") {
      navigate(`/roadmap/generation/${currentJobId}`);
    }
  };

  const handleRetry = () => {
    stopPolling();
    resetModal();
  };

  useEffect(() => {
    if (!jobId || view !== "progress") return;

    const poll = async () => {
      try {
        const response = await GenerationJobService.getJobStatus(jobId);
        const job = response.result;
        if (!job) return;

        setJobStatus(job.status);
        setProgress(job.progress ?? 0);

        if (job.status === "COMPLETED") {
          stopPolling();
          resetModal();
          onClose();
          navigate(`/roadmap/ai-prev/${jobId}`);
        } else if (job.status === "FAILED") {
          stopPolling();
          setErrorMessage(job.errorMessage ?? "Roadmap generation failed. Please try again.");
        }
      } catch {
        // network hiccup — keep polling
      }
    };

    poll();
    pollingRef.current = setInterval(poll, POLL_INTERVAL_MS);

    return () => stopPolling();
  }, [jobId, view]);

  useEffect(() => {
    if (!isOpen) stopPolling();
  }, [isOpen]);

  const onSubmit = async (data: GenerateRoadmapFormData) => {
    setSubmitError(null);
    try {
      setTopic(data.topic.trim());
      const response = await AIService.process({
        scope: EAIScope.ROADMAP,
        mode: EAIMode.GENERATE,
        userPrompt: `Generate roadmap with topic: ${data.topic}`,
        options: {
          topic: data.topic.trim(),
          description: data.description.trim(),
          maxNodes: data.maxNodes,
          roadmapCategoryId: data.roadmapCategoryId,
        },
      });

      const jobData = response.result?.data as GenerationJobResponse;
      if (!jobData?.jobId) throw new Error("No jobId returned from server");

      setJobId(jobData.jobId);
      setView("progress");
    } catch (err) {
      console.error("Error submitting roadmap generation:", err);
      setErrorMessage("Request failed. Please try again.");
      setSubmitError({
        message: creditErrorMessage(err) ?? "Request failed. Please try again.",
        insufficient: isInsufficientCredits(err),
      });
    }
  };

  const handleExampleClick = (example: string) => {
    setValue("topic", example);
  };

  useEffect(() => {
    if (!isOpen) return;
    const getRoadmapCategories = async () => {
      try {
        const response = await RoadmapService.getRoadmapCategories();
        setRoadmapCategories(response.result || []);
      } catch (error) {
        console.error("Error fetching roadmap categories:", error);
      }
    };
    getRoadmapCategories();
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[119]"
        onClick={view === "form" ? handleClose : undefined}
      />

      {/* Modal */}
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[120] w-full max-w-2xl">
        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
          {/* Header */}
          <div className="px-6 py-4 border-b border-ink-100 flex items-center justify-between">
            <h2 className="text-ink-900 font-semibold text-base">
              {view === "form" ? "Generate Roadmap with AI" : "Generating Roadmap..."}
            </h2>
            <button
              type="button"
              onClick={handleClose}
              className="p-2 rounded-lg text-ink-400 hover:text-ink-700 hover:bg-ink-100 transition-colors"
            >
              <IoCloseSharp className="w-5 h-5" />
            </button>
          </div>

          {view === "form" ? (
            <>
              {/* Form */}
              <form
                id="roadmap-form"
                onSubmit={handleSubmit(onSubmit)}
                className="p-6 space-y-5 max-h-[60vh] overflow-y-auto"
              >
                <div>
                  <label className="flex items-center gap-2 text-sm font-semibold text-ink-700 mb-2">
                    <FaMagic className="w-4 h-4 text-blue-500" />
                    Roadmap Topic <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    {...register("topic", {
                      required: "Please enter a topic for your roadmap",
                      validate: (value) =>
                        value.trim().length > 0 || "Please enter a topic for your roadmap",
                    })}
                    placeholder="e.g. Java Backend Developer, React.js, Machine Learning..."
                    className={`w-full rounded-xl border-2 px-4 py-3 text-sm focus:ring-4 outline-none transition-all ${
                      errors.topic
                        ? "border-red-300 focus:border-red-500 focus:ring-red-100"
                        : "border-ink-200 focus:border-blue-500 focus:ring-blue-100"
                    }`}
                    disabled={isSubmitting}
                  />
                  {errors.topic && (
                    <p className="mt-2 text-sm text-red-500 flex items-center gap-1">
                      <span>⚠️</span> {errors.topic.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="flex items-center gap-2 text-sm font-semibold text-ink-700 mb-2">
                    <FaLightbulb className="w-4 h-4 text-amber-500" />
                    Detailed Description{" "}
                    <span className="text-ink-400 text-xs">(optional)</span>
                  </label>
                  <textarea
                    {...register("description")}
                    placeholder="Describe your learning goals, current skill level, or any special requirements..."
                    rows={3}
                    className="w-full rounded-xl border-2 border-ink-200 px-4 py-3 text-sm focus:ring-4 focus:border-blue-500 focus:ring-blue-100 outline-none transition-all resize-none"
                    disabled={isSubmitting}
                  />
                </div>

                <FloatingSelect
                  id="roadmapCategoryId"
                  label="Category"
                  placeholder="Select a category (optional)"
                  theme="light"
                  control={control}
                  options={roadmapCategories.map((category) => ({
                    label: category.name,
                    value: category.id,
                  }))}
                />

                <div>
                  <label className="text-sm font-semibold text-ink-700 mb-2 block">
                    Number of Nodes (5–30)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={30}
                    {...register("maxNodes", {
                      required: true,
                      min: 5,
                      max: 30,
                      valueAsNumber: true,
                    })}
                    className="w-full rounded-xl border-2 border-ink-200 px-4 py-3 text-sm focus:ring-4 focus:border-blue-500 focus:ring-blue-100 outline-none transition-all"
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

                <div className="bg-blue-50 rounded-xl p-4 border border-blue-100">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-ink-900 flex items-center justify-center flex-shrink-0">
                      <IoSparkles className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-blue-900">
                        Tips for a better roadmap
                      </p>
                      <ul className="text-xs text-blue-700 mt-1 space-y-1">
                        <li>• Enter a clear and specific topic</li>
                        <li>• Choose a difficulty level that matches your current skill</li>
                        <li>• 10–20 nodes is recommended for easy navigation</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </form>

              {submitError && (
                submitError.insufficient ? (
                  <InsufficientCreditsNotice message={submitError.message} className="mx-6 mb-4" />
                ) : (
                  <div role="alert" className="mx-6 mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    {submitError.message}
                  </div>
                )
              )}

              {/* Footer */}
              <div className="px-6 py-4 bg-ink-50 border-t border-ink-100 flex items-center justify-end gap-3">
                <AiCostHint operation="roadmap-generate" className="mr-auto" />
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={isSubmitting}
                  className="px-5 py-2.5 rounded-xl text-ink-600 hover:bg-ink-200 transition-colors font-medium disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="roadmap-form"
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
            </>
          ) : (
            /* Progress view */
            <div className="p-8 flex flex-col items-center gap-6">
              {/* Icon */}
              <div
                className={`w-16 h-16 rounded-2xl flex items-center justify-center ${
                  jobStatus === "FAILED" ? "bg-red-100" : "bg-blue-100"
                }`}
              >
                {jobStatus === "FAILED" ? (
                  <span className="text-2xl">❌</span>
                ) : jobStatus === "COMPLETED" ? (
                  <span className="text-2xl">✅</span>
                ) : (
                  <IoSparkles className="w-8 h-8 text-blue-600 animate-pulse" />
                )}
              </div>

              {/* Topic */}
              <div className="text-center">
                <p className="text-xs text-ink-400 mb-1">Generating roadmap for</p>
                <p className="text-base font-semibold text-ink-900">{topic}</p>
              </div>

              {/* Status label */}
              <p
                className={`text-sm font-medium ${
                  jobStatus === "FAILED" ? "text-red-600" : "text-blue-700"
                }`}
              >
                {STATUS_LABELS[jobStatus] ?? "Processing..."}
              </p>

              {/* Progress bar */}
              {jobStatus !== "FAILED" && (
                <div className="w-full">
                  <div className="flex justify-between text-xs text-ink-400 mb-2">
                    <span>Progress</span>
                    <span>{progress}%</span>
                  </div>
                  <div className="w-full h-2.5 bg-ink-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${
                        jobStatus === "COMPLETED"
                          ? "bg-green-500"
                          : "bg-blue-500"
                      } ${
                        jobStatus === "PROCESSING" && progress < 90
                          ? "animate-pulse"
                          : ""
                      }`}
                      style={{ width: `${Math.max(progress, jobStatus === "PROCESSING" ? 5 : 0)}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Error message */}
              {jobStatus === "FAILED" && errorMessage && (
                <div className="w-full bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
                  {errorMessage}
                </div>
              )}

              {/* Info */}
              {jobStatus !== "FAILED" && jobStatus !== "COMPLETED" && (
                <p className="text-xs text-ink-400 text-center">
                  Roadmap generation may take 1–3 minutes.
                  <br />
                  You can close this modal — progress will continue in the background.
                </p>
              )}

              {/* Actions */}
              <div className="flex gap-3">
                {jobStatus === "FAILED" && (
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="px-5 py-2.5 rounded-xl border border-ink-900 text-ink-900 font-semibold hover:bg-ink-900 hover:text-white transition-all flex items-center gap-2"
                  >
                    <HiOutlineSparkles className="w-4 h-4" />
                    Try Again
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-5 py-2.5 rounded-xl text-ink-600 hover:bg-ink-200 transition-colors font-medium"
                >
                  {jobStatus === "FAILED" ? "Close" : "Close (keep progress)"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export default AIGenerateRoadmapModal;
