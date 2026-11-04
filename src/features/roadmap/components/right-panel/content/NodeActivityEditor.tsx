import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ContentLibraryService, type LibraryAsset, type LibraryPage, type LibraryPreview } from "../../../../../service/content-library.service";
import { RoadmapService } from "../../../../../service/roadmap.service";
import type { RoadmapActivityAttachment, RoadmapDraftResponse } from "../../../../../types/dto/roadmap.dto";
import { CreateQuizModal } from "../../quizz/CreateQuizModal";
import AssignmentForm from "../../../../assignment/components/AssignmentForm";
import type { QuizFormData } from "../../../../../types/dto/quiz";
import type { AssignmentFormData } from "../../../../../types/dto/assignment";
import { getErrorMessage } from "../../../../learning/utils/error-handler";
import LibraryOptInDialog from "../../../../../components/LibraryOptInDialog";

type ActivityType = LibraryAsset["assetType"];
const activityTabs: Array<{ type: ActivityType; label: string }> = [
  { type: "QUIZ", label: "Quiz" },
  { type: "ASSIGNMENT", label: "Assignment" },
  { type: "FLASHCARD", label: "Flashcard" },
];

export default function NodeActivityEditor({ roadmapId, nodeId, nodeTitle }: { roadmapId: string; nodeId: string; nodeTitle?: string }) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState<RoadmapDraftResponse | null>(null);
  const [assets, setAssets] = useState<LibraryAsset[]>([]);
  const [assetMetadata, setAssetMetadata] = useState<Record<string, LibraryPreview | null>>({});
  const [assetType, setAssetType] = useState<ActivityType>("QUIZ");
  const [assetId, setAssetId] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState<LibraryPage | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [catalogMessage, setCatalogMessage] = useState("");
  const [error, setError] = useState("");
  const [createType, setCreateType] = useState<ActivityType | null>(null);
  const [pendingLibraryPrompt, setPendingLibraryPrompt] = useState<{ type: ActivityType; id: string; title: string } | null>(null);
  const [libraryPromptBusy, setLibraryPromptBusy] = useState(false);
  const [libraryPromptError, setLibraryPromptError] = useState("");
  const [flashcardTitle, setFlashcardTitle] = useState("");
  const [flashcardDescription, setFlashcardDescription] = useState("");
  const createRequestId = useRef<{ fingerprint: string; id: string } | null>(null);

  const load = useCallback(async () => {
    const [draftResponse, libraryResponse] = await Promise.all([
      RoadmapService.getRoadmapDraft(roadmapId),
      ContentLibraryService.list(assetType, query, pageIndex, 50),
    ]);
    setDraft(draftResponse.result);
    setPage(libraryResponse.result);
    const rows = libraryResponse.result?.data ?? [];
    setAssets(rows);
    setAssetId((current) => rows.some((asset) => asset.id === current) ? current : rows[0]?.id ?? "");
  }, [assetType, pageIndex, query, roadmapId]);

  useEffect(() => { void load().catch((cause: unknown) => setError(getErrorMessage(cause))); }, [load]);

  const attached = (draft?.attachments ?? []).filter((item) => item.scope === "NODE" && item.nodeId === nodeId);
  const attachedInTab = attached.filter((item) => item.assetType === assetType);
  useEffect(() => {
    let active = true;
    const unique = [...new Map(attached.map((item) => [`${item.assetType}:${item.assetId}`, item])).values()];
    void Promise.allSettled(unique.map((item) => ContentLibraryService.preview(item.assetType, item.assetId)))
      .then((results) => {
        if (!active) return;
        setAssetMetadata((current) => {
          const next = { ...current };
          results.forEach((result, index) => {
            next[`${unique[index].assetType}:${unique[index].assetId}`] = result.status === "fulfilled" ? result.value.result ?? null : null;
          });
          return next;
        });
      });
    return () => { active = false; };
  }, [draft?.attachments, nodeId]);
  const nodeIsCheckpointed = Boolean(draft?.nodes?.some((node) => node.nodeId === nodeId));
  const attach = async (type: ActivityType, id: string) => {
    if (busy || !draft) return;
    setBusy(true); setError("");
    try {
      const next = await RoadmapService.attachActivityToDraft(roadmapId, {
        scope: "NODE", nodeId, assetType: type, assetId: id,
        position: attached.filter((item) => item.assetType === type).length,
      });
      setDraft(next.result);
    } catch (cause) { setError(getErrorMessage(cause)); }
    finally { setBusy(false); }
  };

  const create = async (type: ActivityType, payload: { quiz?: QuizFormData; assignment?: AssignmentFormData; flashcard?: { title: string; description: string } }) => {
    if (busy || !draft) return;
    if (type === "QUIZ" && payload.quiz) {
      setCreateType(null);
      navigate("/quizzes/new/questions", {
        state: {
          pendingQuizCreation: {
            context: "NODE",
            roadmapId,
            nodeId,
            quiz: { ...payload.quiz, roadmapId, nodeId, visible: false, startDate: undefined, endDate: undefined },
            requestId: crypto.randomUUID(),
          },
        },
      });
      return;
    }
    setBusy(true); setError("");
    try {
      const fingerprint = JSON.stringify({ nodeId, type, payload });
      if (createRequestId.current?.fingerprint !== fingerprint) createRequestId.current = { fingerprint, id: crypto.randomUUID() };
      const response = await RoadmapService.createAndAttachDraftActivity(roadmapId, {
        requestId: createRequestId.current.id,
        assetType: type, scope: "NODE", nodeId,
        quiz: payload.quiz,
        assignment: payload.assignment ? {
          title: payload.assignment.title,
          description: payload.assignment.description,
          type: payload.assignment.type === "file" ? "FILE_UPLOAD" : "TEXT_SUBMISSION",
        } : undefined,
        flashcard: payload.flashcard ? { ...payload.flashcard, roadmapId, nodeId, visible: false } : undefined,
      });
      if (!response.result) return;
      setDraft(response.result.draft);
      setCreateType(null);
      createRequestId.current = null;
      setPendingLibraryPrompt({ type, id: response.result.assetId, title: response.result.title });
      await load();
    } catch (cause) { setError(getErrorMessage(cause)); }
    finally { setBusy(false); }
  };

  const resolveLibraryPrompt = async (saveToLibrary: boolean) => {
    const pending = pendingLibraryPrompt;
    if (!pending) return;
    setLibraryPromptBusy(true); setLibraryPromptError("");
    try {
      if (saveToLibrary) await ContentLibraryService.setListed(pending.type, pending.id, true);
      setPendingLibraryPrompt(null);
      if (saveToLibrary) setCatalogMessage("Saved to your library. The Draft attachment and existing evidence are unchanged.");
      if (pending.type === "QUIZ") navigate(`/quizzes/${pending.id}/questions`);
      if (pending.type === "FLASHCARD") navigate(`/flashcards/teacher?setId=${encodeURIComponent(pending.id)}`);
    } catch (cause) { setLibraryPromptError(getErrorMessage(cause)); }
    finally { setLibraryPromptBusy(false); }
  };

  const attachmentKey = (attachment: RoadmapActivityAttachment) => `${attachment.assetType}:${attachment.assetId}`;
  const removeLabel = (attachment: RoadmapActivityAttachment) => {
    const found = assets.find((asset) => asset.id === attachment.assetId && asset.assetType === attachment.assetType);
    return assetMetadata[attachmentKey(attachment)]?.title ?? found?.title ?? `${attachment.assetType} · ${attachment.assetId}`;
  };

  const saveToLibrary = async (attachment: RoadmapActivityAttachment) => {
    setBusy(true); setError(""); setCatalogMessage("");
    try {
      const response = await ContentLibraryService.setListed(attachment.assetType, attachment.assetId, true);
      setAssetMetadata((current) => ({ ...current, [attachmentKey(attachment)]: { ...current[attachmentKey(attachment)], id: attachment.assetId, assetType: attachment.assetType, title: response.result?.title ?? removeLabel(attachment), listed: response.result?.listed ?? true } }));
      setCatalogMessage("This activity is now available in your library. Its node attachment and existing evidence are unchanged.");
    } catch (cause) { setError(getErrorMessage(cause)); }
    finally { setBusy(false); }
  };

  return <section aria-label="Node activities" className="rounded-2xl border border-primary-100 bg-gradient-to-br from-primary-50/70 to-white p-4 shadow-sm">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary-700">Learning activities</p><h3 className="mt-1 text-base font-bold text-ink-900">For {nodeTitle || "this node"}</h3><p className="mt-1 text-xs leading-5 text-ink-600">Activities are saved to Draft. Learners see them after Publish.</p></div>
      <div className="flex items-center gap-2"><span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-ink-600 ring-1 ring-ink-200">{attached.length} attached</span><button type="button" onClick={() => void load().catch((cause: unknown) => setError(getErrorMessage(cause)))} disabled={busy} className="rounded-lg px-2 py-1 text-xs font-semibold text-primary-700 transition-colors hover:bg-primary-100 disabled:opacity-50">Refresh Draft</button></div>
    </div>
    {!nodeIsCheckpointed && <p role="status" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">Waiting for this node to be saved to Draft. Keep editing or refresh after the checkpoint is confirmed.</p>}
    {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
    {catalogMessage && <p role="status" className="mt-3 rounded-lg bg-green-50 px-3 py-2 text-xs text-green-800">{catalogMessage}</p>}
    <div role="tablist" aria-label="Learning activity type" className="mt-4 grid grid-cols-3 gap-1 rounded-xl bg-ink-100 p-1">
      {activityTabs.map((tab) => <button key={tab.type} type="button" role="tab" aria-selected={assetType === tab.type} onClick={() => { setAssetType(tab.type); setPageIndex(0); setQuery(""); setError(""); }} className={`rounded-lg px-2 py-2 text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${assetType === tab.type ? "bg-white text-primary-800 shadow-sm" : "text-ink-600 hover:bg-white/70 hover:text-ink-900"}`}>{tab.label}<span className="ml-2 rounded-full bg-ink-50 px-2 py-0.5 text-xs">{attached.filter((item) => item.assetType === tab.type).length}</span></button>)}
    </div>
    <ul role="tabpanel" className="mt-3 space-y-2" aria-label={`${assetType} activities`}>
      {attachedInTab.map((item) => <li key={item.logicalActivityId} className="grid grid-cols-[minmax(0,1fr)_4rem_8.5rem] items-center gap-2 rounded-xl border border-ink-100 bg-white px-3 py-2 text-sm transition hover:border-primary-200 hover:shadow-sm">
        <span className="min-w-0 truncate font-medium text-ink-800">{removeLabel(item)}</span>
        <button type="button" onClick={() => navigate(`/content-library/open/${item.assetType}/${encodeURIComponent(item.assetId)}`)} className="inline-flex h-8 w-full items-center justify-center rounded-lg px-1 text-xs font-semibold text-primary-800 transition-colors hover:bg-primary-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">Open</button>
        {assetMetadata[attachmentKey(item)] && assetMetadata[attachmentKey(item)]?.listed !== false ? <span className="inline-flex h-8 w-full items-center justify-center whitespace-nowrap rounded-lg border border-green-100 bg-green-50 px-2 text-xs font-semibold text-green-800">In library</span> : assetMetadata[attachmentKey(item)]?.listed === false ? <button type="button" onClick={() => void saveToLibrary(item)} disabled={busy} className="inline-flex h-8 w-full items-center justify-center whitespace-nowrap rounded-lg border border-ink-200 px-2 text-xs font-semibold text-primary-800 transition-colors hover:border-primary-300 hover:bg-primary-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:opacity-50">Add to library</button> : <span role="status" className="inline-flex h-8 w-full items-center justify-center whitespace-nowrap rounded-lg border border-transparent px-2 text-[11px] text-ink-500">{assetMetadata[attachmentKey(item)] === null ? "Unavailable" : "Checking…"}</span>}
      </li>)}
      {attachedInTab.length === 0 && <li className="rounded-xl border border-dashed border-ink-200 bg-white/70 px-3 py-3 text-sm text-ink-500">No {assetType.toLowerCase()} activities attached to this node yet.</li>}
    </ul>
    <div className="mt-4 grid gap-2 sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_auto]">
      <label className="sr-only" htmlFor={`activity-search-${nodeId}`}>Search library</label><input id={`activity-search-${nodeId}`} value={query} onChange={(event) => { setQuery(event.target.value); setPageIndex(0); }} placeholder="Search saved activities" className="min-w-0 rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500" />
      <label className="sr-only" htmlFor={`activity-asset-${nodeId}`}>Saved activity</label><select id={`activity-asset-${nodeId}`} value={assetId} onChange={(event) => setAssetId(event.target.value)} className="min-w-0 rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"><option value="">No saved activities found</option>{assets.map((asset) => <option key={asset.id} value={asset.id}>{asset.title}</option>)}</select>
      <button type="button" onClick={() => void attach(assetType, assetId)} disabled={busy || !assetId || !nodeIsCheckpointed} className="rounded-lg bg-primary-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">{busy ? "Saving…" : "Attach"}</button>
    </div>
    <div className="mt-2 flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-ink-500">Page {(page?.page ?? 0) + 1} of {Math.max(page?.totalPages ?? 0, 1)}</p><div className="flex gap-2"><button type="button" onClick={() => setPageIndex((value) => Math.max(value - 1, 0))} disabled={pageIndex === 0 || busy} className="rounded-lg border border-ink-200 bg-white px-3 py-1.5 text-xs font-semibold text-ink-700 transition-colors hover:bg-ink-50 disabled:opacity-50">Previous</button><button type="button" onClick={() => setPageIndex((value) => Math.min(value + 1, (page?.totalPages ?? 1) - 1))} disabled={busy || pageIndex + 1 >= (page?.totalPages ?? 0)} className="rounded-lg border border-ink-200 bg-white px-3 py-1.5 text-xs font-semibold text-ink-700 transition-colors hover:bg-ink-50 disabled:opacity-50">Next</button></div></div>
    <div className="mt-3 flex flex-wrap gap-2 border-t border-ink-100 pt-3"><button type="button" disabled={!nodeIsCheckpointed || busy} onClick={() => setCreateType(assetType)} className="rounded-lg border border-primary-200 bg-white px-3 py-2 text-xs font-semibold text-primary-800 transition-colors hover:bg-primary-50 disabled:cursor-not-allowed disabled:opacity-50">Create {assetType === "QUIZ" ? "Quiz" : assetType === "ASSIGNMENT" ? "Assignment" : "Flashcard set"}</button></div>
    <CreateQuizModal isOpen={createType === "QUIZ"} onClose={() => setCreateType(null)} onCreate={(data) => create("QUIZ", { quiz: data })} isCreating={busy} contextLabel="node" />
    {createType === "ASSIGNMENT" && <div role="dialog" aria-label="Create assignment for node" className="mt-3 rounded-xl border border-ink-200 bg-white p-4"><h4 className="mb-3 font-semibold text-ink-900">Create Assignment for this node</h4><AssignmentForm onSubmit={(data: AssignmentFormData) => create("ASSIGNMENT", { assignment: data })} onCancel={() => setCreateType(null)} /></div>}
    {createType === "FLASHCARD" && <div role="dialog" aria-label="Create flashcard set for node" className="mt-3 space-y-3 rounded-xl border border-ink-200 bg-white p-4"><h4 className="font-semibold text-ink-900">Create Flashcard set for this node</h4><input aria-label="Flashcard set title" value={flashcardTitle} onChange={(event) => setFlashcardTitle(event.target.value)} placeholder="Set title" className="w-full rounded-lg border border-ink-200 px-3 py-2 text-sm"/><textarea aria-label="Flashcard set description" value={flashcardDescription} onChange={(event) => setFlashcardDescription(event.target.value)} placeholder="Description (optional)" className="w-full rounded-lg border border-ink-200 px-3 py-2 text-sm"/><div className="flex justify-end gap-2"><button type="button" onClick={() => setCreateType(null)} className="rounded-lg border px-3 py-2 text-sm hover:bg-ink-50">Cancel</button><button type="button" disabled={busy || !flashcardTitle.trim()} onClick={() => void create("FLASHCARD", { flashcard: { title: flashcardTitle.trim(), description: flashcardDescription.trim() } })} className="rounded-lg bg-primary-700 px-3 py-2 text-sm font-semibold text-white hover:bg-primary-800 disabled:opacity-50">Create and attach</button></div></div>}
    {pendingLibraryPrompt && <LibraryOptInDialog title={pendingLibraryPrompt.title}
      destination={`node ${nodeTitle || nodeId} in this Draft`}
      saving={libraryPromptBusy} error={libraryPromptError} onChoose={(save) => void resolveLibraryPrompt(save)} />}
  </section>;
}
