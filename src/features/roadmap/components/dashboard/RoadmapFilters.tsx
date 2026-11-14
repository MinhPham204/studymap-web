import type { RoadmapCategory, RoadmapListSort } from "../../../../types/dto/roadmap.dto";

type RoadmapFiltersProps = {
  categories: RoadmapCategory[];
  categoryId: string;
  sort: RoadmapListSort | "";
  onCategory: (categoryId: string) => void;
  onSort: (sort: RoadmapListSort | "") => void;
};

const selectClass =
  "w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--foreground)] transition-colors focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20 sm:w-auto";

export default function RoadmapFilters({
  categories,
  categoryId,
  sort,
  onCategory,
  onSort,
}: RoadmapFiltersProps) {
  return (
    <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
      <select
        aria-label="Filter by topic"
        value={categoryId}
        onChange={(event) => onCategory(event.target.value)}
        className={selectClass}
      >
        <option value="">All topics</option>
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {category.name}
          </option>
        ))}
      </select>
      <select
        aria-label="Sort roadmaps"
        value={sort}
        onChange={(event) => onSort(event.target.value as RoadmapListSort | "")}
        className={selectClass}
      >
        <option value="">Default order</option>
        <option value="updated">Recently updated</option>
        <option value="name">Name A–Z</option>
      </select>
    </div>
  );
}
