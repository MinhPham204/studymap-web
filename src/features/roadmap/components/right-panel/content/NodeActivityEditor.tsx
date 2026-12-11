import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { BookOpen, Check, ChevronLeft, ChevronRight, CircleHelp, ClipboardCheck, ExternalLink, Library, Plus, RefreshCw, Search, X } from "lucide-react";
import { ContentLibraryService, type LibraryAsset, type LibraryPage, type LibraryPreview } from "../../../../../service/content-library.service";
import { RoadmapService } from "../../../../../service/roadmap.service";
import type { RoadmapActivityAttachment, RoadmapDraftResponse } from "../../../../../types/dto/roadmap.dto";
import { CreateQuizModal } from "../../quizz/CreateQuizModal";
import type { QuizFormData } from "../../../../../types/dto/quiz";
import { getErrorMessage } from "../../../../learning/utils/error-handler";

type ActivityType = LibraryAsset["assetType"];
const activityTypes: ActivityType[] = ["QUIZ", "ASSIGNMENT", "FLASHCARD"];
const activityMeta: Record<ActivityType, { label: string; Icon: typeof CircleHelp; iconClass: string; badgeClass: string }> = {
  QUIZ: { label: "Quiz", Icon: CircleHelp, iconClass: "text-violet-700 bg-violet-50", badgeClass: "border-violet-200 bg-violet-50 text-violet-800" },
  ASSIGNMENT: { label: "Assignment", Icon: ClipboardCheck, iconClass: "text-emerald-700 bg-emerald-50", badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800" },
  FLASHCARD: { label: "Flashcard", Icon: BookOpen, iconClass: "text-sky-700 bg-sky-50", badgeClass: "border-sky-200 bg-sky-50 text-sky-800" },
};
const PAGE_SIZE = 8;
const emptyPages = (): Record<ActivityType, LibraryPage | null> => ({ QUIZ: null, ASSIGNMENT: null, FLASHCARD: null });

export default function NodeActivityEditor({ roadmapId, nodeId, onWorkspaceRiskChange, onNavigate }: { roadmapId: string; nodeId: string; nodeTitle?: string; onWorkspaceRiskChange?: (risk: { type: "task" | "form"; label: string } | null) => void; onNavigate?: (navigate: () => void) => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [draft, setDraft] = useState<RoadmapDraftResponse | null>(null);
  const [libraryPages, setLibraryPages] = useState<Record<ActivityType, LibraryPage | null>>(emptyPages);
  const [assetMetadata, setAssetMetadata] = useState<Record<string, LibraryPreview | null>>({});
  const [query, setQuery] = useState("");
  const [pageIndex, setPageIndex] = useState(0);
  const [selectedAssetKey, setSelectedAssetKey] = useState("");
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [createType, setCreateType] = useState<ActivityType | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [catalogMessage, setCatalogMessage] = useState("");

  const workspaceReturnTo = () => {
    const params = new URLSearchParams(location.search);
    params.set("workspaceNodeId", nodeId);
    params.set("workspaceSection", "ACTIVITIES");
    return `${location.pathname}?${params.toString()}${location.hash}`;
  };
  const navigateFromWorkspace = (performNavigation: () => void) => {
    if (onNavigate) onNavigate(performNavigation);
    else performNavigation();
  };

  useEffect(() => {
    onWorkspaceRiskChange?.(busy ? { type: "task", label: "Activity save" } : createType ? { type: "form", label: "Create Quiz form" } : null);
    return () => onWorkspaceRiskChange?.(null);
  }, [busy, createType, onWorkspaceRiskChange]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [draftResponse, ...libraryResponses] = await Promise.all([
        RoadmapService.getRoadmapDraft(roadmapId),
        ...activityTypes.map((type) => ContentLibraryService.list(type, query, pageIndex, PAGE_SIZE)),
      ]);
      setDraft(draftResponse.result ?? null);
      const nextPages = Object.fromEntries(activityTypes.map((type, index) => [type, libraryResponses[index].result ?? null])) as Record<ActivityType, LibraryPage | null>;
      setLibraryPages(nextPages);
      const rows = activityTypes.flatMap((type) => nextPages[type]?.data ?? []);
      setSelectedAssetKey((current) => rows.some((asset) => `${asset.assetType}:${asset.id}` === current) ? current : rows[0] ? `${rows[0].assetType}:${rows[0].id}` : "");
      setError("");
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setLoading(false);
    }
  }, [pageIndex, query, roadmapId]);

  useEffect(() => { void load(); }, [load]);

  const attached = useMemo(() => (draft?.attachments ?? []).filter((item) => item.scope === "NODE" && item.nodeId === nodeId), [draft?.attachments, nodeId]);
  const libraryAssets = useMemo(() => activityTypes.flatMap((type) => libraryPages[type]?.data ?? []), [libraryPages]);
  const selectedAsset = libraryAssets.find((asset) => `${asset.assetType}:${asset.id}` === selectedAssetKey);
  const libraryPageCount = Math.max(1, ...activityTypes.map((type) => libraryPages[type]?.totalPages ?? 0));
  const nodeIsCheckpointed = Boolean(draft?.nodes?.some((node) => node.nodeId === nodeId));
  const attachmentKey = (attachment: RoadmapActivityAttachment) => `${attachment.assetType}:${attachment.assetId}`;
  const activityTitle = (attachment: RoadmapActivityAttachment) => {
    const found = libraryAssets.find((asset) => asset.assetType === attachment.assetType && asset.id === attachment.assetId);
    return assetMetadata[attachmentKey(attachment)]?.title ?? found?.title ?? `${activityMeta[attachment.assetType].label} · ${attachment.assetId}`;
  };

  useEffect(() => {
    let active = true;
    const unique = [...new Map(attached.map((item) => [attachmentKey(item), item])).values()];
    void Promise.allSettled(unique.map((item) => ContentLibraryService.preview(item.assetType, item.assetId)))
      .then((results) => {
        if (!active) return;
        setAssetMetadata((current) => {
          const next = { ...current };
          results.forEach((result, index) => {
            next[attachmentKey(unique[index])] = result.status === "fulfilled" ? result.value.result ?? null : null;
          });
          return next;
        });
      });
    return () => { active = false; };
  }, [attached, nodeId]);

  const attach = async (asset: LibraryAsset) => {
    if (busy || !draft || !nodeIsCheckpointed) return;
    setBusy(true); setError(""); setCatalogMessage("");
    try {
      const nodeScoped = asset.assetType === "QUIZ";
      const next = await RoadmapService.attachActivityToDraft(roadmapId, {
        scope: nodeScoped ? "NODE" : "ROADMAP", nodeId: nodeScoped ? nodeId : null, assetType: asset.assetType, assetId: asset.id,
        position: (draft.attachments ?? []).filter((item) => item.scope === (nodeScoped ? "NODE" : "ROADMAP") && item.assetType === asset.assetType).length,
      });
      setDraft(next.result ?? null);
      setLibraryOpen(false);
      setSelectedAssetKey("");
      if (!nodeScoped) setCatalogMessage(`${activityMeta[asset.assetType].label} attached to the roadmap Draft. New assignments and flashcards use roadmap-level placement.`);
    } catch (cause) { setError(getErrorMessage(cause)); }
    finally { setBusy(false); }
  };

  const create = async (payload: { quiz: QuizFormData }): Promise<void> => {
    if (busy || !draft || !nodeIsCheckpointed) return;
    setCreateType(null);
    onWorkspaceRiskChange?.(null);
    const returnTo = workspaceReturnTo();
    const returnParams = new URLSearchParams({ returnTo });
    navigateFromWorkspace(() => navigate(`/quizzes/new/questions?${returnParams.toString()}`, {
      state: {
        pendingQuizCreation: {
          context: "NODE", roadmapId, nodeId,
          quiz: { ...payload.quiz, roadmapId, nodeId, visible: false, startDate: undefined, endDate: undefined },
          requestId: crypto.randomUUID(),
        },
      },
    }));
  };

  const saveToLibrary = async (attachment: RoadmapActivityAttachment) => {
    setBusy(true); setError(""); setCatalogMessage("");
    try {
      const response = await ContentLibraryService.setListed(attachment.assetType, attachment.assetId, true);
      setAssetMetadata((current) => ({ ...current, [attachmentKey(attachment)]: { ...current[attachmentKey(attachment)], id: attachment.assetId, assetType: attachment.assetType, title: response.result?.title ?? activityTitle(attachment), listed: response.result?.listed ?? true } }));
      setCatalogMessage("Activity saved to your library. Its Draft attachment and existing evidence are unchanged.");
    } catch (cause) { setError(getErrorMessage(cause)); }
    finally { setBusy(false); }
  };

  const removeQuizFromNode = async (attachment: RoadmapActivityAttachment) => {
    if (busy || !draft?.checkpointId) return;
    if (!window.confirm("Remove this Quiz from the Draft node? The Quiz asset and Published roadmap will remain unchanged.")) return;
    setBusy(true); setError(""); setCatalogMessage("");
    try {
      const response = await RoadmapService.detachDraftQuiz(roadmapId, attachment.logicalActivityId, {
        expectedAssetId: attachment.assetId,
        expectedNodeId: nodeId,
        expectedCheckpointId: draft.checkpointId,
        expectedCheckpointSequence: draft.checkpointSequence,
      });
      if (response.code !== 1000 || !response.result) throw new Error(response.message || "Unable to remove this Quiz from the Draft node.");
      setDraft(response.result);
      setCatalogMessage("Quiz removed from this Draft node. The Quiz asset, Library and Published roadmap are unchanged.");
    } catch (cause) { setError(getErrorMessage(cause)); }
    finally { setBusy(false); }
  };

  const countByType = (type: ActivityType) => attached.filter((item) => item.assetType === type).length;
  const activityDetail = (attachment: RoadmapActivityAttachment) => {
    const metadata = assetMetadata[attachmentKey(attachment)];
    if (!metadata) return "Details unavailable";
    if (attachment.assetType === "QUIZ") return `${metadata.questions?.length ?? 0} questions${metadata.durationMinutes ? ` · ${metadata.durationMinutes} min` : ""}`;
    if (attachment.assetType === "ASSIGNMENT") return metadata.assignmentType === "FILE_UPLOAD" ? "File submission" : "Text submission";
    return `${metadata.cards?.length ?? 0} cards`;
  };
  const openQuizEditor = (attachment: RoadmapActivityAttachment) => {
    if (!draft?.checkpointId) return;
    const params = new URLSearchParams({
      returnTo: workspaceReturnTo(),
      editSource: "ROADMAP_DRAFT",
      draftRoadmapId: roadmapId,
      draftNodeId: nodeId,
      logicalActivityId: attachment.logicalActivityId,
      expectedAssetId: attachment.assetId,
      expectedCheckpointId: draft.checkpointId,
      expectedCheckpointSequence: String(draft.checkpointSequence),
    });
    navigateFromWorkspace(() => navigate(`/quizzes/${encodeURIComponent(attachment.assetId)}/questions?${params.toString()}`));
  };

  return <section aria-label="Node activities" className="space-y-5 text-ink-900">
    <header className="space-y-3">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-ink-500">Learning activities</p>
      <div className="flex flex-wrap items-center justify-between gap-2 border-y border-ink-100 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800"><span className="h-1.5 w-1.5 rounded-full bg-amber-500"/>Draft</span>
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${draft?.hasPublished ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-ink-200 bg-ink-50 text-ink-600"}`}><span className={`h-1.5 w-1.5 rounded-full ${draft?.hasPublished ? "bg-emerald-500" : "bg-ink-400"}`}/>{draft?.hasPublished ? "Published version exists" : "Not published"}</span>
        </div>
        <button type="button" onClick={() => void load()} disabled={busy || loading} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-ink-600 transition-colors hover:bg-ink-100 hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-50"><RefreshCw size={14} className={loading ? "animate-spin" : ""}/>Refresh</button>
      </div>
    </header>

    {!nodeIsCheckpointed && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-900">Waiting for this node to be saved to Draft. Save the node, then refresh to manage its activities.</p>}
    {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800">{error}</p>}
    {catalogMessage && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-900">{catalogMessage}</p>}

    <div aria-label="Quiz count" className="flex w-fit min-w-36 items-center gap-2 rounded-xl border border-ink-200 bg-white px-3 py-2.5">
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${activityMeta.QUIZ.iconClass}`}><CircleHelp size={16}/></span>
      <span><span className="block text-xs font-medium text-ink-500">Quiz</span><span className="block text-base font-bold leading-5 text-ink-900">{countByType("QUIZ")}</span></span>
    </div>

    <div className="flex flex-wrap items-center justify-between gap-2">
      <h4 className="text-sm font-bold text-ink-900">Attached Activities <span className="ml-1 text-xs font-medium text-ink-500">{attached.length}</span></h4>
      <div className="flex items-center gap-2">
        <button type="button" aria-expanded={libraryOpen} aria-controls={`node-library-${nodeId}`} onClick={() => setLibraryOpen((open) => !open)} disabled={!nodeIsCheckpointed} className="inline-flex items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-3 py-2 text-xs font-semibold text-ink-700 transition hover:border-ink-300 hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-50"><Library size={15}/>{libraryOpen ? "Close Library" : "Add Activity"}</button>
        <button type="button" onClick={() => { setLibraryOpen(false); setCreateType("QUIZ"); }} disabled={!nodeIsCheckpointed} className="inline-flex items-center gap-1.5 rounded-lg bg-primary-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-primary-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"><Plus size={15}/>Create Quiz</button>
      </div>
    </div>

    {libraryOpen && <section id={`node-library-${nodeId}`} aria-label="Browse activity library" className="rounded-xl border border-ink-200 bg-ink-50/70 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h5 className="text-sm font-semibold text-ink-900">Browse Library</h5><p className="text-xs text-ink-500">Search across quizzes, assignments and flashcards.</p></div><label className="relative min-w-[12rem] flex-1 sm:max-w-xs"><span className="sr-only">Search activity library</span><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"/><input value={query} onChange={(event) => { setQuery(event.target.value); setPageIndex(0); }} placeholder="Search activities" className="w-full rounded-lg border border-ink-200 bg-white py-2 pl-9 pr-3 text-sm outline-none transition focus:border-primary-400 focus:ring-2 focus:ring-primary-100"/></label></div>
      <div className="mt-3 space-y-1.5" aria-live="polite">
        {loading ? <p role="status" className="rounded-lg bg-white px-3 py-4 text-center text-sm text-ink-500">Loading library…</p>
          : libraryAssets.length === 0 ? <p className="rounded-lg bg-white px-3 py-4 text-center text-sm text-ink-500">No saved activities match your search.</p>
            : libraryAssets.map((asset) => {
              const key = `${asset.assetType}:${asset.id}`;
              const targetScope = asset.assetType === "QUIZ" ? "NODE" : "ROADMAP";
              const isAttached = (draft?.attachments ?? []).some((item) => item.scope === targetScope && item.assetType === asset.assetType && item.assetId === asset.id && (targetScope === "ROADMAP" || item.nodeId === nodeId));
              const selected = key === selectedAssetKey;
              const { Icon, label, badgeClass, iconClass } = activityMeta[asset.assetType];
              return <button key={key} type="button" aria-pressed={selected} disabled={isAttached} onClick={() => setSelectedAssetKey(key)} className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:cursor-default disabled:opacity-60 ${selected ? "border-primary-300 bg-white shadow-sm" : "border-transparent bg-white/70 hover:border-ink-200 hover:bg-white"}`}>
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${iconClass}`}><Icon size={16}/></span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-ink-900">{asset.title}</span><span className="mt-0.5 block truncate text-xs text-ink-500">{asset.description || "No description"}</span></span><span className={`hidden shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold sm:inline-flex ${badgeClass}`}>{label}</span>{isAttached ? <span className="shrink-0 text-xs font-medium text-emerald-700">Attached</span> : selected ? <Check size={16} className="shrink-0 text-primary-700"/> : null}
              </button>;
            })}
      </div>
      {libraryPageCount > 1 && <div className="mt-3 flex items-center justify-between border-t border-ink-200 pt-2 text-xs text-ink-500"><span>Page {pageIndex + 1} of {libraryPageCount}</span><div className="flex gap-1"><button type="button" aria-label="Previous library page" onClick={() => setPageIndex((current) => Math.max(0, current - 1))} disabled={pageIndex === 0 || loading} className="rounded-md border border-ink-200 bg-white p-1.5 hover:bg-ink-100 disabled:opacity-40"><ChevronLeft size={15}/></button><button type="button" aria-label="Next library page" onClick={() => setPageIndex((current) => Math.min(libraryPageCount - 1, current + 1))} disabled={pageIndex + 1 >= libraryPageCount || loading} className="rounded-md border border-ink-200 bg-white p-1.5 hover:bg-ink-100 disabled:opacity-40"><ChevronRight size={15}/></button></div></div>}
      <div className="mt-3 flex justify-end"><button type="button" onClick={() => selectedAsset && void attach(selectedAsset)} disabled={!selectedAsset || busy || !nodeIsCheckpointed} className="rounded-lg bg-primary-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-primary-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">{busy ? "Attaching…" : "Attach selected"}</button></div>
    </section>}

    {attached.length === 0 ? <div className="rounded-xl border border-dashed border-ink-300 bg-white px-4 py-8 text-center">
      <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-ink-100 text-ink-600"><Library size={20}/></span><h5 className="mt-3 text-sm font-bold text-ink-900">No activities attached yet</h5><p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-ink-600">Browse your library to add an existing activity, or create a Quiz for this node.</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2"><button type="button" onClick={() => setLibraryOpen(true)} disabled={!nodeIsCheckpointed} className="inline-flex items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-3 py-2 text-xs font-semibold text-ink-700 transition hover:bg-ink-50 disabled:opacity-50"><Library size={14}/>Browse Library</button><button type="button" onClick={() => setCreateType("QUIZ")} disabled={!nodeIsCheckpointed} className="inline-flex items-center gap-1.5 rounded-lg bg-primary-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-primary-800 disabled:opacity-50"><Plus size={14}/>Create Quiz</button></div>
    </div> : <ul aria-label="Attached Activities" className="space-y-2">
      {attached.map((item) => {
        const type = item.assetType;
        const { Icon, label, badgeClass, iconClass } = activityMeta[type];
        const metadata = assetMetadata[attachmentKey(item)];
        const listed = metadata?.listed !== false;
        return <li key={item.logicalActivityId} className="flex min-w-0 flex-wrap items-center gap-3 rounded-xl border border-ink-200 bg-white p-3 transition-colors hover:border-ink-300 hover:bg-ink-50/40">
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${iconClass}`}><Icon size={17}/></span><div className="min-w-0 flex-1 basis-36"><div className="flex flex-wrap items-center gap-2"><p className="min-w-0 truncate text-sm font-semibold text-ink-900">{activityTitle(item)}</p><span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeClass}`}>{label}</span></div><p className="mt-0.5 text-xs text-ink-500">{activityDetail(item)}</p></div>
          {metadata === null ? <span className="text-[11px] text-ink-500">Unavailable</span> : !metadata ? <span className="text-[11px] text-ink-500">Loading details…</span> : listed ? <span className="rounded-full bg-ink-100 px-2 py-1 text-[10px] font-medium text-ink-600">In Library</span> : <button type="button" onClick={() => void saveToLibrary(item)} disabled={busy} className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-ink-600 transition hover:bg-ink-100 hover:text-ink-900 disabled:opacity-50">Add to Library</button>}
          {type === "QUIZ" && <button type="button" onClick={() => openQuizEditor(item)} disabled={!draft?.checkpointId} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-primary-800 transition hover:bg-primary-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-50"><ExternalLink size={13}/>Edit</button>}
          {type === "QUIZ" && <button type="button" aria-label={`Remove ${activityTitle(item)} from node`} onClick={() => void removeQuizFromNode(item)} disabled={busy || !draft?.checkpointId} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-danger-600 transition hover:bg-danger-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-500 disabled:cursor-not-allowed disabled:opacity-50"><X size={13}/>Remove</button>}
          <button type="button" onClick={() => navigateFromWorkspace(() => navigate(`/content-library/open/${type}/${encodeURIComponent(item.assetId)}`))} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-primary-800 transition hover:bg-primary-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"><ExternalLink size={13}/>Open</button>
        </li>;
      })}
    </ul>}

    <CreateQuizModal isOpen={createType === "QUIZ"} onClose={() => setCreateType(null)} onCreate={(data) => create({ quiz: data })} isCreating={busy} contextLabel="node" />
  </section>;
}
