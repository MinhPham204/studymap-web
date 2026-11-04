import { useEffect, useState } from "react";
import { ArrowLeft, BookOpenCheck, ClipboardCheck, Copy, Layers3, LockKeyhole } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { ContentLibraryService, type LibraryPreview } from "../../service/content-library.service";
import type { CopyAssetKind } from "./copy-working-copy";

const icons = { QUIZ: BookOpenCheck, ASSIGNMENT: ClipboardCheck, FLASHCARD: Layers3 };
const labels = { QUIZ: "Quiz", ASSIGNMENT: "Assignment", FLASHCARD: "Flashcard set" };

function isCopyAssetKind(value: string | undefined): value is CopyAssetKind {
  return value === "QUIZ" || value === "ASSIGNMENT" || value === "FLASHCARD";
}

export default function ContentAssetPreviewPage() {
  const { kind: rawKind, assetId = "" } = useParams();
  const navigate = useNavigate();
  const kind = rawKind?.toUpperCase();
  const [asset, setAsset] = useState<LibraryPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    if (!isCopyAssetKind(kind) || !assetId) {
      setError("This content link is not valid.");
      setLoading(false);
      return () => { active = false; };
    }
    setLoading(true);
    setError("");
    const load = async () => {
      try {
        const response = await ContentLibraryService.preview(kind, assetId);
        if (active) setAsset(response.result);
      } catch {
        if (active) setError("This content is unavailable or you no longer have permission to view it.");
      } finally { if (active) setLoading(false); }
    };
    void load();
    return () => { active = false; };
  }, [kind, assetId]);

  const Icon = isCopyAssetKind(kind) ? icons[kind] : LockKeyhole;
  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-8 text-ink-900 sm:px-6 lg:px-8">
      <button type="button" onClick={() => navigate("/content-library")} className="group inline-flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold text-ink-600 transition hover:bg-white hover:text-primary-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600">
        <ArrowLeft aria-hidden="true" size={17} className="transition-transform group-hover:-translate-x-0.5" /> Back to Content Library
      </button>
      {loading ? <div role="status" className="mt-8 rounded-3xl border border-ink-200 bg-white p-8 shadow-sm"><p className="animate-pulse text-sm font-medium text-ink-600">Loading {labels[isCopyAssetKind(kind) ? kind : "QUIZ"].toLowerCase()} preview…</p></div>
        : error || !asset ? <section role="alert" className="mt-8 rounded-3xl border border-amber-200 bg-amber-50 p-8 text-amber-950"><div className="flex items-start gap-3"><LockKeyhole className="mt-1" size={20}/><div><h1 className="text-xl font-bold">Preview unavailable</h1><p className="mt-2 text-sm leading-6">{error || "The requested content could not be found."}</p></div></div></section>
          : <>
            <header className="mt-7 rounded-3xl border border-ink-200 bg-gradient-to-br from-white via-white to-primary-50/70 p-6 shadow-sm sm:p-9">
              <div className="flex flex-wrap items-start justify-between gap-6"><div className="flex min-w-0 items-start gap-4"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-100 text-primary-800"><Icon aria-hidden="true" size={23}/></span><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-primary-700">Read-only preview · {labels[isCopyAssetKind(kind) ? kind : "QUIZ"]}</p><h1 className="mt-2 break-words text-2xl font-bold tracking-tight sm:text-3xl">{asset.title}</h1><p className="mt-3 max-w-2xl whitespace-pre-wrap text-sm leading-6 text-ink-600">{asset.description || "No description provided."}</p></div></div>
                {isCopyAssetKind(kind) && <button type="button" onClick={() => navigate(`/content-library/copy/${kind}/${encodeURIComponent(assetId)}`)} className="inline-flex items-center gap-2 rounded-xl bg-primary-700 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-primary-800 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 motion-reduce:transform-none"><Copy aria-hidden="true" size={16}/>Copy to edit</button>}
              </div>
              <p className="mt-6 flex items-center gap-2 border-t border-primary-100 pt-4 text-xs font-medium text-ink-500"><LockKeyhole aria-hidden="true" size={14}/>Viewing does not change the source content.</p>
            </header>
            {kind === "QUIZ" && <section aria-label="Quiz questions" className="mt-6 space-y-4">{asset.questions?.length ? asset.questions.map((question, index) => <article key={question.id} className="rounded-2xl border border-ink-200 bg-white p-5 shadow-sm transition hover:border-primary-200 hover:shadow-md sm:p-6"><div className="flex items-center justify-between gap-3"><span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-bold text-primary-800">Question {index + 1}</span><span className="text-xs font-semibold text-ink-500">{question.points} points</span></div><h2 className="mt-4 whitespace-pre-wrap font-semibold leading-7">{question.questionText}</h2>{question.imageUrl && <img src={question.imageUrl} alt="Question illustration" className="mt-4 max-h-80 max-w-full rounded-xl border border-ink-100 object-contain"/>}{question.codeSnippet && <pre className="mt-3 overflow-x-auto rounded-xl bg-ink-900 p-4 text-sm text-white">{question.codeSnippet}</pre>}{question.options?.length ? <ul className="mt-4 grid gap-2 sm:grid-cols-2">{question.options.map((option) => <li key={option.id} className={`rounded-xl border p-3 text-sm ${option.isCorrect ? "border-green-200 bg-green-50 text-green-900" : "border-ink-100 bg-ink-50/60 text-ink-700"}`}>{option.optionText}{option.isCorrect && <span className="ml-2 text-xs font-bold">· Correct answer</span>}</li>)}</ul> : <p className="mt-4 rounded-xl bg-green-50 p-3 text-sm text-green-900">Accepted answer: {question.correctAnswer}</p>}{question.explanation && <p className="mt-4 rounded-xl bg-blue-50 p-3 text-sm leading-6 text-blue-900">{question.explanation}</p>}</article>) : <p className="rounded-2xl border border-dashed border-ink-300 bg-white p-8 text-center text-sm text-ink-600">This quiz has no questions yet.</p>}</section>}
            {kind === "ASSIGNMENT" && <section className="mt-6 rounded-2xl border border-ink-200 bg-white p-6 shadow-sm"><p className="text-xs font-bold uppercase tracking-wider text-primary-700">Submission format</p><p className="mt-2 text-lg font-semibold">{asset.assignmentType === "FILE_UPLOAD" || asset.assignmentType === "FILE" ? "File upload" : "Written response"}</p><p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-ink-700">{asset.description || "No assignment instructions provided."}</p>{asset.fileUrl && <a href={asset.fileUrl} target="_blank" rel="noreferrer" className="mt-5 inline-flex items-center rounded-xl border border-primary-200 px-4 py-2.5 text-sm font-semibold text-primary-800 transition hover:bg-primary-50 hover:shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600">View attached resource</a>}</section>}
            {kind === "FLASHCARD" && <section aria-label="Flashcards" className="mt-6 grid gap-4 sm:grid-cols-2">{asset.cards?.length ? asset.cards.map((card, index) => <article key={card.id} className="rounded-2xl border border-ink-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-md motion-reduce:transform-none"><p className="text-xs font-bold uppercase tracking-wider text-primary-700">Card {index + 1}</p><h2 className="mt-3 whitespace-pre-wrap font-semibold leading-6">{card.frontContent}</h2><div className="my-4 h-px bg-ink-100"/><p className="whitespace-pre-wrap text-sm leading-6 text-ink-700">{card.backContent}</p>{card.hint && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">Hint · {card.hint}</p>}</article>) : <p className="col-span-full rounded-2xl border border-dashed border-ink-300 bg-white p-8 text-center text-sm text-ink-600">This set has no cards yet.</p>}</section>}
          </>}
    </main>
  );
}
