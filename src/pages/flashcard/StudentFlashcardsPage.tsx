import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  IoArrowBackOutline,
  IoLayersOutline,
  IoSearchOutline,
  IoSchoolOutline,
} from "react-icons/io5";
import { LuBookOpen, LuClock } from "react-icons/lu";
import { toast } from "react-toastify";
import { LoadingState } from "../../components/Spinner/Spinner";
import FlashcardService from "../../service/flashcard.service";
import type { FlashcardSet } from "../../types/dto/flashcard";

export default function StudentFlashcardsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [sets, setSets] = useState<FlashcardSet[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roadmapFilter, setRoadmapFilter] = useState(searchParams.get("roadmapId") ?? "all");

  useEffect(() => {
    void FlashcardService.getAvailableSets()
      .then((response) => setSets(response.result ?? []))
      .catch(() => toast.error("Unable to load your assigned flashcards."))
      .finally(() => setIsLoading(false));
  }, []);

  const filteredSets = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    const selectedRoadmapId = roadmapFilter === "all" ? null : roadmapFilter;
    return sets.filter((set) => {
      const matchesSearch =
        !keyword ||
        [set.title, set.description, set.roadmapName, set.className].some((value) =>
          value?.toLowerCase().includes(keyword),
        );
      const matchesRoadmap = !selectedRoadmapId || set.roadmapId === selectedRoadmapId;
      return matchesSearch && matchesRoadmap;
    });
  }, [roadmapFilter, search, sets]);

  const roadmapOptions = useMemo(() => {
    const seen = new Set<string>();
    return sets.filter((set) => {
      if (!set.roadmapId || seen.has(set.roadmapId)) return false;
      seen.add(set.roadmapId);
      return true;
    });
  }, [sets]);

  useEffect(() => {
    const nextRoadmapId = searchParams.get("roadmapId") ?? "all";
    setRoadmapFilter(nextRoadmapId);
  }, [searchParams]);

  useEffect(() => {
    const nextParams = new URLSearchParams(searchParams);
    if (roadmapFilter === "all") {
      nextParams.delete("roadmapId");
    } else {
      nextParams.set("roadmapId", roadmapFilter);
    }
    setSearchParams(nextParams, { replace: true });
  }, [roadmapFilter, searchParams, setSearchParams]);

  const begin = async (set: FlashcardSet) => {
    try {
      if (set.progress?.activeSessionId) {
        navigate(`/flashcards/study/${set.progress.activeSessionId}`);
        return;
      }
      const response = await FlashcardService.startSession(set.id, set.scope);
      if (response.result) navigate(`/flashcards/study/${response.result.id}`);
    } catch {
      toast.error("This flashcard set is not available yet.");
    }
  };

  if (isLoading) return <LoadingState fullScreen label="Loading flashcards..." />;

  return (
    <main className="min-h-dvh bg-gradient-to-b from-sky-50/40 via-ink-50/40 to-white text-ink-900">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="border-b border-ink-200/80 pb-6">
          <button
            onClick={() => navigate("/dashboard")}
            className="group inline-flex items-center gap-2 rounded-xl border border-ink-200/70 bg-white px-3 py-1.5 text-xs sm:text-sm font-semibold text-ink-600 shadow-2xs transition-all hover:border-ink-300 hover:bg-ink-50 hover:text-ink-950 active:scale-[0.98] cursor-pointer"
          >
            <IoArrowBackOutline className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
            <span>Back to dashboard</span>
          </button>

          <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-100/80 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-sky-800 shadow-2xs">
                <IoLayersOutline className="h-3.5 w-3.5 text-sky-600" />
                <span>Student workspace</span>
              </div>
              <h1 className="mt-3 text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl lg:text-4xl">
                Your flashcards
              </h1>
              <p className="mt-2 text-sm text-ink-600 leading-relaxed">
                Study each set at your own pace and focus on the cards that need more practice.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <label className="relative block">
                <IoSearchOutline className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search flashcard sets"
                  className="w-full rounded-xl border border-ink-200/80 bg-white py-2.5 pl-10 pr-4 text-sm text-ink-900 shadow-2xs outline-none transition-all placeholder:text-ink-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 sm:w-72"
                />
              </label>

              <select
                value={roadmapFilter}
                onChange={(e) => setRoadmapFilter(e.target.value)}
                className="cursor-pointer rounded-xl border border-ink-200/80 bg-white px-3.5 py-2.5 text-sm font-medium text-ink-800 shadow-2xs outline-none transition-all focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 sm:w-64"
              >
                <option value="all">All roadmaps</option>
                {roadmapOptions.map((set) => (
                  <option key={set.roadmapId} value={set.roadmapId ?? ""}>
                    {set.roadmapName || "Unnamed roadmap"}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </header>

        {filteredSets.length === 0 ? (
          <section className="mt-12 flex min-h-96 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-ink-200 bg-white/60 p-8 text-center shadow-2xs backdrop-blur-xs">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-sky-100 bg-sky-50 text-sky-600 shadow-2xs">
              <IoLayersOutline className="text-2xl" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-ink-900">No flashcard sets found</h2>
            <p className="mt-1.5 max-w-md text-sm text-ink-500">
              Sets published by your teacher will appear here. Try adjusting your search query or filters.
            </p>
          </section>
        ) : (
          <section className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredSets.map((set) => {
              const progress = set.progress;
              const percent = set.cardCount
                ? Math.round(((progress?.reviewedCards ?? 0) / set.cardCount) * 100)
                : 0;

              return (
                <article
                  key={`${set.scope?.allocationId ?? "source"}:${set.scope?.versionId ?? ""}:${set.id}`}
                  className="group relative flex min-h-80 flex-col rounded-2xl border border-ink-200/80 bg-white p-5 shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:border-sky-300 hover:shadow-md"
                >
                  {/* Class assignment tag with deadline */}
                  {set.className && (
                    <div className="mb-3 flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 font-semibold text-sky-800">
                        <IoSchoolOutline className="h-3.5 w-3.5 text-sky-600" />
                        Lớp {set.className}
                      </span>
                      {set.effectiveDeadline && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200/80 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                          <LuClock className="h-3 w-3 text-amber-600" />
                          Hạn {new Date(set.effectiveDeadline).toLocaleString()}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Roadmap name & card count */}
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1 rounded-md border border-ink-100 bg-ink-50 px-2 py-0.5 text-xs font-semibold text-ink-700">
                      <LuBookOpen className="h-3 w-3 text-primary-500" />
                      <span className="max-w-[180px] truncate">{set.roadmapName || "Roadmap"}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-700">
                      <IoLayersOutline className="h-3 w-3" />
                      {set.cardCount} cards
                    </span>
                  </div>

                  {/* Title & Description */}
                  <h2 className="mt-4 text-lg font-bold text-ink-900 transition-colors line-clamp-2 group-hover:text-primary-700">
                    {set.title}
                  </h2>
                  <p className="mt-2 text-xs sm:text-sm leading-relaxed text-ink-600 line-clamp-3">
                    {set.description || "Review this topic with a focused flashcard set."}
                  </p>

                  {/* Progress bar & Action button */}
                  <div className="mt-auto pt-6">
                    <div className="mb-2 flex items-center justify-between text-xs">
                      <span className="font-medium text-ink-600">
                        {progress?.reviewedCards ?? 0}/{set.cardCount} reviewed
                      </span>
                      <span className="font-bold text-primary-700">{percent}%</span>
                    </div>

                    <div className="h-2 w-full overflow-hidden rounded-full bg-ink-100">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-500 to-primary-600 transition-all duration-500"
                        style={{ width: `${percent}%` }}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => void begin(set)}
                      className="mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-primary-700 hover:shadow-sm active:scale-[0.98]"
                    >
                      {progress?.activeSessionId
                        ? "Continue studying"
                        : progress?.completed
                          ? "Study again"
                          : "Start studying"}
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </div>
    </main>
  );
}
