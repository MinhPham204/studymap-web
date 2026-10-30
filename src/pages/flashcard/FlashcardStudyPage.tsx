import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  IoArrowBackOutline,
  IoArrowForwardOutline,
  IoCheckmarkOutline,
  IoRefreshOutline,
  IoSchoolOutline,
} from "react-icons/io5";
import { LuSparkles } from "react-icons/lu";
import { toast } from "react-toastify";
import { LoadingState } from "../../components/Spinner/Spinner";
import FlashcardService from "../../service/flashcard.service";
import type { FlashcardRating, FlashcardSession } from "../../types/dto/flashcard";
import useStudyHeartbeat from "../../features/classes/useStudyHeartbeat";
import { studyContext } from "../../features/classes/study.service";
import { getErrorMessage } from "../../features/learning/utils/error-handler";

const ratingButtons: { rating: FlashcardRating; label: string; className: string }[] = [
  {
    rating: "NOT_YET",
    label: "Not yet",
    className: "border-rose-200 bg-rose-50/50 text-rose-700 hover:bg-rose-100/70 hover:border-rose-300",
  },
  {
    rating: "HARD",
    label: "Hard",
    className: "border-amber-200 bg-amber-50/50 text-amber-800 hover:bg-amber-100/70 hover:border-amber-300",
  },
  {
    rating: "REMEMBERED",
    label: "Remembered",
    className: "border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100/80 hover:border-emerald-300",
  },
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
  useStudyHeartbeat(
    scope ?? { classId: "", allocationId: "", versionId: "" },
    activityKey,
    !!scope && session?.status === "IN_PROGRESS",
    () => setError(""),
    undefined,
    (error) => setError(getErrorMessage(error)),
  );

  useEffect(() => {
    let active = true;
    setSession(null);
    setIsLoading(true);
    setFlipped(false);
    setReviewOnly(false);
    setError("");
    void FlashcardService.getSession(sessionId)
      .then((response) => {
        if (!active || !response.result) return;
        setSession(response.result);
        setIndex(response.result.currentIndex ?? 0);
      })
      .catch(() => {
        if (active) toast.error("Unable to open this study session.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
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
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) return <LoadingState fullScreen label="Preparing your study session..." />;
  if (!session || !currentCard)
    return (
      <main className="flex min-h-dvh items-center justify-center bg-gradient-to-b from-sky-50/40 via-ink-50/40 to-white text-ink-900">
        <div className="rounded-2xl border border-ink-200/80 bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold text-ink-900">No cards available to study</h1>
          <button
            onClick={() => navigate("/flashcards/student")}
            className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-primary-600 bg-primary-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-all hover:bg-primary-700"
          >
            Back to flashcard sets
          </button>
        </div>
      </main>
    );

  const percent = Math.round(((index + 1) / cards.length) * 100);

  return (
    <main
      className="min-h-dvh bg-gradient-to-b from-sky-50/40 via-ink-50/40 to-white text-ink-900"
      data-study-activity={scope ? studyContext(scope, activityKey) : undefined}
    >
      {scope && (
        <div className="border-b border-sky-100 bg-gradient-to-r from-sky-50/90 via-blue-50/60 to-indigo-50/50 px-4 py-2.5 text-center text-xs sm:text-sm font-medium text-sky-900 shadow-2xs flex items-center justify-center gap-2">
          <IoSchoolOutline className="h-4 w-4 text-sky-600" />
          <span>
            Flashcard được giao theo lớp
            {session.effectiveDeadline
              ? ` · Hạn ${new Date(session.effectiveDeadline).toLocaleString()}`
              : ""}
          </span>
        </div>
      )}
      {error && (
        <div className="border-b border-rose-200 bg-rose-50 p-3 text-center text-sm text-rose-700">
          <p role="alert">{error}</p>
        </div>
      )}

      <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 py-5 sm:px-6">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-200/80 pb-4">
          <button
            onClick={() => navigate("/flashcards/student")}
            className="group inline-flex cursor-pointer items-center gap-2 rounded-xl border border-ink-200/70 bg-white px-3 py-1.5 text-xs sm:text-sm font-semibold text-ink-600 shadow-2xs transition-all hover:border-ink-300 hover:bg-ink-50 hover:text-ink-950 active:scale-[0.98]"
          >
            <IoArrowBackOutline className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
            <span>Exit session</span>
          </button>

          <div className="text-center">
            <h1 className="text-sm font-bold text-ink-900 sm:text-base line-clamp-1">
              {session.flashcardSet.title}
            </h1>
            <p className="mt-0.5 text-xs font-medium text-ink-500">
              <span className="font-bold text-primary-700">
                {index + 1}/{cards.length}
              </span>{" "}
              · {remembered} remembered
            </p>
          </div>

          <button
            onClick={() => {
              setReviewOnly((value) => !value);
              setIndex(0);
              setFlipped(false);
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold shadow-2xs transition-all active:scale-[0.98] ${
              reviewOnly
                ? "border-amber-300 bg-amber-50 text-amber-800 ring-2 ring-amber-200/60"
                : "border-ink-200/80 bg-white text-ink-700 hover:border-ink-300 hover:bg-ink-50"
            }`}
          >
            <IoRefreshOutline className={`h-3.5 w-3.5 ${reviewOnly ? "animate-spin" : ""}`} />
            <span>Review difficult cards</span>
          </button>
        </header>

        {/* Progress bar */}
        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-ink-200/60">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 via-primary-500 to-indigo-600 transition-all duration-300 ease-out"
            style={{ width: `${percent}%` }}
          />
        </div>

        {/* The Card */}
        <section className="flex flex-1 flex-col items-center justify-center py-6 sm:py-10">
          <button
            type="button"
            onClick={() => setFlipped((value) => !value)}
            className="group relative flex min-h-[380px] w-full max-w-3xl cursor-pointer flex-col justify-between rounded-3xl border border-sky-100/90 bg-white p-7 text-center shadow-[0_16px_50px_-12px_rgba(14,165,233,0.12),0_4px_16px_-4px_rgba(15,23,42,0.06)] transition-all duration-300 hover:border-sky-300 hover:shadow-[0_20px_60px_-12px_rgba(14,165,233,0.18)] active:scale-[0.995] sm:min-h-[440px] sm:p-12"
          >
            {/* Top Card Badge / Meta */}
            <div className="flex w-full items-center justify-between">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider ${
                  flipped
                    ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border border-sky-200 bg-sky-50 text-sky-700"
                }`}
              >
                {flipped ? "Back" : "Front"}
              </span>
              <span className="text-xs font-semibold text-ink-400">
                Thẻ {index + 1} / {cards.length}
              </span>
            </div>

            {/* Card Center Content */}
            <div className="my-auto py-6">
              <p className="whitespace-pre-wrap text-2xl font-semibold leading-relaxed tracking-tight text-ink-900 sm:text-3xl lg:text-4xl">
                {flipped ? currentCard.backContent : currentCard.frontContent}
              </p>

              {!flipped && currentCard.hint && (
                <div className="mt-6 inline-flex items-center gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 px-4 py-2 text-xs sm:text-sm font-medium text-amber-800 shadow-2xs">
                  <LuSparkles className="h-4 w-4 shrink-0 text-amber-600" />
                  <span>Hint: {currentCard.hint}</span>
                </div>
              )}
            </div>

            {/* Card Bottom Prompt */}
            <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-ink-400 transition-colors group-hover:text-primary-600">
              <IoRefreshOutline className="h-3.5 w-3.5 transition-transform duration-500 group-hover:rotate-180" />
              <span>Click the card to {flipped ? "see the question" : "reveal the answer"}</span>
            </div>
          </button>

          {/* Rating Buttons / Prompt */}
          <div className="mt-6 min-h-16 w-full max-w-3xl">
            {flipped ? (
              <div className="grid grid-cols-3 gap-3">
                {ratingButtons.map((button) => (
                  <button
                    key={button.rating}
                    type="button"
                    disabled={isSaving}
                    onClick={() => void rate(button.rating)}
                    className={`cursor-pointer rounded-2xl border px-4 py-3.5 text-sm font-bold shadow-2xs transition-all hover:shadow-xs active:scale-[0.98] disabled:opacity-40 ${button.className}`}
                  >
                    {button.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex items-center justify-center gap-1.5 text-center text-xs sm:text-sm text-ink-500">
                <LuSparkles className="h-4 w-4 text-primary-500" />
                <span>Answer from memory before revealing the back.</span>
              </div>
            )}
          </div>

          {currentProgress && (
            <div className="mt-3 flex items-center gap-1.5 text-xs text-ink-500">
              <span>Last rating:</span>
              <span
                className={`rounded-md px-2 py-0.5 font-semibold ${
                  currentProgress.rating === "REMEMBERED"
                    ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                    : currentProgress.rating === "HARD"
                      ? "border border-amber-200 bg-amber-50 text-amber-700"
                      : "border border-rose-200 bg-rose-50 text-rose-700"
                }`}
              >
                {currentProgress.rating === "REMEMBERED"
                  ? "Remembered"
                  : currentProgress.rating === "HARD"
                    ? "Hard"
                    : "Not yet"}
              </span>
            </div>
          )}
        </section>

        {/* Footer actions */}
        <footer className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-ink-200/80 pt-4 pb-2">
          <button
            type="button"
            disabled={isSaving || index === 0}
            onClick={() => {
              setIndex((value) => Math.max(0, value - 1));
              setFlipped(false);
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-ink-200/80 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-ink-700 shadow-2xs transition-all hover:border-ink-300 hover:bg-ink-50 hover:text-ink-950 disabled:cursor-not-allowed disabled:opacity-30"
          >
            <IoArrowBackOutline className="h-4 w-4" />
            <span>Previous card</span>
          </button>

          <button
            type="button"
            disabled={isSaving || (!!scope && session.progress.length < session.flashcardSet.cards.length)}
            onClick={() => void complete()}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-xs transition-all hover:from-emerald-700 hover:to-teal-700 hover:shadow-sm active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <IoCheckmarkOutline className="h-4 w-4" />
            <span>Complete</span>
          </button>

          <button
            type="button"
            disabled={isSaving || index === cards.length - 1}
            onClick={() => {
              setIndex((value) => Math.min(cards.length - 1, value + 1));
              setFlipped(false);
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-ink-200/80 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-ink-700 shadow-2xs transition-all hover:border-ink-300 hover:bg-ink-50 hover:text-ink-950 disabled:cursor-not-allowed disabled:opacity-30"
          >
            <span>Next card</span>
            <IoArrowForwardOutline className="h-4 w-4" />
          </button>
        </footer>
      </div>
    </main>
  );
}
