import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { IoArrowBackOutline, IoLayersOutline, IoSearchOutline } from "react-icons/io5";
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
      const matchesSearch = !keyword || [set.title, set.description, set.roadmapName].some((value) => value?.toLowerCase().includes(keyword));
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
      const response = await (set.allocationId ? FlashcardService.startSession(set.id, set.allocationId, set.logicalActivityId ?? undefined) : FlashcardService.startSession(set.id));
      if (response.result) navigate(`/flashcards/study/${response.result.id}`);
    } catch {
      toast.error("This flashcard set is not available yet.");
    }
  };

  if (isLoading) return <LoadingState fullScreen label="Loading flashcards..." />;

  return (
    <main className="min-h-dvh bg-stone-50 text-stone-900">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="border-b border-stone-200 pb-6">
          <button onClick={() => navigate("/dashboard")} className="inline-flex items-center gap-2 text-sm text-stone-600 hover:text-stone-950"><IoArrowBackOutline /> Back to dashboard</button>
          <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">Student workspace</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Your flashcards</h1><p className="mt-2 text-sm text-stone-600">Study each set at your own pace and focus on the cards that need more practice.</p></div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <label className="relative block">
                <IoSearchOutline className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search flashcard sets"
                  className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-blue-600 sm:w-72"
                />
              </label>
              <select
                value={roadmapFilter}
                onChange={(e) => setRoadmapFilter(e.target.value)}
                className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-blue-600 sm:w-64"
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
          <section className="mt-8 flex min-h-96 flex-col items-center justify-center border border-dashed border-stone-300 bg-white p-8 text-center"><IoLayersOutline className="text-4xl text-stone-400" /><h2 className="mt-4 text-lg font-semibold">No flashcard sets found</h2><p className="mt-2 text-sm text-stone-500">Sets published by your teacher will appear here.</p></section>
        ) : (
          <section className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredSets.map((set) => {
              const progress = set.progress;
              const percent = set.cardCount ? Math.round(((progress?.reviewedCards ?? 0) / set.cardCount) * 100) : 0;
              return <article key={`${set.allocationId ?? "self"}:${set.logicalActivityId ?? set.id}`} className="flex min-h-72 flex-col border border-stone-200 bg-white p-5 transition-colors hover:border-blue-300">
                <div className="flex items-center justify-between gap-3"><span className="text-xs font-medium text-blue-700">{set.roadmapName || "Roadmap"}</span><span className="text-xs text-stone-500">{set.cardCount} cards</span></div>
                <h2 className="mt-5 text-xl font-semibold">{set.title}</h2><p className="mt-2 line-clamp-3 text-sm leading-6 text-stone-600">{set.description || "Review this topic with a focused flashcard set."}</p>
                {set.allocationId && <p className="mt-2 text-sm text-[var(--foreground-muted)]">{set.className || "Class learning"} · {set.effectiveDeadlineAt ? `Due ${new Date(set.effectiveDeadlineAt).toLocaleString()}` : "No deadline"}</p>}
                <div className="mt-auto pt-6"><div className="mb-2 flex justify-between text-xs text-stone-500"><span>{progress?.reviewedCards ?? 0}/{set.cardCount} reviewed</span><span>{percent}%</span></div><div className="h-1.5 bg-stone-100"><div className="h-full bg-blue-700 transition-all" style={{ width: `${percent}%` }} /></div><button onClick={() => void begin(set)} className="mt-5 w-full rounded-xl bg-stone-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-stone-800">{progress?.activeSessionId ? "Continue studying" : progress?.completed ? "Study again" : "Start studying"}</button></div>
              </article>;
            })}
          </section>
        )}
      </div>
    </main>
  );
}
