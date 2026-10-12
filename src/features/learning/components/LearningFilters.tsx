import { FaSearch, FaSlidersH, FaTimes } from "react-icons/fa";
import ComboBox from "../../../components/ComboBox/ComboBox";
import { USER_ROLES } from "../../../constants/app-config";

type TimeFilter = "all" | "upcoming" | "ongoing" | "ended";

interface LearningFiltersProps {
  userRole: "STUDENT" | "TEACHER";
  searchTerm: string;
  onSearchTermChange: (value: string) => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  roadmapFilter: string;
  onRoadmapFilterChange: (value: string) => void;
  timeFilter: TimeFilter;
  onTimeFilterChange: (value: TimeFilter) => void;
  roadmapOptions: { id: string; name: string }[];
  loadMoreRoadmaps: () => void;
  hasMoreRoadmaps: boolean;
  isRoadmapsLoading: boolean;
  activeFilterLabels: string[];
  resultCount: number;
  onClearFilters: () => void;
}

export default function LearningFilters({
  userRole,
  searchTerm,
  onSearchTermChange,
  statusFilter,
  onStatusFilterChange,
  roadmapFilter,
  onRoadmapFilterChange,
  timeFilter,
  onTimeFilterChange,
  roadmapOptions,
  loadMoreRoadmaps,
  hasMoreRoadmaps,
  isRoadmapsLoading,
  activeFilterLabels,
  resultCount,
  onClearFilters,
}: LearningFiltersProps) {
  const hasActiveFilters = activeFilterLabels.length > 0;

  return (
    <div className="mt-8 rounded-3xl border border-ink-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="animate-fade-in-up">
          <div className="flex items-center gap-2 text-sm font-medium text-ink-700">
            <FaSlidersH className="text-ink-400" />
            Refine quizzes
          </div>
          <p className="mt-1 text-sm text-ink-500">
            Showing {resultCount} quiz{resultCount === 1 ? "" : "zes"}
          </p>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="animate-fade-in-up inline-flex items-center gap-2 self-start rounded-full border border-ink-200 px-3 py-1.5 text-sm font-medium text-ink-600 transition hover:border-ink-300 hover:bg-ink-50"
          >
            <FaTimes className="text-xs" />
            Clear filters
          </button>
        )}
      </div>

      <div className="mt-5 flex flex-col gap-3 lg:flex-row">
        <div className="animate-fade-in-up relative flex-1">
          <input
            className="w-full rounded-2xl border border-ink-300 bg-ink-50 py-3 pl-11 pr-4 text-sm text-ink-900 outline-none transition focus:border-primary-500 focus:bg-white focus:ring-4 focus:ring-primary-100"
            placeholder="Search by title or description"
            value={searchTerm}
            onChange={(e) => onSearchTermChange(e.target.value)}
          />
          <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-400" />
        </div>

        <div className="animate-fade-in-up grid flex-1 grid-cols-1 gap-3 md:grid-cols-3">
          {userRole === USER_ROLES.TEACHER ? (
            <select
              className="w-full rounded-2xl border border-ink-300 bg-white px-4 py-3 text-sm text-ink-800 outline-none transition focus:border-primary-500 focus:ring-4 focus:ring-primary-100"
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value)}
            >
              <option value="all">All visibility</option>
              <option value="visible">Visible</option>
              <option value="hidden">Hidden</option>
            </select>
          ) : (
            <div className="hidden md:block" />
          )}

          <ComboBox
            options={[{ id: "all", name: "All roadmaps" }, ...roadmapOptions]}
            value={roadmapFilter}
            onChange={onRoadmapFilterChange}
            placeholder="All roadmaps"
            loadMoreOptions={loadMoreRoadmaps}
            hasMore={hasMoreRoadmaps}
            isLoading={isRoadmapsLoading}
          />

          <select
            className="w-full rounded-2xl border border-ink-300 bg-white px-4 py-3 text-sm text-ink-800 outline-none transition focus:border-primary-500 focus:ring-4 focus:ring-primary-100"
            value={timeFilter}
            onChange={(e) => onTimeFilterChange(e.target.value as TimeFilter)}
          >
            <option value="all">All timing</option>
            <option value="upcoming">Upcoming</option>
            <option value="ongoing">Ongoing</option>
            <option value="ended">Ended</option>
          </select>
        </div>
      </div>

      {hasActiveFilters && (
        <div className="mt-4 flex flex-wrap gap-2">
          {activeFilterLabels.map((label) => (
            <span
              key={label}
              className="rounded-full bg-ink-100 px-3 py-1 text-xs font-medium text-ink-700"
            >
              {label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
