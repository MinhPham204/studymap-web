import { useNavigate } from "react-router-dom";
import { useGenerationForm } from "../../hooks/useGenerationForm";

const DIFFICULTY_OPTIONS = [
  { label: "Beginner", value: "BEGINNER" },
  { label: "Intermediate", value: "INTERMEDIATE" },
  { label: "Advanced", value: "ADVANCED" },
];

export default function GenerateRoadmapPage() {
  const navigate = useNavigate();
  const {
    formData,
    loading,
    error,
    updateField,
    handleSubmit,
    isValid,
  } = useGenerationForm({
    onSuccess: (jobId) => {
      navigate(`/roadmap/generation/${jobId}`);
    },
  });

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="mx-auto max-w-2xl">
        <div className="rounded-lg bg-white p-8 shadow-sm">
          <h1 className="mb-2 text-3xl font-bold text-gray-900">
            Generate Roadmap
          </h1>
          <p className="mb-8 text-gray-600">
            Create a personalized learning roadmap using AI. Fill in the details below to get started.
          </p>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Topic */}
            <div>
              <label
                htmlFor="topic"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Topic <span className="text-red-500">*</span>
              </label>
              <input
                id="topic"
                type="text"
                placeholder="e.g., React Developer, Python Backend Developer"
                value={formData.topic}
                onChange={(e) => updateField("topic", e.target.value)}
                maxLength={200}
                className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <p className="mt-1 text-xs text-gray-500">
                {formData.topic.length}/200 characters
              </p>
            </div>

            {/* Description */}
            <div>
              <label
                htmlFor="description"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Description <span className="text-gray-400">(optional)</span>
              </label>
              <textarea
                id="description"
                placeholder="e.g., I want to become a React expert with focus on performance optimization..."
                value={formData.description || ""}
                onChange={(e) => updateField("description", e.target.value)}
                maxLength={1000}
                rows={4}
                className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <p className="mt-1 text-xs text-gray-500">
                {(formData.description || "").length}/1000 characters
              </p>
            </div>

            {/* Max Nodes */}
            <div>
              <label
                htmlFor="maxNodes"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Max Nodes
              </label>
              <input
                id="maxNodes"
                type="number"
                min="5"
                max="50"
                value={formData.maxNodes || 15}
                onChange={(e) => updateField("maxNodes", parseInt(e.target.value))}
                className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <p className="mt-1 text-xs text-gray-500">Between 5 and 50</p>
            </div>

            {/* Difficulty */}
            <div>
              <label
                htmlFor="difficulty"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Difficulty
              </label>
              <select
                id="difficulty"
                value={formData.difficulty || "INTERMEDIATE"}
                onChange={(e) => updateField("difficulty", e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                {DIFFICULTY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Error Message */}
            {error && (
              <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
                {error}
              </div>
            )}

            {/* Submit Buttons */}
            <div className="flex gap-4 pt-4">
              <button
                type="submit"
                disabled={!isValid || loading}
                className="flex-1 rounded-lg bg-blue-600 px-4 py-2.5 text-center font-medium text-white hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? "Submitting..." : "Generate Roadmap"}
              </button>
              <button
                type="button"
                onClick={() => window.history.back()}
                className="rounded-lg border border-gray-300 px-6 py-2.5 font-medium text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
