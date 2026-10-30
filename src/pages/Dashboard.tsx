import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  FaBookOpen,
  FaChartLine,
  FaCirclePlus,
  FaRoad,
  FaUsers,
} from "react-icons/fa6";
import { HiOutlineSparkles } from "react-icons/hi2";
import { IoSearch } from "react-icons/io5";
import { RxTrackNext, RxTrackPrevious } from "react-icons/rx";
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
import type { RoadmapResponse } from "../types/dto/roadmap.dto";
import type { UserEmailResponse } from "../types/dto/user.dto";
import RoadmapItem from "../features/roadmap/components/roadmap-item/RoadmapItem";
import RoadmapItemSkeleton from "../features/roadmap/components/roadmap-item/RoadmapItemSkeleton";
import RoadmapLimitModal from "../components/RoadmapLimitModal/RoadmapLimitModal";
import AssignedRoadmaps from "../features/roadmap/AssignedRoadmaps";

function Dashboard() {
  const renderRoadmapSkeletonGrid = (variant: "owned" | "shared") => (
    <div className="grid lg:grid-cols-3 md:grid-cols-2 sm:grid-cols-1 gap-5 rounded-[24px] border border-ink-200 bg-white p-8 shadow-xl shadow-ink-200/50">
      {Array.from({ length: 6 }, (_, index) => (
        <RoadmapItemSkeleton
          key={`${variant}-roadmap-skeleton-${index}`}
          variant={variant}
        />
      ))}
    </div>
  );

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
  const [myTotalPages, setMyTotalPages] = useState<number>(1);
  const [myTotalElements, setMyTotalElements] = useState<number | null>(null);
  const [searchMy, setSearchMy] = useState<string>("");

  // Pagination state for Shared With Me
  const [sharedPage, setSharedPage] = useState<number>(1);
  const sharedSize = 6;
  const [isLoadingShared, setIsLoadingShared] = useState(false);
  const [sharedTotalPages, setSharedTotalPages] = useState<number>(1);
  const [sharedTotalElements, setSharedTotalElements] = useState<number | null>(
    null,
  );
  const [searchShared, setSearchShared] = useState<string>("");
  const myProfile = useAppSelector((state) => state.auth.user.profile);
  const myInfor: UserEmailResponse | null = useMemo(() => {
    return myProfile
      ? {
          userId: myProfile.id,
          email: myProfile.email,
          name: myProfile.firstName + " " + myProfile.lastName,
          avatar: myProfile.avatar,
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
    async (pageToFetch = myPage, sizeToFetch = mySize, search = searchMy) => {
      try {
        setIsLoadingMy(true);
        const response = await RoadmapService.getMyRoadmap({
          size: sizeToFetch,
          page: pageToFetch,
          search,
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
    ) => {
      try {
        setIsLoadingShared(true);
        const response = await RoadmapService.getAccessibleRoadmaps({
          size: sizeToFetch,
          page: pageToFetch,
          search,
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
        setIsLoadingShared(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // refetch when page/size changes
  useEffect(() => {
    fetchMyRoadmaps(myPage, mySize, searchMy);
  }, [myPage, searchMy, mySize, fetchMyRoadmaps]);

  useEffect(() => {
    fetchSharedRoadmaps(sharedPage, sharedSize, searchShared);
  }, [sharedPage, searchShared, sharedSize, fetchSharedRoadmaps]);

  // page jump
  const goMyPrev = () => setMyPage((p) => Math.max(1, p - 1));
  const goMyNext = () => setMyPage((p) => Math.min(myTotalPages, p + 1));
  const goSharedPrev = () => setSharedPage((p) => Math.max(1, p - 1));
  const goSharedNext = () =>
    setSharedPage((p) => Math.min(sharedTotalPages, p + 1));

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
      await fetchMyRoadmaps(1, mySize, searchMy);
    } catch (error) {
      const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(message || "Could not duplicate this roadmap. Check that the selected source is available.");
    } finally {
      setIsDuplicating(false);
    }
  };

  useEffect(() => {
    setShowCreateForm(myProfile?.role === USER_ROLES.TEACHER
      && sessionStorage.getItem(ROADMAP_CREATE_MODAL_OPEN_STORAGE_KEY) === "true");
  }, [myProfile?.role]);

  return (
    <div>
      <section className="mx-auto my-5 flex max-w-7xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-100 bg-blue-50 p-5">
        <div><h2 className="font-semibold">Tiến độ học theo lớp</h2><p className="text-sm text-slate-600">Xem bài còn thiếu, điểm, thời gian học và báo cáo trong lớp của bạn.</p></div>
        <Link to="/classes" className="rounded-lg bg-blue-600 px-4 py-2 text-white">Xem dashboard theo lớp</Link>
      </section>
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
      {showCreateForm && myProfile?.role === USER_ROLES.TEACHER && (
        <>
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[120]">
            <CreateRoadmapForm
              setOpen={handleCreateFormVisibility}
              onLimitReached={() => setShowLimitModal(true)}
            />
          </div>
          <div className="absolute top-0 left-0 h-full w-full bg-black/50 backdrop-blur-sm z-[119]"></div>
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
      {myProfile?.role === USER_ROLES.TEACHER && <AIGenerateRoadmapModal
        isOpen={showAIGenerateModal}
        onClose={() => setShowAIGenerateModal(false)}
      />}

      {/* HERO SECTION - LIGHT THEME */}
      <div
        className="absolute inset-0 z-0 m-3 ml-10 mr-10 h-[564px] rounded-b-[32px] border-b border-primary-100 bg-gradient-to-br from-white via-primary-50 to-primary-100"
      >
        <div className="relative overflow-hidden h-full rounded-b-[32px]">
          {/* Subtle blur for light mode */}
          <div className="absolute -top-1/2 left-1/2 h-[506px] w-[728px] -translate-x-1/2 rounded-full bg-gradient-to-r from-primary-200/70 via-white to-primary-100/80 opacity-70 blur-3xl" />

          <div className="relative w-[720px] left-1/2 -translate-x-1/2 z-10 text-ink-900 pt-32 text-center flex flex-col items-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary-100 bg-gradient-to-r from-white to-primary-50 px-4 py-2 shadow-sm animate-fade-in-down">
              <HiOutlineSparkles className="h-4 w-4 text-primary-600" />
              <span className="text-sm font-medium text-ink-700">
                AI-Powered Learning Platform
              </span>
            </div>
            <p className="font-bold text-6xl mb-5 leading-tight animate-fade-in-up text-ink-900">
              Build Your Learning
              <span className="text-ink-900">
                {" "}
                Roadmap
              </span>
            </p>
            <p className="text-xl w-[600px] text-ink-600 mb-8 animate-fade-in-up animate-delay-100">
              Create personalized learning paths, track your progress, and
              achieve your goals with our intelligent roadmap builder.
            </p>

            {/* Stats Row */}
            <div className="flex gap-8 mt-4">
              <div className="flex items-center gap-3 rounded-2xl border border-primary-100 bg-gradient-to-br from-white to-primary-50 px-5 py-3 shadow-lg shadow-primary-500/5 animate-fade-in-up animate-delay-200 hover-lift">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary-100 to-white">
                  <FaRoad className="h-5 w-5 text-primary-600" />
                </div>
                <div className="text-left">
                  <p className="text-2xl font-bold text-ink-900">
                    {yourCustomRoadmap.length}+
                  </p>
                  <p className="text-xs text-ink-500">My Roadmaps</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-2xl border border-primary-100 bg-gradient-to-br from-white to-primary-50 px-5 py-3 shadow-lg shadow-primary-500/5 animate-fade-in-up animate-delay-300 hover-lift">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary-100 to-white">
                  <FaUsers className="h-5 w-5 text-primary-600" />
                </div>
                <div className="text-left">
                  <p className="text-2xl font-bold text-ink-900">
                    {yourSharedRoadmap.length}+
                  </p>
                  <p className="text-xs text-ink-500">Shared With Me</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-2xl border border-primary-100 bg-gradient-to-br from-white to-primary-50 px-5 py-3 shadow-lg shadow-primary-500/5 animate-fade-in-up animate-delay-400 hover-lift">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary-100 to-white">
                  <FaChartLine className="h-5 w-5 text-primary-600" />
                </div>
                <div className="text-left">
                  <p className="text-2xl font-bold text-ink-900">∞</p>
                  <p className="text-xs text-ink-500">Possibilities</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="z-10 pt-[520px] m-10 pb-[40px]">
        {/* Shared With Me Section */}
        <div className="flex flex-col mb-[40px] animate-fade-in-up animate-delay-200">
          <div className="flex flex-row justify-between items-center mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-ink-700 flex items-center justify-center">
                <FaUsers className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="text-ink-900 text-2xl font-bold">
                  Shared With Me
                </h2>
                <p className="text-ink-500 text-sm">
                  Roadmaps shared by others
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center bg-white border border-ink-300 rounded-xl px-4 py-2.5 focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-100 transition-all shadow-sm">
                <IoSearch className="text-ink-400 w-5 h-5" />
                <input
                  type="text"
                  placeholder="Search shared roadmaps..."
                  className="bg-transparent text-ink-900 text-sm ml-2 w-48 focus:outline-none placeholder-ink-400"
                  onChange={(e) => setSearchShared(e.target.value)}
                  value={searchShared}
                />
              </div>
            </div>
          </div>

          <AssignedRoadmaps search={searchShared} />
          {isLoadingShared && yourSharedRoadmap.length === 0 ? (
            renderRoadmapSkeletonGrid("shared")
          ) : yourSharedRoadmap.length !== 0 ? (
            <>
              {/* Grid Container Light */}
              <div className="grid lg:grid-cols-3 md:grid-cols-2 sm:grid-cols-1 gap-5 bg-white rounded-[24px] p-8 border border-ink-200 shadow-xl shadow-ink-200/50">
                {yourSharedRoadmap.map((roadmap) => (
                  <RoadmapItem
                    roadmap={roadmap}
                    key={roadmap.id}
                    owner={emails[roadmap.id] ?? undefined}
                    variant="shared"
                  />
                ))}
              </div>

              {/* shared pagination */}
              <div className="mt-6 flex items-center justify-between gap-4 bg-white rounded-xl p-4 border border-ink-200 shadow-sm">
                <div className="text-sm text-ink-500">
                  {sharedTotalElements !== null ? (
                    <span>
                      Page{" "}
                      <span className="text-ink-900 font-bold">
                        {sharedPage}
                      </span>{" "}
                      of{" "}
                      <span className="text-ink-900 font-bold">
                        {sharedTotalPages}
                      </span>{" "}
                      — Total{" "}
                      <span className="text-sky-600 font-bold">
                        {sharedTotalElements}
                      </span>{" "}
                      roadmaps
                    </span>
                  ) : (
                    <span>
                      Page{" "}
                      <span className="text-ink-900 font-bold">
                        {sharedPage}
                      </span>{" "}
                      of{" "}
                      <span className="text-ink-900 font-bold">
                        {sharedTotalPages}
                      </span>
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={goSharedPrev}
                    disabled={sharedPage === 1 || isLoadingShared}
                    className="w-10 h-10 rounded-xl bg-white border border-ink-200 text-ink-600 flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed hover:bg-ink-50 hover:border-ink-300 transition-colors shadow-sm"
                  >
                    <RxTrackPrevious className="w-4 h-4" />
                  </button>

                  <div className="flex items-center gap-1">
                    {Array.from({ length: sharedTotalPages }, (_, i) => i + 1)
                      .slice(
                        Math.max(0, sharedPage - 3),
                        Math.min(sharedTotalPages, sharedPage + 2),
                      )
                      .map((p) => (
                        <button
                          key={p}
                          onClick={() => setSharedPage(p)}
                          disabled={isLoadingShared}
                          className={`w-10 h-10 rounded-xl text-sm font-medium flex items-center justify-center transition-all ${
                            p === sharedPage
                              ? "border border-ink-700 bg-ink-700 text-white"
                              : "bg-white border border-ink-200 text-ink-600 hover:bg-ink-50 hover:text-ink-900"
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                  </div>

                  <button
                    onClick={goSharedNext}
                    disabled={
                      sharedPage === sharedTotalPages || isLoadingShared
                    }
                    className="w-10 h-10 rounded-xl bg-white border border-ink-200 text-ink-600 flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed hover:bg-ink-50 hover:border-ink-300 transition-colors shadow-sm"
                  >
                    <RxTrackNext className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="py-16 text-center bg-white rounded-[24px] border border-ink-200 shadow-sm">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-ink-100 flex items-center justify-center">
                <FaUsers className="w-8 h-8 text-ink-400" />
              </div>
              <p className="text-ink-900 text-lg font-medium">
                No shared roadmaps yet
              </p>
              <p className="text-ink-500 text-sm mt-1">
                When others share roadmaps with you, they'll appear here
              </p>
            </div>
          )}
        </div>

        {myProfile && myProfile.role === USER_ROLES.TEACHER && (
          <div className="flex flex-col animate-fade-in-up animate-delay-300">
            <div className="flex justify-between items-center mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-accent-700 flex items-center justify-center">
                  <FaBookOpen className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-ink-900 text-2xl font-bold">
                    My Roadmaps
                  </h2>
                  <p className="text-ink-500 text-sm">
                    Your personal learning paths
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center bg-white border border-ink-300 rounded-xl px-4 py-2.5 focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-100 transition-all shadow-sm">
                  <IoSearch className="text-ink-400 w-5 h-5" />
                  <input
                    type="text"
                    placeholder="Search my roadmaps..."
                    className="bg-transparent text-ink-900 text-sm ml-2 w-48 focus:outline-none placeholder-ink-400"
                    onChange={(e) => setSearchMy(e.target.value)}
                  />
                </div>
                {myProfile && myProfile.role === USER_ROLES.TEACHER && (
                  <>
                    <button
                      onClick={() => setShowAIGenerateModal(true)}
                      className="flex items-center gap-2 rounded-xl border border-primary-200 bg-gradient-to-r from-white to-primary-50 px-5 py-2.5 text-sm font-semibold text-primary-700 transition-all hover-scale hover:border-primary-500 hover:from-primary-500 hover:to-primary-600 hover:text-white"
                    >
                      <HiOutlineSparkles className="w-4 h-4" />
                      AI Generate
                    </button>
                    <button
                      onClick={openCreateRoadmapForm}
                      className="flex items-center gap-2 rounded-xl border border-primary-200 bg-gradient-to-r from-primary-50 to-white px-5 py-2.5 text-sm font-semibold text-primary-700 transition-all hover-scale hover:border-primary-500 hover:from-primary-500 hover:to-primary-600 hover:text-white"
                    >
                      <FaCirclePlus className="w-4 h-4" />
                      Create New
                    </button>
                  </>
                )}
              </div>
            </div>

            {isLoadingMy && yourCustomRoadmap.length === 0 ? (
              renderRoadmapSkeletonGrid("owned")
            ) : yourCustomRoadmap.length !== 0 ? (
              <>
                <div className="grid lg:grid-cols-3 md:grid-cols-2 sm:grid-cols-1 gap-5 bg-white rounded-[24px] p-8 border border-ink-200 shadow-xl shadow-ink-200/50">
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
                </div>

                {/* my roadmaps pagination */}
                <div className="mt-6 flex items-center justify-between gap-4 bg-white rounded-xl p-4 border border-ink-200 shadow-sm">
                  <div className="text-sm text-ink-500">
                    {myTotalElements !== null ? (
                      <span>
                        Page{" "}
                        <span className="text-ink-900 font-medium">
                          {myPage}
                        </span>{" "}
                        of{" "}
                        <span className="text-ink-900 font-medium">
                          {myTotalPages}
                        </span>{" "}
                        — Total{" "}
                        <span className="text-primary-600 font-medium">
                          {myTotalElements}
                        </span>{" "}
                        roadmaps
                      </span>
                    ) : (
                      <span>
                        Page{" "}
                        <span className="text-ink-900 font-medium">
                          {myPage}
                        </span>{" "}
                        of{" "}
                        <span className="text-ink-900 font-medium">
                          {myTotalPages}
                        </span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={goMyPrev}
                      disabled={myPage === 1 || isLoadingMy}
                      className="w-10 h-10 rounded-xl bg-white border border-ink-200 text-ink-600 flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed hover:bg-ink-50 hover:border-ink-300 transition-colors shadow-sm"
                    >
                      <RxTrackPrevious className="w-4 h-4" />
                    </button>

                    <div className="flex items-center gap-1">
                      {Array.from({ length: myTotalPages }, (_, i) => i + 1)
                        .slice(
                          Math.max(0, myPage - 3),
                          Math.min(myTotalPages, myPage + 2),
                        )
                        .map((p) => (
                          <button
                            key={p}
                            onClick={() => setMyPage(p)}
                            disabled={isLoadingMy}
                            className={`w-10 h-10 rounded-xl text-sm font-medium flex items-center justify-center transition-all ${
                              p === myPage
                                ? "border border-accent-700 bg-accent-50 text-accent-800"
                                : "bg-white border border-ink-200 text-ink-600 hover:bg-ink-50 hover:text-ink-900"
                            }`}
                          >
                            {p}
                          </button>
                        ))}
                    </div>

                    <button
                      onClick={goMyNext}
                      disabled={myPage === myTotalPages || isLoadingMy}
                      className="w-10 h-10 rounded-xl bg-white border border-ink-200 text-ink-600 flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed hover:bg-ink-50 hover:border-ink-300 transition-colors shadow-sm"
                    >
                      <RxTrackNext className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="py-16 text-center bg-white rounded-[24px] border border-ink-200 shadow-sm">
                <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-ink-100 flex items-center justify-center">
                  <FaRoad className="w-8 h-8 text-ink-400" />
                </div>
                <p className="text-ink-900 text-lg font-medium">
                  No roadmaps yet
                </p>
                <p className="text-ink-500 text-sm mt-1 mb-4">
                  Create your first roadmap to start learning
                </p>
                <button
                  onClick={openCreateRoadmapForm}
                  className="inline-flex items-center gap-2 rounded-xl border border-primary-200 bg-gradient-to-r from-primary-50 to-white px-5 py-2.5 text-sm font-semibold text-primary-700 transition-all hover:border-primary-500 hover:from-primary-500 hover:to-primary-600 hover:text-white"
                >
                  <FaCirclePlus className="w-4 h-4" />
                  Create Your First Roadmap
                </button>
              </div>
            )}
          </div>
        )}
        {/* My Roadmaps Section */}
      </div>
    </div>
  );
}

export default Dashboard;
