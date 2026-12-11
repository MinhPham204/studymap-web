import type { ReactNode } from "react";
import { IoSearch } from "react-icons/io5";
import RoadmapItemSkeleton from "../roadmap-item/RoadmapItemSkeleton";
import RoadmapPagination from "./RoadmapPagination";
import { roadmapPanelId, roadmapTabId, type RoadmapTabId } from "./roadmap-tab-ids";
import DirectionalTabPanel from "../../../../components/Transitions/DirectionalTabPanel";

type Pagination = {
  page: number;
  totalPages: number;
  totalElements: number | null;
  onPage: (page: number) => void;
};

type RoadmapListSectionProps = {
  tab: RoadmapTabId;
  /** True when the page shows a tab bar for these lists; otherwise the list is a plain labelled section. */
  inTabs: boolean;
  title: string;
  subtitle: string;
  searchLabel: string;
  searchPlaceholder: string;
  searchValue: string;
  onSearch: (value: string) => void;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  isEmpty: boolean;
  emptyTitle: string;
  emptyHint: string;
  emptyAction?: ReactNode;
  /** Topic and sort controls shown next to the search box. */
  filters?: ReactNode;
  pagination: Pagination;
  skeletonVariant: "owned" | "shared";
  children: ReactNode;
};

export default function RoadmapListSection({
  tab,
  inTabs,
  title,
  subtitle,
  searchLabel,
  searchPlaceholder,
  searchValue,
  onSearch,
  isLoading,
  error,
  onRetry,
  isEmpty,
  emptyTitle,
  emptyHint,
  emptyAction,
  filters,
  pagination,
  skeletonVariant,
  children,
}: RoadmapListSectionProps) {
  const { page, totalPages, totalElements, onPage } = pagination;
  const showSkeleton = isLoading && isEmpty;

  const panel = (
    <section
      id={roadmapPanelId(tab)}
      role={inTabs ? "tabpanel" : "region"}
      aria-labelledby={inTabs ? roadmapTabId(tab) : `roadmap-heading-${tab}`}
      className="pt-8"
    >
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id={`roadmap-heading-${tab}`} className="text-2xl font-bold text-[var(--foreground)]">
            {title}
          </h2>
          <p className="mt-1 text-sm text-[var(--foreground-muted)]">{subtitle}</p>
        </div>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
          {filters}
          <label className="flex w-full items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 transition-colors focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/20 sm:w-72">
            <IoSearch className="h-4 w-4 shrink-0 text-[var(--foreground-subtle)]" aria-hidden="true" />
            <input
              type="search"
              aria-label={searchLabel}
              placeholder={searchPlaceholder}
              value={searchValue}
              onChange={(event) => onSearch(event.target.value)}
              className="w-full bg-transparent text-sm text-[var(--foreground)] placeholder:text-[var(--foreground-subtle)] focus:outline-none"
            />
          </label>
        </div>
      </div>

      {error && isEmpty ? (
        <div
          role="alert"
          className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-6 py-14 text-center"
        >
          <p className="text-lg font-bold text-[var(--foreground)]">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--foreground)] transition-colors hover:border-primary-500 hover:text-accent-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
          >
            Retry
          </button>
        </div>
      ) : showSkeleton ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2" aria-busy="true">
          {Array.from({ length: 4 }, (_, index) => (
            <RoadmapItemSkeleton key={`${tab}-skeleton-${index}`} variant={skeletonVariant} />
          ))}
        </div>
      ) : isEmpty ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] px-6 py-14 text-center">
          <p className="text-lg font-bold text-[var(--foreground)]">{emptyTitle}</p>
          <p className="mt-1 text-sm text-[var(--foreground-muted)]">{emptyHint}</p>
          {emptyAction ? <div className="mt-5">{emptyAction}</div> : null}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">{children}</div>

          <RoadmapPagination
            label={title}
            page={page}
            totalPages={totalPages}
            totalElements={totalElements}
            disabled={isLoading}
            onPage={onPage}
          />
        </>
      )}
    </section>
  );

  return inTabs ? <DirectionalTabPanel activeIndex={tab === "my" ? 0 : 1}>{panel}</DirectionalTabPanel> : panel;
}
