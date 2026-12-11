import CreationDialog from "../../features/learning/knowledge-check/CreationDialog";
import { MaterialsWorkspace } from "../LearningMaterialsPage";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Archive, ClipboardCheck, Copy, ExternalLink, Layers3, Paperclip, PencilLine, Sparkles, X } from "lucide-react";
import { ContentLibraryService, type LibraryAsset, type LibraryPage } from "../../service/content-library.service";
import { CreateQuizModal } from "../../features/roadmap/components/quizz/CreateQuizModal";
import LearningActivityStartDialog from "../../features/learning/components/LearningActivityStartDialog";
import type { RoadmapResponse } from "../../types/dto/roadmap.dto";
import type { KnowledgeCheckDraft } from "../../features/learning/knowledge-check/knowledge-check-draft";
import { toQuizQuestionCopies } from "../../features/learning/knowledge-check/knowledge-check-quiz-adapter";

type Kind = LibraryAsset["assetType"];
type Props = { kind: Kind; refreshKey: number; busy: boolean; roadmaps: RoadmapResponse[]; onCountChange: (count: number) => void; onPublished?: () => void; onOpen: (asset: LibraryAsset) => void; onAttach: (asset: LibraryAsset) => void; onCopy: (asset: LibraryAsset) => void; onRemove: (asset: LibraryAsset) => void; onCreate: (kind: Kind, title: string, description: string, assignmentType: "TEXT_SUBMISSION" | "FILE_UPLOAD", durationMinutes?: number) => Promise<void> };
const titles: Record<Kind, string> = { ASSIGNMENT: "Assignments", QUIZ: "Quizzes", FLASHCARD: "Flashcards" };
const descriptions: Record<Kind, string> = { ASSIGNMENT: "Create and reuse work with a clear submission format.", QUIZ: "Build question sets, then open them to add and edit questions.", FLASHCARD: "Create a set, then open it to add and edit cards." };

export default function ContentLibraryGroup({ kind, refreshKey, busy, roadmaps, onCountChange, onPublished, onOpen, onAttach, onCopy, onRemove, onCreate }: Props) {
  const navigate = useNavigate();
  const location = useLocation();
  const [query, setQuery] = useState(""); const [pageIndex, setPageIndex] = useState(0); const [page, setPage] = useState<LibraryPage | null>(null);
  const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [creation, setCreation] = useState<"choose" | "manual" | "ai" | null>(null);
  const [aiActive, setAiActive] = useState(false);
  const close = () => setCreation(null);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (kind !== "FLASHCARD" || params.get("create") !== "ai") return;
    setAiActive(false); setCreation("ai");
    params.delete("create");
    navigate({ pathname: location.pathname, search: params.toString() }, { replace: true });
  }, [kind, location.pathname, location.search, navigate]);
  const closeAi = () => {
    if (!aiActive || window.confirm("There are unsaved changes or an operation in progress. Close this dialog?")) close();
  };
  const handleAiQuizGenerated = (result: KnowledgeCheckDraft, lessonTitle?: string) => {
    setAiActive(false);
    setCreation(null);
    navigate("/quizzes/new/questions", {
      state: {
        pendingQuizCreation: {
          context: "LIBRARY",
          requestId: crypto.randomUUID(),
          quiz: { title: `${lessonTitle || "AI-generated"} Quiz`, durationMinutes: 20, visible: false },
        },
        copyQuizQuestions: toQuizQuestionCopies(result.items),
      },
    });
  };
  const handleAiFlashcardsGenerated = (result: KnowledgeCheckDraft, lessonTitle?: string) => {
    setAiActive(false);
    setCreation(null);
    navigate("/flashcards/teacher/new", {
      state: {
        pendingRoadmapFlashcard: {
          context: "LIBRARY",
          title: `${lessonTitle || "AI-generated"} Flashcards`,
          description: lessonTitle ? `Generated from ${lessonTitle}` : "Generated with AI",
          sourceTitle: lessonTitle,
          initialCards: result.items.filter(item => item.type === "FLASHCARD").map(item => ({
            frontContent: item.prompt, backContent: item.answer, hint: item.explanation,
          })),
        },
      },
    });
  };
  useEffect(() => { let active = true; setLoading(true); setError(""); void ContentLibraryService.list(kind, query, pageIndex, 50).then((response) => { if (active) { const next = response.result ?? null; setPage(next); onCountChange(next?.totalElements ?? 0); } }).catch(() => { if (active) { setPage(null); setError("We couldn't load this group. Try again."); } }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [kind, query, pageIndex, refreshKey, onCountChange]);
  return <section aria-labelledby={`library-${kind}`} className="overflow-hidden rounded-3xl border border-ink-200 bg-white shadow-sm transition duration-200 hover:border-primary-200 hover:shadow-lg motion-reduce:transition-none">
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-ink-100 bg-gradient-to-r from-primary-50/70 to-white p-5 sm:p-6"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-primary-700">Reusable content</p><h2 id={`library-${kind}`} className="mt-1 text-xl font-bold text-ink-900">{titles[kind]}</h2><p className="mt-1 text-sm text-ink-600">{descriptions[kind]}</p></div><button type="button" onClick={() => setCreation(kind === "ASSIGNMENT" ? "manual" : "choose")} className="rounded-xl bg-primary-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-primary-800 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 motion-reduce:transform-none motion-reduce:transition-none">{`Create ${kind === "QUIZ" ? "Quiz" : kind === "ASSIGNMENT" ? "Assignment" : "Flashcard set"}`}</button></header>
    {creation === "choose" && kind === "FLASHCARD" && (
      <CreationDialog title="Create Flashcard set" onClose={close} wide className="!max-w-[725px] font-sans">
        <div className="space-y-6 p-5 sm:p-10">
          <header className="flex items-start justify-between gap-4">
            <div><h3 className="text-3xl font-bold">Create Flashcard set</h3><p className="mt-2 text-sm text-[var(--foreground-muted)]">Choose how to create your flashcard set.</p></div>
            <button type="button" aria-label="Close" onClick={close} className="rounded-lg p-2 hover:bg-[var(--surface-muted)]"><X size={20} /></button>
          </header>
          <div className="grid gap-4 sm:grid-cols-2">
            <button type="button" aria-label="Manual" onClick={() => setCreation("manual")} className="flex flex-col items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-5 text-left hover:border-[var(--accent)] focus-visible:outline-2">
              <PencilLine aria-hidden="true" size={44} className="rounded-lg bg-[var(--surface)] p-2 text-[var(--accent)]" />
              <strong className="text-xl">Manual</strong><span className="text-sm">Write front and back cards yourself.</span>
              <span className="mt-auto w-full pt-4 text-sm font-semibold">Start blank →</span>
            </button>
            <button type="button" aria-label="Generate with AI" onClick={() => { setAiActive(false); setCreation("ai"); }} className="flex flex-col items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-5 text-left hover:border-[var(--accent)] focus-visible:outline-2">
              <Layers3 aria-hidden="true" size={44} className="rounded-lg bg-[var(--surface)] p-2 text-[var(--accent)]" />
              <strong className="text-xl">Generate from lesson</strong><span className="text-sm">Extract key concepts and definitions from a lesson, then review and edit.</span>
              <span className="mt-auto w-full pt-4 text-sm font-semibold text-[var(--accent)]">Select source lesson →</span>
            </button>
          </div>
          <p className="rounded-lg bg-[var(--surface-muted)] p-4 text-sm text-[var(--foreground-muted)]">Review and edit the generated cards before saving. Closing this flow discards the unsaved set.</p>
          <div className="flex justify-end"><button type="button" className="rounded-lg px-4 py-2 hover:bg-[var(--surface-muted)]" onClick={close}>Cancel</button></div>
        </div>
      </CreationDialog>
    )}
    {creation === "choose" && kind === "QUIZ" && (
      <CreationDialog title="Create Quiz" onClose={close} wide className="!max-w-[720px] font-sans">
        <div className="space-y-7 p-5 sm:p-9">
          <header className="flex justify-between gap-4">
            <div><h3 className="text-4xl font-bold">Create Quiz</h3><p className="mt-1 text-[var(--foreground-muted)]">Choose how to create your quiz.</p></div>
            <button type="button" aria-label="Close" onClick={close} className="self-start rounded-lg p-2 hover:bg-[var(--surface-muted)]"><X size={20} /></button>
          </header>
          <div className="grid gap-4 sm:grid-cols-2">
            <button type="button" aria-label="Manual" onClick={() => setCreation("manual")} className="flex flex-col items-start gap-3 rounded-xl border border-[var(--border)] p-5 text-left hover:bg-[var(--surface-muted)] focus-visible:outline-2">
              <PencilLine aria-hidden="true" size={44} className="rounded-lg bg-[var(--surface-muted)] p-2 text-[var(--accent)]" />
              <strong className="text-xl">Manual</strong><span className="text-sm text-[var(--foreground-muted)]">Write and edit your own questions.</span>
              <span className="mt-auto pt-2 text-sm font-semibold text-[var(--accent)]">Continue manually →</span>
            </button>
            <button type="button" aria-label="Generate with AI" onClick={() => { setAiActive(false); setCreation("ai"); }} className="flex flex-col items-start gap-3 rounded-xl border border-[var(--border)] p-5 text-left hover:bg-[var(--surface-muted)] focus-visible:outline-2">
              <Sparkles aria-hidden="true" size={44} className="rounded-lg bg-[var(--surface-muted)] p-2 text-[var(--accent)]" />
              <strong className="text-xl">Generate from lesson</strong><span className="text-sm text-[var(--foreground-muted)]">Create questions automatically from a lesson, then review and edit.</span>
              <span className="mt-auto pt-2 text-sm font-semibold text-[var(--accent)]">Start with lesson →</span>
            </button>
          </div>
          <button type="button" className="rounded-lg px-4 py-2 hover:bg-[var(--surface-muted)]" onClick={close}>Cancel</button>
        </div>
      </CreationDialog>
    )}
    {creation === "ai" && kind !== "ASSIGNMENT" && (
      <CreationDialog title={kind === "QUIZ" ? "Generate Quiz with AI" : "Generate Flashcards with AI"} onClose={closeAi} wide className={kind === "QUIZ" ? "!max-w-[790px] font-sans" : "!max-w-[960px] font-sans"}>
        <div className={"pt-6 sm:pt-7"}>
          <header className="flex items-start gap-3 px-5 sm:px-10">
            <span className="mt-1 rounded bg-indigo-100 p-2 text-[var(--accent)]"><Sparkles size={20} aria-hidden="true" /></span>
            <div className="flex-1"><h3 className="text-3xl font-bold leading-none">{kind === "QUIZ" ? "Generate Quiz" : "Generate Flashcards"}</h3><p className="mt-2 text-sm text-[var(--foreground-muted)]">{kind === "QUIZ" ? "Select a lesson to generate questions." : "Generate front and back study cards from lesson content."}</p></div>
            <button type="button" aria-label="Close" className="rounded p-2 hover:bg-[var(--surface-muted)]" onClick={closeAi}><X size={18} /></button>
          </header>
          <MaterialsWorkspace embedded libraryCreation kind={kind} onActivityChange={setAiActive} onDone={closeAi} onPublished={onPublished} onQuizGenerated={kind === "QUIZ" ? handleAiQuizGenerated : undefined} onFlashcardsGenerated={kind === "FLASHCARD" ? handleAiFlashcardsGenerated : undefined} />
        </div>
      </CreationDialog>
    )}
    {kind === "QUIZ" && <CreateQuizModal isOpen={creation === "manual"} onClose={() => close()} isCreating={busy} contextLabel="Content Library" onCreate={async (data) => { await onCreate(kind, data.title, data.description ?? "", "TEXT_SUBMISSION", data.durationMinutes); close(); }} />}
    {creation === "manual" && kind !== "QUIZ" && <LearningActivityStartDialog type={kind} roadmaps={roadmaps} roadmapOptional={kind === "FLASHCARD"} hideRoadmap={kind === "ASSIGNMENT"} dialogClassName="font-sans" onClose={() => close()} onContinue={async (data) => {
      if (kind === "FLASHCARD") {
        const selectedRoadmap = roadmaps.find(roadmap => roadmap.id === data.roadmapId);
        navigate("/flashcards/teacher/new", { state: { pendingRoadmapFlashcard: {
          context: selectedRoadmap ? "ROADMAP_EDITOR" : "LIBRARY", roadmapId: selectedRoadmap?.id,
          roadmapName: selectedRoadmap?.name, title: data.title, description: data.description,
        } } });
      } else {
        await onCreate(kind, data.title, data.description, data.assignmentType);
      }
      close();
    }} />}
    <label className="block p-5 pb-2 text-sm font-semibold text-ink-800">Search {titles[kind].toLowerCase()}<input value={query} onChange={(event) => { setQuery(event.target.value); setPageIndex(0); }} placeholder="Search by title" className="mt-1 w-full rounded-xl border border-ink-300 px-4 py-3 shadow-sm transition focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-100" /></label>
    {error ? <p role="alert" className="m-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p> : loading ? <p className="p-6 text-sm text-ink-600">Loading {titles[kind].toLowerCase()}…</p> : !page?.data.length ? <div className="p-8 text-center"><p className="font-semibold">No {titles[kind].toLowerCase()} found</p><p className="mt-1 text-sm text-ink-600">Create one here or adjust your search.</p></div> : <ul className="grid gap-4 p-5 sm:grid-cols-2">{page.data.map((asset) => <li key={asset.id} className="group flex min-h-64 flex-col rounded-2xl border border-ink-200 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-primary-300 hover:shadow-lg focus-within:border-primary-300 focus-within:shadow-md motion-reduce:transform-none motion-reduce:transition-none">
      <div className="flex items-start gap-3"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700 transition-colors group-hover:bg-primary-100">{kind === "ASSIGNMENT" ? <ClipboardCheck aria-hidden="true" size={20} /> : kind === "QUIZ" ? <ExternalLink aria-hidden="true" size={20} /> : <Layers3 aria-hidden="true" size={20} />}</span><div className="min-w-0 flex-1"><p className="text-xs font-bold uppercase tracking-wide text-primary-700">{kind === "FLASHCARD" ? "Flashcard set" : kind === "QUIZ" ? "Quiz" : "Assignment"}</p><h3 className="mt-1 line-clamp-2 break-words font-bold leading-6 text-ink-900 transition-colors group-hover:text-primary-800">{asset.title}</h3></div></div>
      <p className="mt-4 min-h-12 flex-1 line-clamp-3 text-sm leading-6 text-ink-600">{asset.description || "No description provided."}</p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-ink-100 pt-4"><div className="flex flex-wrap gap-1"><button type="button" aria-label={`Open ${asset.title}`} onClick={() => onOpen(asset)} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-ink-700 transition hover:bg-ink-50 hover:text-primary-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600"><ExternalLink aria-hidden="true" size={14}/>Open</button><button type="button" aria-label={`Copy ${asset.title} to edit`} onClick={() => onCopy(asset)} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-ink-700 transition hover:bg-primary-50 hover:text-primary-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:opacity-50"><Copy aria-hidden="true" size={14}/>Copy</button><button type="button" aria-label={`Remove ${asset.title} from library`} onClick={() => onRemove(asset)} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-ink-600 transition hover:bg-amber-50 hover:text-amber-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:opacity-50"><Archive aria-hidden="true" size={14}/>Remove</button></div><button type="button" onClick={() => onAttach(asset)} disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-primary-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-primary-800 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 motion-reduce:transform-none motion-reduce:transition-none"><Paperclip aria-hidden="true" size={15}/>Attach</button></div>
    </li>)}</ul>}
    {(page?.totalPages ?? 0) > 1 && <footer className="flex items-center justify-between border-t border-ink-100 p-4 text-sm"><span>Page {pageIndex + 1} of {page?.totalPages}</span><div className="flex gap-2"><button type="button" onClick={() => setPageIndex((value) => Math.max(0, value - 1))} disabled={pageIndex === 0 || loading} className="rounded-lg border px-3 py-2 hover:bg-ink-50 disabled:opacity-40">Previous</button><button type="button" onClick={() => setPageIndex((value) => Math.min((page?.totalPages ?? 1) - 1, value + 1))} disabled={loading || pageIndex + 1 >= (page?.totalPages ?? 0)} className="rounded-lg border px-3 py-2 hover:bg-ink-50 disabled:opacity-40">Next</button></div></footer>}
  </section>;
}
