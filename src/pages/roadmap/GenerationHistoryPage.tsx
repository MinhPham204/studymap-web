import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { useGenerationHistory } from "../../hooks/useGenerationHistory";
import { JobStatusBadge } from "../../components/generation/JobStatusBadge";
import { TimeElapsed } from "../../components/generation/TimeElapsed";
import { Spinner } from "../../components/generation/Spinner";
import { GenerationJobStatus } from "../../types/dto/generation.dto";

const STATUS_OPTIONS = [
  { label: "All Status", value: undefined },
  { label: "Pending", value: GenerationJobStatus.PENDING },
  { label: "Processing", value: GenerationJobStatus.PROCESSING },
  { label: "Completed", value: GenerationJobStatus.COMPLETED },
  { label: "Failed", value: GenerationJobStatus.FAILED },
];

export default function GenerationHistoryPage() {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState<GenerationJobStatus | undefined>();
  const { jobs, loading, error, hasMore, loadMore, refresh } = useGenerationHistory({
    status: statusFilter,
  });

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="mx-auto max-w-4xl">
        <div className="rounded-lg bg-white p-8 shadow-sm">
          {/* Header */}
          <div className="mb-8 flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Generation History</h1>
              <p className="mt-1 text-gray-600">View and manage your roadmap generations</p>
            </div>
            <button
              onClick={() => navigate("/account/ai-generations")}
              className="rounded-lg bg-blue-600 px-4 py-2.5 text-white font-medium hover:bg-blue-700 transition-colors"
            >
              + Generate New
            </button>
          </div>

          {/* Filters */}
          <div className="mb-6 flex items-center gap-4">
            <label htmlFor="status-filter" className="text-sm font-medium text-gray-700">
              Status:
            </label>
            <select
              id="status-filter"
              value={statusFilter || ""}
              onChange={(e) => setStatusFilter(e.target.value as GenerationJobStatus | undefined)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value || "all"} value={opt.value || ""}>
                  {opt.label}
                </option>
              ))}
            </select>
            <button
              onClick={refresh}
              disabled={loading}
              className="text-sm text-blue-600 hover:text-blue-700 disabled:opacity-50 font-medium transition-colors"
            >
              {loading ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          {/* Error Display */}
          {error && (
            <div className="mb-6 rounded-lg bg-red-50 p-4 text-sm text-red-700">
              <p className="font-medium">Error loading history</p>
              <p className="mt-1">{error}</p>
            </div>
          )}

          {/* Loading State */}
          {loading && jobs.length === 0 && (
            <div className="flex items-center justify-center py-12">
              <Spinner label="Loading history..." />
            </div>
          )}

          {/* Empty State */}
          {!loading && jobs.length === 0 && (
            <div className="text-center py-12">
              <p className="text-gray-600 mb-4">No generations found</p>
              <button
                onClick={() => navigate("/account/ai-generations")}
                className="rounded-lg bg-blue-600 px-4 py-2 text-white font-medium hover:bg-blue-700 transition-colors"
              >
                Create Your First Roadmap
              </button>
            </div>
          )}

          {/* Jobs List */}
          {jobs.length > 0 && (
            <div className="space-y-4 mb-6">
              {jobs.map((job) => (
                <div key={job.jobId} className="rounded-lg border border-gray-200 p-4 hover:border-gray-300 transition-colors">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <h3 className="font-medium text-gray-900">{job.topic}</h3>
                      {job.description && (
                        <p className="mt-1 text-sm text-gray-600 line-clamp-2">
                          {job.description}
                        </p>
                      )}
                    </div>
                    <JobStatusBadge status={job.status} size="sm" />
                  </div>

                  <div className="grid grid-cols-2 gap-4 text-sm text-gray-600 mb-4">
                    <div>
                      <span className="font-medium">Created:</span> {new Date(job.createdAt).toLocaleString()}
                    </div>
                    <div>
                      <span className="font-medium">Elapsed:</span>{" "}
                      <TimeElapsed startTime={job.createdAt} endTime={job.completedAt || undefined} />
                    </div>
                  </div>

                  {job.status === GenerationJobStatus.PROCESSING && (
                    <div className="mb-4">
                      <div className="h-2 w-full bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-500 transition-all duration-500"
                          style={{ width: `${job.progress}%` }}
                        />
                      </div>
                      <p className="mt-1 text-xs text-gray-600">{job.progress}% complete</p>
                    </div>
                  )}

                  {job.status === GenerationJobStatus.FAILED && job.errorMessage && (
                    <div className="mb-4 rounded-lg bg-red-50 p-3">
                      <p className="text-xs text-red-700">{job.errorMessage}</p>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex gap-2 flex-wrap">
                    {job.status === GenerationJobStatus.COMPLETED && (
                      <button
                        onClick={() => navigate(`/roadmap/ai-prev/${job.jobId}`)}
                        className="text-sm rounded-lg bg-blue-100 text-blue-700 px-3 py-1.5 hover:bg-blue-200 transition-colors font-medium"
                      >
                        View
                      </button>
                    )}

                    {job.status === GenerationJobStatus.PROCESSING && (
                      <button
                        onClick={() => navigate(`/roadmap/generation/${job.jobId}`)}
                        className="text-sm rounded-lg bg-blue-100 text-blue-700 px-3 py-1.5 hover:bg-blue-200 transition-colors font-medium"
                      >
                        View Progress
                      </button>
                    )}

                    {job.status === GenerationJobStatus.FAILED && (
                      <button
                        onClick={() => navigate("/account/ai-generations")}
                        className="text-sm rounded-lg bg-orange-100 text-orange-700 px-3 py-1.5 hover:bg-orange-200 transition-colors font-medium"
                      >
                        Retry
                      </button>
                    )}

                    {job.status === GenerationJobStatus.PENDING && (
                      <button
                        onClick={() => navigate(`/roadmap/generation/${job.jobId}`)}
                        className="text-sm rounded-lg bg-yellow-100 text-yellow-700 px-3 py-1.5 hover:bg-yellow-200 transition-colors font-medium"
                      >
                        View Status
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Load More Button */}
          {hasMore && (
            <div className="text-center pt-4">
              <button
                onClick={loadMore}
                disabled={loading}
                className="rounded-lg border border-gray-300 px-6 py-2 text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-50 transition-colors"
              >
                {loading ? "Loading..." : "Load More"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
