import { useCallback, useEffect, useState } from "react";
import { IoCloseSharp } from "react-icons/io5";
import { ContentLibraryService, type LibraryAsset, type LibraryPage } from "../../../../service/content-library.service";
import { RoadmapService } from "../../../../service/roadmap.service";
import type { RoadmapActivityAttachment } from "../../../../types/dto/roadmap.dto";
import type { QuizFormData } from "../../../../types/dto/quiz";
import { CreateQuizModal } from "../quizz/CreateQuizModal";
import { useNavigate } from "react-router-dom";
import LearningActivityStartDialog from "../../../learning/components/LearningActivityStartDialog";
import DirectionalTabPanel from "../../../../components/Transitions/DirectionalTabPanel";

type ActivityType = LibraryAsset["assetType"];
const tabs: Array<{ type: ActivityType; label: string }> = [
  { type: "QUIZ", label: "Quizzes" },
  { type: "ASSIGNMENT", label: "Assignments" },
  { type: "FLASHCARD", label: "Flashcards" },
];

export default function RoadmapKitPanel({ roadmapId, roadmapName, onClose }: { roadmapId: string; roadmapName?: string; onClose: () => void }) {
  const navigate = useNavigate();
  const [kind, setKind] = useState<ActivityType>("QUIZ");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState<LibraryPage | null>(null);
  const [attachments, setAttachments] = useState<RoadmapActivityAttachment[]>([]);
  const [attachmentTitles, setAttachmentTitles] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [createQuizOpen, setCreateQuizOpen] = useState(false);
  const [createRoadmapActivityOpen, setCreateRoadmapActivityOpen] = useState(false);

  const refresh = useCallback(async () => {
    const [draft, assets] = await Promise.all([
      RoadmapService.getRoadmapDraft(roadmapId),
      ContentLibraryService.list(kind, query, 0, 50),
    ]);
    const roadmapAttachments = (draft.result?.attachments ?? []).filter((item) => item.scope === "ROADMAP");
    setAttachments(roadmapAttachments);
    const previews = await Promise.allSettled(roadmapAttachments.map((item) => ContentLibraryService.preview(item.assetType, item.assetId)));
    setAttachmentTitles(Object.fromEntries(previews.flatMap((result, index) => result.status === "fulfilled" && result.value.result?.title
      ? [[roadmapAttachments[index].assetId, result.value.result.title]] : [])));
    setPage(assets.result ?? null);
  }, [kind, query, roadmapId]);

  useEffect(() => { void refresh().catch(() => setError("Couldn't load roadmap activities. Try again.")); }, [refresh]);

  const attach = async (asset: LibraryAsset) => {
    setBusyId(asset.id); setError("");
    try {
      const response = await RoadmapService.attachActivityToDraft(roadmapId, {
        scope: "ROADMAP", assetType: asset.assetType, assetId: asset.id, position: attachments.length,
      });
      setAttachments((response.result?.attachments ?? []).filter((item) => item.scope === "ROADMAP"));
    } catch { setError(`Couldn't add “${asset.title}” to this roadmap.`); }
    finally { setBusyId(""); }
  };

  const beginQuiz = async (data: QuizFormData) => {
    setCreateQuizOpen(false);
    const returnParams = new URLSearchParams(window.location.search);
    returnParams.set("roadmapKitOpen", "true");
    const returnTo = `${window.location.pathname}?${returnParams.toString()}${window.location.hash}`;
    const routeParams = new URLSearchParams({ returnTo });
    navigate(`/quizzes/new/questions?${routeParams.toString()}`, { state: { pendingQuizCreation: {
      context: "ROADMAP", roadmapId, quiz: { ...data, roadmapId, visible: false, startDate: undefined, endDate: undefined },
      requestId: crypto.randomUUID(),
    } } });
  };

  const beginRoadmapActivity = (data: { title: string; description: string; assignmentType: "TEXT_SUBMISSION" | "FILE_UPLOAD" }) => {
    setCreateRoadmapActivityOpen(false);
    const context = { context: "ROADMAP_EDITOR", roadmapId, roadmapName, title: data.title, description: data.description, assignmentType: data.assignmentType };
    if (kind === "ASSIGNMENT") navigate("/assignments/new", { state: { pendingRoadmapAssignment: context } });
    else navigate("/flashcards/teacher/new", { state: { pendingRoadmapFlashcard: context } });
  };

  return <aside aria-label="Roadmap Kit" className="flex h-full min-h-0 flex-col bg-[var(--surface)] text-[var(--foreground)]">
    <header className="flex items-start justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface-muted)] px-5 py-4">
      <div><p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary-700">Roadmap Kit</p><h2 id="roadmap-kit-title" className="mt-1 text-lg font-bold text-[var(--foreground)]">Activities for this roadmap</h2><p className="mt-1 text-xs leading-5 text-[var(--foreground-muted)]">Create activities or add an existing asset from your library.</p></div>
      <button type="button" aria-label="Close Roadmap Kit" onClick={onClose} className="rounded-lg p-2 text-[var(--foreground-muted)] transition hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600"><IoCloseSharp size={18}/></button>
    </header>
    <div role="tablist" aria-label="Roadmap activity type" className="grid grid-cols-3 gap-1 border-b border-[var(--border)] bg-[var(--surface-muted)] p-2">
      {tabs.map((tab) => <button key={tab.type} type="button" role="tab" aria-selected={kind === tab.type} onClick={() => setKind(tab.type)} className={`rounded-lg px-2 py-2 text-xs font-bold transition-colors hover:bg-[var(--surface)] hover:text-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${kind === tab.type ? "bg-[var(--surface)] text-primary-700 shadow-sm" : "text-[var(--foreground-muted)]"}`}>{tab.label}<span className="ml-1 rounded-full bg-[var(--surface-muted)] px-1.5 py-0.5">{attachments.filter((item) => item.assetType === tab.type).length}</span></button>)}
    </div>
    <DirectionalTabPanel activeIndex={tabs.findIndex((tab) => tab.type === kind)} className="min-h-0 flex-1 overflow-y-auto p-4">
      {error && <p role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <section aria-label={`Attached ${kind.toLowerCase()} activities`} className="space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--foreground-muted)]">On this roadmap</h3>
        {attachments.filter((item) => item.assetType === kind).map((item) => <div key={item.logicalActivityId} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-sm transition hover:border-primary-200 hover:shadow-sm"><p className="font-semibold text-[var(--foreground)]">{attachmentTitles[item.assetId] || item.assetId}</p><p className="mt-1 text-xs text-[var(--foreground-muted)]">{item.scope} activity</p></div>)}
        {!attachments.some((item) => item.assetType === kind) && <p className="rounded-xl border border-dashed border-[var(--border)] p-3 text-sm text-[var(--foreground-muted)]">No {kind.toLowerCase()} activities on this roadmap yet.</p>}
      </section>
      <section className="mt-6 space-y-3">
        <div className="flex items-center justify-between gap-2"><h3 className="text-xs font-bold uppercase tracking-wide text-[var(--foreground-muted)]">Add from library</h3><button type="button" onClick={() => void refresh().catch(() => setError("Couldn't refresh this list."))} className="rounded-lg px-2 py-1 text-xs font-semibold text-primary-700 transition hover:bg-primary-50">Refresh</button></div>
        <label className="sr-only" htmlFor="roadmap-kit-search">Search library</label><input id="roadmap-kit-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${kind.toLowerCase()}s`} className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2.5 text-sm outline-none transition hover:border-ink-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-100" />
        {(page?.data ?? []).map((asset) => {
          const alreadyAttached = attachments.some((item) => item.assetType === asset.assetType && item.assetId === asset.id);
          return <div key={asset.id} className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] p-3 transition hover:border-primary-200 hover:shadow-sm"><div className="min-w-0"><p className="truncate text-sm font-semibold text-[var(--foreground)]">{asset.title}</p><p className="mt-0.5 truncate text-xs text-[var(--foreground-muted)]">{asset.description || "No description"}</p></div><button type="button" disabled={busyId === asset.id || alreadyAttached} onClick={() => void attach(asset)} className="shrink-0 rounded-lg border border-primary-200 bg-primary-50 px-3 py-2 text-xs font-bold text-primary-800 transition hover:bg-primary-100 disabled:cursor-not-allowed disabled:opacity-50">{alreadyAttached ? "Added" : busyId === asset.id ? "Adding…" : "Add"}</button></div>;
        })}
      </section>
    </DirectionalTabPanel>
    <footer className="flex flex-wrap gap-2 border-t border-[var(--border)] bg-[var(--surface-muted)] p-4">
      <button type="button" onClick={() => kind === "QUIZ" ? setCreateQuizOpen(true) : setCreateRoadmapActivityOpen(true)} className="flex-1 rounded-xl bg-primary-700 px-3 py-2.5 text-sm font-bold text-white transition hover:bg-primary-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600">Create {kind === "QUIZ" ? "Quiz" : kind === "ASSIGNMENT" ? "Assignment" : "Flashcard"}</button>
    </footer>
    <CreateQuizModal isOpen={createQuizOpen} onClose={() => setCreateQuizOpen(false)} onCreate={beginQuiz} isCreating={false} contextLabel="roadmap" />
    {createRoadmapActivityOpen && <LearningActivityStartDialog type={kind as "ASSIGNMENT" | "FLASHCARD"} initialRoadmapId={roadmapId} roadmapLabel={roadmapName || "Current roadmap"} onClose={() => setCreateRoadmapActivityOpen(false)} onContinue={beginRoadmapActivity} />}
  </aside>;
}
