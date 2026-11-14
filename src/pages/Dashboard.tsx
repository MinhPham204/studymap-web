import PublicRoadmaps from "./PublicRoadmaps";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Bounce, toast, ToastContainer } from "react-toastify";
import AIGenerateRoadmapModal from "../features/roadmap/components/generate-roadmap/AIGenerateRoadmapModal";
import { RoadmapService } from "../service/roadmap.service";

import { USER_ROLES } from "../constants/app-config";
import CreateRoadmapForm from "../features/roadmap/components/form/CreateRoadmapForm";
import {
  ROADMAP_CREATE_MODAL_OPEN_STORAGE_KEY,
} from "../features/roadmap/components/form/roadmap-form.config";
import { userService } from "../service/user.service";
import { useAppSelector } from "../store/hooks";
import type { RoadmapListSort, RoadmapResponse } from "../types/dto/roadmap.dto";
import RoadmapFilters from "../features/roadmap/components/dashboard/RoadmapFilters";
import { useRoadmapCategories } from "../features/roadmap/hooks/useRoadmapCategories";
import type { UserEmailResponse } from "../types/dto/user.dto";
import RoadmapItem from "../features/roadmap/components/roadmap-item/RoadmapItem";
import PageEdgeAccent from "../features/roadmap/components/dashboard/PageEdgeAccent";
import RoadmapPageHeader from "../features/roadmap/components/dashboard/RoadmapPageHeader";
import RoadmapListSection from "../features/roadmap/components/dashboard/RoadmapListSection";
import RoadmapTabs, {
  type RoadmapTab,
} from "../features/roadmap/components/dashboard/RoadmapTabs";
import { type RoadmapTabId } from "../features/roadmap/components/dashboard/roadmap-tab-ids";
import RoadmapLimitModal from "../components/RoadmapLimitModal/RoadmapLimitModal";

function Dashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  // data lists
  const [yourCustomRoadmap, setYourCustomRoadmap] = useState<RoadmapResponse[]>(
    [],
  );
  const [yourSharedRoadmap, setYourSharedRoadmap] = useState<RoadmapResponse[]>(
    [],
  );

  const [emails, setEmails] = useState<
    Record<string, UserEmailResponse | null>
  >({});
  const ownerCacheRef = useRef<Record<string, UserEmailResponse | null>>({});

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showAIGenerateModal, setShowAIGenerateModal] = useState(false);
  const [showLimitModal, setShowLimitModal] = useState(false);
  const [duplicateTarget, setDuplicateTarget] = useState<RoadmapResponse | null>(null);
  const [duplicateName, setDuplicateName] = useState("");
  const [duplicateSource, setDuplicateSource] = useState<"DRAFT" | "PUBLISHED">("PUBLISHED");
  const [isDuplicating, setIsDuplicating] = useState(false);

  // Pagination state for My Roadmaps
  const [myPage, setMyPage] = useState<number>(1);
  const mySize = 6;
  const [isLoadingMy, setIsLoadingMy] = useState(false);
  const [myError, setMyError] = useState<string | null>(null);
  const [myTotalPages, setMyTotalPages] = useState<number>(1);
  const [myTotalElements, setMyTotalElements] = useState<number | null>(null);
  const [searchMy, setSearchMy] = useState<string>("");
  const [myCategory, setMyCategory] = useState<string>("");
  const [mySort, setMySort] = useState<RoadmapListSort | "">("");

  // Pagination state for Shared With Me
  const [sharedPage, setSharedPage] = useState<number>(1);
  const sharedSize = 6;
  const [isLoadingShared, setIsLoadingShared] = useState(false);
  const [sharedError, setSharedError] = useState<string | null>(null);
  const [sharedTotalPages, setSharedTotalPages] = useState<number>(1);
  const [sharedTotalElements, setSharedTotalElements] = useState<number | null>(
    null,
  );
  const [searchShared, setSearchShared] = useState<string>("");
  const [sharedCategory, setSharedCategory] = useState<string>("");
  const [sharedSort, setSharedSort] = useState<RoadmapListSort | "">("");
  const categories = useRoadmapCategories();
  const myProfile = useAppSelector((state) => state.auth.user.profile);
  const myInfor: UserEmailResponse | null = useMemo(() => {
    return myProfile
      ? {
          userId: myProfile.id,
          email: myProfile.email,
          name: myProfile.firstName + " " + myProfile.lastName,
          avatar: myProfile.avatar ?? undefined,
        }
      : null;
  }, [myProfile]);

  // read pagination
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const extractPagination = (response: any, pageSize: number) => {
    const meta = response?.result;
    let totalPages: number | undefined = undefined;
    let totalElements: number | null = null;
    if (meta) {
      if (typeof meta.totalPages === "number") totalPages = meta.totalPages;
      if (typeof meta.totalElements === "number")
        totalElements = meta.totalElements;
    }
    if (
      totalPages === undefined &&
      typeof response?.result?.total === "number"
    ) {
      totalElements = response.result.total;
      totalPages = Math.max(1, Math.ceil((totalElements ?? 0) / pageSize));
    }

    if (totalPages === undefined) {
      totalPages = 1;
    }

    return { totalPages, totalElements };
  };

  // fetch emails for a list of roadmaps (N + 1 problem)
  const fetchEmailsForRoadmaps = useCallback(
    async (roadmaps: RoadmapResponse[]) => {
      try {
        const missingOwnerIds = Array.from(
          new Set(
            roadmaps
              .map((roadmap) => roadmap.ownerId)
              .filter(
                (ownerId): ownerId is string =>
                  Boolean(ownerId) &&
                  !Object.prototype.hasOwnProperty.call(
                    ownerCacheRef.current,
                    ownerId,
                  ),
              ),
          ),
        );

        if (missingOwnerIds.length > 0) {
          try {
            const res = await userService.getUsersBulk({
              userIds: missingOwnerIds,
            });
            const users = res.result ?? [];
            const usersById = Object.fromEntries(
              users.map((user) => [user.userId, user] as const),
            );

            for (const ownerId of missingOwnerIds) {
              ownerCacheRef.current[ownerId] = usersById[ownerId] ?? null;
            }
          } catch (err) {
            console.error("Error fetching roadmap owners in bulk", err);
            for (const ownerId of missingOwnerIds) {
              ownerCacheRef.current[ownerId] = null;
            }
          }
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

  // fetch my roadmaps
  const fetchMyRoadmaps = useCallback(
    async (
      pageToFetch = myPage,
      sizeToFetch = mySize,
      search = searchMy,
      categoryId = myCategory,
      sort: RoadmapListSort | "" = mySort,
    ) => {
      try {
        setIsLoadingMy(true);
        setMyError(null);
        const response = await RoadmapService.getMyRoadmap({
          size: sizeToFetch,
          page: pageToFetch,
          search,
          categoryId: categoryId || undefined,
          sort: sort || undefined,
        });

        const data: RoadmapResponse[] = response?.result?.data ?? [];
        const { totalPages, totalElements } = extractPagination(
          response,
          sizeToFetch,
        );

        setYourCustomRoadmap(data);
        setMyTotalPages(totalPages ?? 1);
        setMyTotalElements(totalElements ?? null);

        setIsLoadingMy(false);
      } catch (error) {
        console.error("Error fetching my roadmap:", error);
        setMyError("We could not load your roadmaps.");
        setIsLoadingMy(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // fetch shared roadmaps
  const fetchSharedRoadmaps = useCallback(
    async (
      pageToFetch = sharedPage,
      sizeToFetch = sharedSize,
      search = searchShared,
      categoryId = sharedCategory,
      sort: RoadmapListSort | "" = sharedSort,
    ) => {
      try {
        setIsLoadingShared(true);
        setSharedError(null);
        const response = await RoadmapService.getAccessibleRoadmaps({
          size: sizeToFetch,
          page: pageToFetch,
          search,
          categoryId: categoryId || undefined,
          sort: sort || undefined,
        });

        const data: RoadmapResponse[] = response?.result?.data ?? [];
        const { totalPages, totalElements } = extractPagination(
          response,
          sizeToFetch,
        );

        setYourSharedRoadmap(data);
        setSharedTotalPages(totalPages ?? 1);
        setSharedTotalElements(totalElements ?? null);

        // fetch emails
        if (data.length > 0) await fetchEmailsForRoadmaps(data);

        setIsLoadingShared(false);
      } catch (error) {
        console.error("Error fetching shared roadmap:", error);
        setSharedError("We could not load roadmaps shared with you.");
        setIsLoadingShared(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // refetch when page/size changes
  useEffect(() => {
    fetchMyRoadmaps(myPage, mySize, searchMy, myCategory, mySort);
  }, [myPage, searchMy, myCategory, mySort, mySize, fetchMyRoadmaps]);

  useEffect(() => {
    fetchSharedRoadmaps(sharedPage, sharedSize, searchShared, sharedCategory, sharedSort);
  }, [sharedPage, searchShared, sharedCategory, sharedSort, sharedSize, fetchSharedRoadmaps]);

  const openCreateRoadmapForm = () => {
    sessionStorage.setItem(ROADMAP_CREATE_MODAL_OPEN_STORAGE_KEY, "true");
    setShowCreateForm(true);
  };

  const handleCreateFormVisibility = (open: boolean) => {
    if (!open) {
      sessionStorage.removeItem(ROADMAP_CREATE_MODAL_OPEN_STORAGE_KEY);
    }
    setShowCreateForm(open);
  };

  const handleDuplicateRoadmap = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!duplicateTarget || duplicateName.trim().length < 3) return;
    setIsDuplicating(true);
    try {
      await RoadmapService.duplicateRoadmap(duplicateTarget.id, duplicateName.trim(), duplicateSource);
      toast.success("Roadmap copy created as a separate Draft.");
      setDuplicateTarget(null);
      setMyPage(1);
      await fetchMyRoadmaps(1, mySize, searchMy, myCategory, mySort);
    } catch (error) {
      const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(message || "Could not duplicate this roadmap. Check that the selected source is available.");
    } finally {
      setIsDuplicating(false);
    }
  };

  useEffect(() => {
    if (sessionStorage.getItem(ROADMAP_CREATE_MODAL_OPEN_STORAGE_KEY) === "true") {
      setShowCreateForm(true);
    }
  }, []);

  const hasMyFilter = Boolean(searchMy || myCategory);
  const hasSharedFilter = Boolean(searchShared || sharedCategory);
  const clearMyFilters = () => {
    setSearchMy("");
    setMyCategory("");
    setMyPage(1);
  };
  const clearSharedFilters = () => {
    setSearchShared("");
    setSharedCategory("");
    setSharedPage(1);
  };

  const isTeacher = myProfile?.role === USER_ROLES.TEACHER;
  const requestedTab = searchParams.get("tab");
  const activeTab: RoadmapTabId =
    requestedTab === "shared" ||
    (requestedTab === "my" && isTeacher)
      ? requestedTab
      : isTeacher
        ? "my"
        : "shared";
  const changeTab = (tab: RoadmapTabId) => setSearchParams({ tab }, { replace: true });
  const tabs: RoadmapTab[] = [
    ...(isTeacher
      ? [{ id: "my" as const, label: "My Roadmaps", count: myTotalElements }]
      : []),
    { id: "shared" as const, label: "Shared with me", count: sharedTotalElements },
  ];

  return (
    <div className="relative font-sans">
      <PageEdgeAccent />
      <ToastContainer
        position="top-right"
        autoClose={2000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick={false}
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
        transition={Bounce}
      />

      {/* create roadmap form */}
      {showCreateForm && (
        <>
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[120]">
            <CreateRoadmapForm
              setOpen={handleCreateFormVisibility}
              onLimitReached={() => setShowLimitModal(true)}
            />
          </div>
          <div className="fixed inset-0 z-[119] bg-ink-950/50"></div>
        </>
      )}

      {duplicateTarget && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-ink-950/55 p-4" role="presentation">
          <form onSubmit={handleDuplicateRoadmap} className="w-full max-w-lg rounded-2xl border border-ink-200 bg-white p-6 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="duplicate-roadmap-title">
            <h2 id="duplicate-roadmap-title" className="text-xl font-bold text-ink-900">Duplicate roadmap</h2>
            <p className="mt-2 text-sm leading-6 text-ink-600">Create a separate roadmap with its own Draft. Classes, placements and learning results are not copied.</p>
            <label htmlFor="duplicate-roadmap-name" className="mt-5 block text-sm font-semibold text-ink-800">New roadmap name</label>
            <input id="duplicate-roadmap-name" autoFocus required minLength={3} maxLength={100} value={duplicateName} onChange={(event) => setDuplicateName(event.target.value)} className="mt-2 w-full rounded-lg border border-ink-300 px-3 py-2 text-ink-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600" />
            <label htmlFor="duplicate-roadmap-source" className="mt-4 block text-sm font-semibold text-ink-800">Copy content from</label>
            <select id="duplicate-roadmap-source" value={duplicateSource} onChange={(event) => setDuplicateSource(event.target.value as "DRAFT" | "PUBLISHED")} className="mt-2 w-full rounded-lg border border-ink-300 bg-white px-3 py-2 text-ink-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600">
              <option value="PUBLISHED">Current Published</option>
              <option value="DRAFT">Saved Draft</option>
            </select>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" disabled={isDuplicating} onClick={() => setDuplicateTarget(null)} className="rounded-lg border border-ink-300 px-4 py-2 text-sm font-semibold text-ink-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600">Cancel</button>
              <button type="submit" disabled={isDuplicating || duplicateName.trim().length < 3} className="rounded-lg bg-primary-700 px-4 py-2 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:opacity-50">{isDuplicating ? "Creating…" : "Create Draft copy"}</button>
            </div>
          </form>
        </div>
      )}

      <RoadmapLimitModal
        isOpen={showLimitModal}
        onClose={() => setShowLimitModal(false)}
      />

      {/* AI Generate Roadmap Modal */}
      <AIGenerateRoadmapModal
        isOpen={showAIGenerateModal}
        onClose={() => setShowAIGenerateModal(false)}
      />


      <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-10">
        <RoadmapPageHeader
          canCreate={isTeacher}
          onCreate={openCreateRoadmapForm}
          onAIGenerate={() => setShowAIGenerateModal(true)}
        />
        {tabs.length > 1 ? (
          <RoadmapTabs tabs={tabs} active={activeTab} onChange={changeTab} />
        ) : null}

        {activeTab === "my" && isTeacher ? (
          <RoadmapListSection
            tab="my"
            inTabs={tabs.length > 1}
            title="My Roadmaps"
            subtitle="Your personal learning paths"
            searchLabel="Search my roadmaps"
            searchPlaceholder="Search my roadmaps..."
            searchValue={searchMy}
            onSearch={(value) => {
              setSearchMy(value);
              setMyPage(1);
            }}
            isLoading={isLoadingMy}
            error={myError}
            onRetry={() => void fetchMyRoadmaps(myPage, mySize, searchMy, myCategory, mySort)}
            isEmpty={yourCustomRoadmap.length === 0}
            filters={
              <RoadmapFilters
                categories={categories}
                categoryId={myCategory}
                sort={mySort}
                onCategory={(value) => {
                  setMyCategory(value);
                  setMyPage(1);
                }}
                onSort={(value) => {
                  setMySort(value);
                  setMyPage(1);
                }}
              />
            }
            emptyTitle={hasMyFilter ? "No roadmaps match your filters" : "No roadmaps yet"}
            emptyHint={
              hasMyFilter
                ? "Try a different name or topic, or clear the filters."
                : "Create your first roadmap to start learning"
            }
            emptyAction={
              hasMyFilter ? (
                <button
                  type="button"
                  onClick={clearMyFilters}
                  className="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--foreground)] transition-colors hover:border-primary-500 hover:text-accent-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
                >
                  Clear filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={openCreateRoadmapForm}
                  className="inline-flex items-center gap-2 rounded-xl bg-primary-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
                >
                  Create your first roadmap
                </button>
              )
            }
            pagination={{
              page: myPage,
              totalPages: myTotalPages,
              totalElements: myTotalElements,
              onPage: setMyPage,
            }}
            skeletonVariant="owned"
          >
            {yourCustomRoadmap.map((roadmap) => (
              <RoadmapItem
                roadmap={roadmap}
                key={roadmap.id}
                owner={myInfor ?? undefined}
                variant="owned"
                onDuplicate={(item) => {
                  setDuplicateTarget(item);
                  setDuplicateName(`${item.name} copy`);
                  setDuplicateSource("PUBLISHED");
                }}
              />
            ))}
          </RoadmapListSection>
        ) : null}

        {activeTab === "shared" ? (
          <RoadmapListSection
            tab="shared"
            inTabs={tabs.length > 1}
            title="Shared With Me"
            subtitle="Roadmaps shared by others"
            searchLabel="Search shared roadmaps"
            searchPlaceholder="Search by roadmap name..."
            searchValue={searchShared}
            onSearch={(value) => {
              setSearchShared(value);
              setSharedPage(1);
            }}
            isLoading={isLoadingShared}
            error={sharedError}
            onRetry={() => void fetchSharedRoadmaps(sharedPage, sharedSize, searchShared, sharedCategory, sharedSort)}
            isEmpty={yourSharedRoadmap.length === 0}
            filters={
              <RoadmapFilters
                categories={categories}
                categoryId={sharedCategory}
                sort={sharedSort}
                onCategory={(value) => {
                  setSharedCategory(value);
                  setSharedPage(1);
                }}
                onSort={(value) => {
                  setSharedSort(value);
                  setSharedPage(1);
                }}
              />
            }
            emptyTitle={hasSharedFilter ? "No roadmaps match your filters" : "No shared roadmaps yet"}
            emptyHint={
              hasSharedFilter
                ? "Try a different name or topic, or clear the filters."
                : "When others share roadmaps with you, they will appear here"
            }
            emptyAction={
              hasSharedFilter ? (
                <button
                  type="button"
                  onClick={clearSharedFilters}
                  className="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--foreground)] transition-colors hover:border-primary-500 hover:text-accent-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
                >
                  Clear filters
                </button>
              ) : null
            }
            pagination={{
              page: sharedPage,
              totalPages: sharedTotalPages,
              totalElements: sharedTotalElements,
              onPage: setSharedPage,
            }}
            skeletonVariant="shared"
          >
            {yourSharedRoadmap.map((roadmap) => (
              <RoadmapItem
                roadmap={roadmap}
                key={roadmap.id}
                owner={emails[roadmap.id] ?? undefined}
                variant="shared"
              />
            ))}
          </RoadmapListSection>
        ) : null}

        <div className="mt-16 border-t border-[var(--border)]">
          <PublicRoadmaps />
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
