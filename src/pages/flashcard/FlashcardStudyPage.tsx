import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { IoArrowBackOutline, IoCheckmarkOutline, IoRefreshOutline } from "react-icons/io5";
import { toast } from "react-toastify";
import { LoadingState } from "../../components/Spinner/Spinner";
import FlashcardService from "../../service/flashcard.service";
import type { FlashcardRating, FlashcardSession } from "../../types/dto/flashcard";
import useStudyHeartbeat from "../../features/classes/useStudyHeartbeat";
import { studyContext } from "../../features/classes/study.service";

const ratingButtons: { rating: FlashcardRating; label: string; className: string }[] = [
  { rating: "NOT_YET", label: "Not yet", className: "border-red-200 text-red-700 hover:bg-red-50" },
  { rating: "HARD", label: "Hard", className: "border-amber-200 text-amber-800 hover:bg-amber-50" },
  { rating: "REMEMBERED", label: "Remembered", className: "border-blue-200 text-blue-800 hover:bg-blue-50" },
];

export default function FlashcardStudyPage() {
  const { sessionId = "" } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState<FlashcardSession | null>(null);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [reviewOnly, setReviewOnly] = useState(false);
  const [error, setError] = useState("");
  const scope = session?.scope;
  const activityKey = scope ? `FLASHCARD:${scope.contentId}` : "";
  useStudyHeartbeat(scope ?? { classId: "", allocationId: "", versionId: "" }, activityKey,
    !!scope && session?.status === "IN_PROGRESS", undefined, undefined,
    () => setError("Không thể ghi nhận hoạt động. Hãy kiểm tra lại quyền truy cập lớp."));

  useEffect(() => {
    let active = true; setSession(null); setIsLoading(true); setFlipped(false); setReviewOnly(false); setError("");
    void FlashcardService.getSession(sessionId)
      .then((response) => {
        if (!active || !response.result) return;
        setSession(response.result);
        setIndex(response.result.currentIndex ?? 0);
      })
      .catch(() => { if (active) toast.error("Unable to open this study session."); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [sessionId]);

  const cards = useMemo(() => {
    if (!session) return [];
    if (!reviewOnly) return session.flashcardSet.cards;
    const progressByCard = new Map(session.progress.map((item) => [item.cardId, item.rating]));
    return session.flashcardSet.cards.filter((card) => progressByCard.get(card.id) !== "REMEMBERED");
  }, [reviewOnly, session]);

  useEffect(() => {
    if (index >= cards.length) setIndex(0);
  }, [cards.length, index]);

  const currentCard = cards[index];
  const currentProgress = session?.progress.find((item) => item.cardId === currentCard?.id);
  const remembered = session?.progress.filter((item) => item.rating === "REMEMBERED").length ?? 0;

  const rate = async (rating: FlashcardRating) => {
    if (!session || !currentCard) return;
    const nextIndex = index + 1 < cards.length ? index + 1 : index;
    try {
      setIsSaving(true);
      const response = await FlashcardService.rateCard(session.id, currentCard.id, rating, nextIndex);
      if (response.result) setSession(response.result);
      setFlipped(false);
      if (index + 1 < cards.length) setIndex(index + 1);
    } catch {
      toast.error("Unable to save your progress.");
    } finally {
      setIsSaving(false);
    }
  };

  const complete = async () => {
    if (!session || isSaving) return;
    try {
      setIsSaving(true);
      await FlashcardService.completeSession(session.id);
      toast.success("Study session completed.");
      navigate("/flashcards/student");
    } catch {
      toast.error("Unable to complete this study session.");
    } finally { setIsSaving(false); }
  };

  if (isLoading) return <LoadingState fullScreen label="Preparing your study session..." />;
  if (!session || !currentCard) return <main className="flex min-h-dvh items-center justify-center bg-stone-50"><div className="text-center"><h1 className="text-xl font-semibold">No cards available to study</h1><button onClick={() => navigate("/flashcards/student")} className="mt-4 text-sm text-blue-700">Back to flashcard sets</button></div></main>;

  const percent = Math.round(((index + 1) / cards.length) * 100);

  return (
    <main className="min-h-dvh bg-stone-50 text-stone-900" data-study-activity={scope ? studyContext(scope, activityKey) : undefined}>
      {scope && <p className="bg-blue-50 p-3 text-center text-sm">Flashcard được giao theo lớp{session.effectiveDeadline ? ` · Hạn ${new Date(session.effectiveDeadline).toLocaleString()}` : ""}</p>}
      {error && <p role="alert" className="p-3 text-red-700">{error}</p>}
      <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 py-5 sm:px-6">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
          <button onClick={() => navigate("/flashcards/student")} className="inline-flex items-center gap-2 text-sm text-stone-600 hover:text-stone-950"><IoArrowBackOutline /> Exit session</button>
          <div className="text-center"><p className="text-sm font-semibold">{session.flashcardSet.title}</p><p className="mt-0.5 text-xs text-stone-500">{index + 1}/{cards.length} · {remembered} remembered</p></div>
          <button onClick={() => { setReviewOnly((value) => !value); setIndex(0); setFlipped(false); }} className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${reviewOnly ? "border-blue-300 bg-blue-50 text-blue-800" : "border-stone-300 bg-white text-stone-700"}`}><IoRefreshOutline /> Review difficult cards</button>
        </header>

        <div className="mt-4 h-1 bg-stone-200"><div className="h-full bg-blue-700 transition-all duration-200" style={{ width: `${percent}%` }} /></div>

        <section className="flex flex-1 flex-col items-center justify-center py-8">
          <button onClick={() => setFlipped((value) => !value)} className="group relative flex min-h-[360px] w-full max-w-3xl items-center justify-center border border-stone-300 bg-white p-8 text-center shadow-[0_12px_40px_rgba(28,25,23,0.08)] transition-transform duration-200 active:scale-[0.995] sm:min-h-[430px] sm:p-14">
            <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-400">{flipped ? "Back" : "Front"}</p><p className="mt-6 whitespace-pre-wrap text-2xl font-medium leading-relaxed sm:text-3xl">{flipped ? currentCard.backContent : currentCard.frontContent}</p>{!flipped && currentCard.hint && <p className="mt-8 text-sm text-stone-500">Hint: {currentCard.hint}</p>}<p className="mt-10 text-xs text-stone-400">Click the card to {flipped ? "see the question" : "reveal the answer"}</p></div>
          </button>

          <div className="mt-6 min-h-16 w-full max-w-3xl">
            {flipped ? <div className="grid grid-cols-3 gap-2">{ratingButtons.map((button) => <button key={button.rating} disabled={isSaving} onClick={() => void rate(button.rating)} className={`rounded-xl border bg-white px-3 py-3 text-sm font-semibold disabled:opacity-40 ${button.className}`}>{button.label}</button>)}</div> : <p className="text-center text-sm text-stone-500">Answer from memory before revealing the back.</p>}
          </div>

          {currentProgress && <p className="mt-3 text-xs text-stone-400">Last rating: {currentProgress.rating === "REMEMBERED" ? "Remembered" : currentProgress.rating === "HARD" ? "Hard" : "Not yet"}</p>}
        </section>

        <footer className="flex items-center justify-between border-t border-stone-200 pt-4"><button disabled={isSaving || index === 0} onClick={() => { setIndex((value) => Math.max(0, value - 1)); setFlipped(false); }} className="rounded-lg border border-stone-300 px-4 py-2 text-sm disabled:opacity-30">Previous card</button><button disabled={isSaving || (!!scope && session.progress.length < session.flashcardSet.cards.length)} onClick={() => void complete()} className="inline-flex items-center gap-2 rounded-lg bg-stone-950 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"><IoCheckmarkOutline /> Complete</button><button disabled={isSaving || index === cards.length - 1} onClick={() => { setIndex((value) => Math.min(cards.length - 1, value + 1)); setFlipped(false); }} className="rounded-lg border border-stone-300 px-4 py-2 text-sm disabled:opacity-30">Next card</button></footer>
      </div>
    </main>
  );
}
