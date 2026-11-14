import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { IoSearch } from "react-icons/io5";
import { MOCK_COMMUNITY_OWNERS_BY_ID } from "../data/mock-community-roadmaps";
import CommunityRoadmapPreviewModal from "../features/community/components/CommunityRoadmapPreviewModal";
import {
  convertToEdges,
  convertToTopics,
} from "../features/roadmap/utils/convert-data";
import RoadmapItem from "../features/roadmap/components/roadmap-item/RoadmapItem";
import RoadmapItemSkeleton from "../features/roadmap/components/roadmap-item/RoadmapItemSkeleton";
import RoadmapFilters from "../features/roadmap/components/dashboard/RoadmapFilters";
import { useRoadmapCategories } from "../features/roadmap/hooks/useRoadmapCategories";
import { RoadmapService } from "../service/roadmap.service";
import { userService } from "../service/user.service";
import type { RoadmapListSort, RoadmapResponse } from "../types/dto/roadmap.dto";
import type { UserEmailResponse } from "../types/dto/user.dto";

const PAGE_SIZE = 12;

/** Highlighted roadmap: most starred, ties keep the API order. */
const pickFeatured = (items: RoadmapResponse[]) =>
  items.reduce<RoadmapResponse | null>(
    (best, item) => (best === null || (item.totalStar ?? 0) > (best.totalStar ?? 0) ? item : best),
    null,
  );

export default function PublicRoadmaps() {
  const [roadmaps, setRoadmaps] = useState<RoadmapResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const [featuredId, setFeaturedId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [sort, setSort] = useState<RoadmapListSort | "">("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState<number | null>(null);
  const categories = useRoadmapCategories();
  const [emails, setEmails] = useState<
    Record<string, UserEmailResponse | null>
  >({});
  const [previewRoadmap, setPreviewRoadmap] = useState<RoadmapResponse | null>(
    null,
  );
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const ownerCacheRef = useRef<Record<string, UserEmailResponse | null>>({});
  // fetch emails for a list of roadmaps (N + 1 problem)
  const fetchEmailsForRoadmaps = useCallback(
    async (roadmaps: RoadmapResponse[]) => {
      try {
        const missingOwnerIds = Array.from(
          new Set(
            roadmaps
              .map((roadmap) => roadmap.ownerId)
              .filter(
                (ownerId) =>
                  ownerId &&
                  !Object.prototype.hasOwnProperty.call(
                    ownerCacheRef.current,
                    ownerId,
                  ),
              ),
          ),
        );

        missingOwnerIds.forEach((ownerId) => {
          ownerCacheRef.current[ownerId] =
            MOCK_COMMUNITY_OWNERS_BY_ID[ownerId] ?? null;
        });

        if (missingOwnerIds.length > 0) {
          const response = await userService.getUsersBulk({
            userIds: missingOwnerIds,
          });
          (response.result ?? []).forEach((owner) => {
            ownerCacheRef.current[owner.userId] = owner;
          });
        }

        const map = Object.fromEntries(
          roadmaps.map((roadmap) => [
            roadmap.id,
            ownerCacheRef.current[roadmap.ownerId] ?? null,
          ]),
        );

        setEmails((prev) => ({ ...prev, ...map }));
      } catch (err) {
        console.error("Error in fetchEmailsForRoadmaps", err);
      }
    },
    [],
  );

  useEffect(() => {
    let active = true;
    // Page 1 replaces the list; later pages are appended by "Show more".
    const append = page > 1;

    const fetchPublicRoadmaps = async () => {
      if (append) {
        setIsLoadingMore(true);
        setLoadMoreError(false);
      } else {
        setIsLoading(true);
        setLoadError(false);
        setLoadMoreError(false);
      }
      try {
        const response = await RoadmapService.getPublicRoadmaps({
          page,
          size: PAGE_SIZE,
          search: searchTerm.trim() || undefined,
          categoryId: categoryId || undefined,
          sort: sort || undefined,
        });
        if (!active) return;
        const data = response.result?.data ?? [];
        setRoadmaps((previous) =>
          append
            ? [...previous, ...data.filter((item) => !previous.some((known) => known.id === item.id))]
            : data,
        );
        // The highlighted card is chosen from the first page only, so it does not jump while more load.
        if (!append) setFeaturedId(pickFeatured(data)?.id ?? null);
        setTotalPages(Math.max(1, response.result?.totalPages ?? 1));
        setTotalElements(
          typeof response.result?.totalElements === "number" ? response.result.totalElements : null,
        );
        if (data.length > 0) fetchEmailsForRoadmaps(data);
      } catch (err) {
        console.error("Error fetching public roadmaps:", err);
        if (!active) return;
        if (append) {
          setLoadMoreError(true);
        } else {
          setRoadmaps([]);
          setFeaturedId(null);
          setTotalPages(1);
          setTotalElements(null);
          setLoadError(true);
        }
      } finally {
        if (active) {
          setIsLoading(false);
          setIsLoadingMore(false);
        }
      }
    };

    fetchPublicRoadmaps();
    return () => {
      active = false;
    };
  }, [fetchEmailsForRoadmaps, searchTerm, categoryId, sort, page, reloadKey]);

  const featured = useMemo(
    () => roadmaps.find((item) => item.id === featuredId) ?? null,
    [roadmaps, featuredId],
  );

  const rest = useMemo(
    () => (featured ? roadmaps.filter((item) => item.id !== featured.id) : roadmaps),
    [roadmaps, featured],
  );

  const hasFilter = Boolean(searchTerm || categoryId);
  const clearFilters = () => {
    setSearchTerm("");
    setCategoryId("");
    setPage(1);
  };

  const previewNodes = useMemo(
    () => convertToTopics(previewRoadmap?.nodes || []),
    [previewRoadmap],
  );
  const previewEdges = useMemo(
    () => convertToEdges(previewRoadmap?.edges || []),
    [previewRoadmap],
  );

  const handleOpenPreview = useCallback(
    async (roadmap: RoadmapResponse) => {
      try {
        setIsPreviewLoading(true);
        const response = await RoadmapService.getPublicRoadmapById(roadmap.id);
        const detail = response.result;
        if (!detail) {
          return;
        }

        setPreviewRoadmap(detail);
        void fetchEmailsForRoadmaps([detail]);
      } catch (error) {
        console.error("Error opening community preview:", error);
      } finally {
        setIsPreviewLoading(false);
      }
    },
    [fetchEmailsForRoadmaps],
  );

  return (
    <section
      id="public-roadmaps"
      aria-labelledby="public-roadmaps-heading"
      className="pt-8 text-[var(--foreground)]"
    >
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="public-roadmaps-heading"
            className="text-2xl font-bold"
          >
            Public Roadmaps
          </h2>
          <p className="mt-1 text-sm text-[var(--foreground-muted)]">
            Learning paths created by the community. Open one to see it live.
          </p>
        </div>

        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
          <RoadmapFilters
            categories={categories}
            categoryId={categoryId}
            sort={sort}
            onCategory={(value) => {
              setCategoryId(value);
              setPage(1);
            }}
            onSort={(value) => {
              setSort(value);
              setPage(1);
            }}
          />
          <label className="flex w-full items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 transition-colors focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/20 sm:w-72">
            <IoSearch
              className="h-4 w-4 shrink-0 text-[var(--foreground-subtle)]"
              aria-hidden="true"
            />
            <input
              type="text"
              aria-label="Search public roadmaps"
              placeholder="Search public roadmaps..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              className="w-full bg-transparent text-sm text-[var(--foreground)] placeholder:text-[var(--foreground-subtle)] focus:outline-none"
            />
          </label>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2" aria-busy="true">
          {Array.from({ length: 4 }, (_, index) => (
            <RoadmapItemSkeleton
              key={`community-roadmap-skeleton-${index}`}
              variant="shared"
            />
          ))}
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-6 py-14 text-center"
        >
          <p className="text-lg font-bold">
            We could not load public roadmaps.
          </p>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="mt-4 rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-semibold transition-colors hover:border-primary-500 hover:text-accent-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
          >
            Retry
          </button>
        </div>
      ) : roadmaps.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] px-6 py-14 text-center">
          <h3 className="text-lg font-bold">
            {searchTerm
              ? "No roadmaps match your search"
              : categoryId
                ? "No roadmaps match your filters"
                : "No public roadmaps yet"}
          </h3>
          <p className="mt-1 text-sm text-[var(--foreground-muted)]">
            {hasFilter
              ? "Try clearing the filters to see more roadmaps."
              : "Be the first to create a public roadmap!"}
          </p>
          {hasFilter ? (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-5 rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-semibold transition-colors hover:border-primary-500 hover:text-accent-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
            >
              Clear filters
            </button>
          ) : null}
        </div>
      ) : (
        <div className="space-y-12">
          {featured ? (
            <RoadmapItem
              roadmap={featured}
              owner={emails[featured.id] ?? undefined}
              variant="shared"
              featured
              onClick={() => void handleOpenPreview(featured)}
            />
          ) : null}

          {rest.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {rest.map((roadmap) => (
                <RoadmapItem
                  roadmap={roadmap}
                  key={roadmap.id}
                  owner={emails[roadmap.id] ?? undefined}
                  variant="shared"
                  onClick={() => void handleOpenPreview(roadmap)}
                />
              ))}
            </div>
          ) : null}

          {page < totalPages || isLoadingMore || loadMoreError ? (
            <div className="flex flex-col items-center gap-3">
              <p className="text-sm text-[var(--foreground-muted)]">
                Showing {roadmaps.length}
                {totalElements !== null ? ` of ${totalElements}` : ""} roadmaps
              </p>
              {loadMoreError ? (
                <p role="alert" className="text-sm font-semibold text-danger-600">
                  We could not load more roadmaps.
                </p>
              ) : null}
              <button
                type="button"
                disabled={isLoadingMore}
                onClick={() => (loadMoreError ? setReloadKey((key) => key + 1) : setPage((current) => current + 1))}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 text-sm font-semibold text-[var(--foreground)] transition-colors hover:border-primary-500 hover:text-accent-500 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
              >
                {isLoadingMore ? "Loading…" : loadMoreError ? "Try again" : "Show more roadmaps"}
              </button>
            </div>
          ) : totalPages > 1 && totalElements !== null ? (
            <p className="text-center text-sm text-[var(--foreground-muted)]">
              Showing all {totalElements} roadmaps
            </p>
          ) : null}
        </div>
      )}

      {isPreviewLoading ? (
        <div className="fixed inset-0 z-[240] flex items-center justify-center bg-ink-950/45">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-8 py-6 text-center">
            <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-primary-100 border-t-primary-500" />
            <p className="text-sm font-semibold text-[var(--foreground)]">
              Loading live preview...
            </p>
            <p className="mt-1 text-xs text-[var(--foreground-muted)]">
              Preparing the public roadmap canvas.
            </p>
          </div>
        </div>
      ) : null}

      {previewRoadmap ? (
        <CommunityRoadmapPreviewModal
          roadmap={previewRoadmap}
          owner={emails[previewRoadmap.id] ?? undefined}
          nodes={previewNodes}
          edges={previewEdges}
          onClose={() => setPreviewRoadmap(null)}
        />
      ) : null}
    </section>
  );
}
