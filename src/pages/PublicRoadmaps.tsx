import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FaSearch } from "react-icons/fa";
import {
  MOCK_COMMUNITY_OWNERS_BY_ID,
  getRoadmapsByCategory,
} from "../data/mock-community-roadmaps";
import CommunityRoadmapPreviewModal from "../features/community/components/CommunityRoadmapPreviewModal";
import {
  convertToEdges,
  convertToTopics,
} from "../features/roadmap/utils/convert-data";
import RoadmapItem from "../features/roadmap/components/roadmap-item/RoadmapItem";
import RoadmapItemSkeleton from "../features/roadmap/components/roadmap-item/RoadmapItemSkeleton";
import { RoadmapService } from "../service/roadmap.service";
import { userService } from "../service/user.service";
import type { RoadmapResponse } from "../types/dto/roadmap.dto";
import type { UserEmailResponse } from "../types/dto/user.dto";

export default function PublicRoadmaps() {
  const [roadmaps, setRoadmaps] = useState<RoadmapResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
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
  const renderSkeletonSections = () => (
    <div className="space-y-12">
      {Array.from({ length: 2 }, (_, sectionIndex) => (
        <div key={`community-skeleton-section-${sectionIndex}`}>
          <div className="mb-6 flex items-center gap-2">
            <span className="h-8 w-2 rounded-full bg-primary-200" />
            <div className="h-8 w-52 animate-pulse rounded-xl bg-ink-200" />
          </div>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <RoadmapItemSkeleton
                key={`community-roadmap-skeleton-${sectionIndex}-${index}`}
                variant="shared"
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );

  useEffect(() => {
    const fetchPublicRoadmaps = async () => {
      setIsLoading(true);
      try {
        const response = await RoadmapService.getPublicRoadmaps({
          page: 1,
          size: 100,
          search: searchTerm.trim() || undefined,
        });
        const data = response.result?.data ?? [];
        setRoadmaps(data);
        if (data.length > 0) fetchEmailsForRoadmaps(data);
      } catch (err) {
        console.error("Error fetching public roadmaps:", err);
        setRoadmaps([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchPublicRoadmaps();
  }, [fetchEmailsForRoadmaps, searchTerm]);

  // Group roadmaps by category
  const roadmapsByCategory = useMemo(() => {
    return getRoadmapsByCategory(roadmaps);
  }, [roadmaps]);

  const categories = useMemo(() => {
    return Array.from(roadmapsByCategory.keys());
  }, [roadmapsByCategory]);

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
    <section id="public-roadmaps" aria-labelledby="public-roadmaps-heading" className="mt-12 text-[var(--foreground)]">
      {/* Hero Section */}
      <div className="py-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="public-roadmaps-heading" className="text-2xl font-bold">Public Roadmaps</h2>
          <p className="text-sm text-[var(--foreground-muted)]">
            Discover learning paths created by the community. Explore public
            roadmaps and start your learning journey today.
          </p>

          {/* Search Bar */}
          <div className="relative w-full max-w-sm">
            <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-400" />
            <input
              type="text"
              aria-label="Search public roadmaps"
              placeholder="Search public roadmaps..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-4 py-3 rounded-xl text-ink-900 bg-white shadow-lg focus:outline-none focus:ring-2 focus:ring-primary-300"
            />
          </div>
        </div>
      </div>

      {/* Roadmaps Grid */}
      <div className="py-4">
        {isLoading ? (
          renderSkeletonSections()
        ) : roadmaps.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-ink-300 bg-ink-50 px-6 py-14 text-center">
            <div className="text-4xl">🗺️</div>
            <h3 className="mt-4 text-lg font-semibold text-ink-900">
              {searchTerm
                ? "No roadmaps match your search"
                : "No public roadmaps yet"}
            </h3>
            <p className="mt-2 text-sm text-ink-500">
              {searchTerm
                ? "Try clearing the search to see more roadmaps."
                : "Be the first to create a public roadmap!"}
            </p>
          </div>
        ) : (
          <div className="space-y-12">
            {categories.map((category) => (
              <div key={category.id} className="category-section">
                <h2 className="text-2xl font-bold text-ink-900 mb-6 flex items-center gap-2">
                  <span className="w-2 h-8 bg-primary-600 rounded-full"></span>
                  {category.name}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {roadmapsByCategory.get(category)?.map((roadmap) => (
                    <RoadmapItem
                      roadmap={roadmap}
                      key={roadmap.id}
                      owner={emails[roadmap.id] ?? undefined}
                      variant="shared"
                      onClick={() => void handleOpenPreview(roadmap)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {isPreviewLoading ? (
        <div className="fixed inset-0 z-[240] flex items-center justify-center bg-slate-950/45 backdrop-blur-sm">
          <div className="rounded-3xl border border-white/70 bg-white px-8 py-6 text-center shadow-xl">
            <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-sky-100 border-t-sky-600" />
            <p className="text-sm font-semibold text-slate-900">
              Loading live preview...
            </p>
            <p className="mt-1 text-xs text-slate-500">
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
