import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { RoadmapService } from "../../service/roadmap.service";
import { ContentLibraryService } from "../../service/content-library.service";
import { classroomService, classError, type ClassActivityPlacement } from "./class.service";
import { CreateQuizModal } from "../roadmap/components/quizz/CreateQuizModal";
import LibraryOptInDialog from "../../components/LibraryOptInDialog";
import type { QuizFormData } from "../../types/dto/quiz";

type Props = { classId: string; className?: string; allocationId: string; roadmapId: string; assignmentOnly?: boolean; onAssigned?: () => void };

export default function ClassActivityPlacementPanel({ classId, className, allocationId, roadmapId, assignmentOnly = false, onAssigned }: Props) {
  const navigate = useNavigate();
  const location = useLocation();
  const [placements, setPlacements] = useState<ClassActivityPlacement[]>([]);
  const [assets, setAssets] = useState<Array<{ id: string; title: string; type: "QUIZ" | "ASSIGNMENT" | "FLASHCARD" }>>([]);
  const [assetSearch, setAssetSearch] = useState("");
  const [assetPage, setAssetPage] = useState(0);
  const [assetPageCount, setAssetPageCount] = useState(0);
  const [loadingAssets, setLoadingAssets] = useState(true);
  const [nodes, setNodes] = useState<Array<{ id: string; label: string }>>([]);
  const [nodeId, setNodeId] = useState("");
  const [assetKey, setAssetKey] = useState("");
  const [error, setError] = useState("");
  const [catalogMessage, setCatalogMessage] = useState("");
  const [pendingLibraryPrompt, setPendingLibraryPrompt] = useState<{ assetType: "QUIZ" | "ASSIGNMENT" | "FLASHCARD"; assetId: string; title: string } | null>(null);
  const [libraryPromptBusy, setLibraryPromptBusy] = useState(false);
  const [libraryPromptError, setLibraryPromptError] = useState("");
  const [busy, setBusy] = useState(false);
  const [createKind, setCreateKind] = useState<"QUIZ" | "FLASHCARD" | null>(null);
  const [flashcardTitle, setFlashcardTitle] = useState("");
  const [flashcardDescription, setFlashcardDescription] = useState("");
  const placementRequestId = useRef<string | null>(null);
  const creationRequestId = useRef<string | null>(null);
  const selectedAsset = assets.find((asset) => `${asset.type}:${asset.id}` === assetKey);
  const canAdd = Boolean(!loadingAssets && selectedAsset && (selectedAsset.type !== "QUIZ" || nodeId));

  useEffect(() => {
    let active = true;
    setLoadingAssets(true);
    Promise.all([
      classroomService.placements(classId, allocationId),
      assignmentOnly ? undefined : RoadmapService.getCurrentPublishedRoadmap(roadmapId),
      assignmentOnly ? undefined : ContentLibraryService.list("QUIZ", assetSearch, assetPage, 50),
      assignmentOnly ? ContentLibraryService.list("ASSIGNMENT", assetSearch, assetPage, 50) : undefined,
      assignmentOnly ? undefined : ContentLibraryService.list("FLASHCARD", assetSearch, assetPage, 50),
    ]).then(([rows, published, quizzes, assignments, flashcards]) => {
      if (!active) return;
      setPlacements(assignmentOnly ? rows.filter((item) => item.assetType === "ASSIGNMENT") : rows);
      setNodes((published?.result?.nodes ?? []).map((node) => ({ id: node.nodeId, label: node.label ?? node.nodeId })));
      const options = [
        ...(quizzes?.result?.data ?? []).map((quiz) => ({ id: quiz.id, title: quiz.title, type: "QUIZ" as const })),
        ...(assignments?.result?.data ?? []).map((assignment) => ({ id: assignment.id, title: assignment.title, type: "ASSIGNMENT" as const })),
        ...(flashcards?.result?.data ?? []).map((set) => ({ id: set.id, title: set.title, type: "FLASHCARD" as const })),
      ];
      setAssets(options);
      setAssetPageCount(Math.max(quizzes?.result?.totalPages ?? 0, assignments?.result?.totalPages ?? 0, flashcards?.result?.totalPages ?? 0));
      setAssetKey((current) => options.some((asset) => `${asset.type}:${asset.id}` === current)
        ? current
        : !assignmentOnly && options[0] ? `${options[0].type}:${options[0].id}` : "");
    }).catch((e: unknown) => { if (active) { setAssets([]); setError(classError(e)); } })
      .finally(() => { if (active) setLoadingAssets(false); });
    return () => { active = false; };
  }, [classId, allocationId, roadmapId, assetSearch, assetPage, assignmentOnly]);

  async function addPlacement() {
    const asset = selectedAsset;
    if (!asset || !canAdd || busy) return;
    placementRequestId.current ??= crypto.randomUUID();
    setBusy(true); setError(""); setCatalogMessage("");
    try {
      const created = await classroomService.addPlacement(classId, allocationId, {
        requestId: placementRequestId.current,
        scope: asset.type === "QUIZ" ? "NODE" : "ROADMAP", nodeId: asset.type === "QUIZ" ? nodeId : null, assetType: asset.type, assetId: asset.id,
        position: placements.filter((item) => item.assetType === asset.type && item.nodeId === (asset.type === "QUIZ" ? nodeId : null)).length,
      });
      setPlacements((current) => current.some((item) => item.id === created.id) ? current : [...current, created]);
      placementRequestId.current = null;
      if (assignmentOnly) {
        setCatalogMessage(`${asset.title} was assigned to ${className || "this class"}.`);
        setAssetKey("");
        onAssigned?.();
      }
    } catch (e) { setError(classError(e)); }
    finally { setBusy(false); }
  }

  async function createQuizAtLocation(data: QuizFormData) {
    setBusy(true); setError("");
    creationRequestId.current ??= crypto.randomUUID();
    try {
      const placement = await classroomService.createActivity(classId, allocationId, {
        requestId: creationRequestId.current, assetType: "QUIZ", nodeId, title: data.title,
        description: data.description, durationMinutes: data.durationMinutes, maxAttempts: data.maxAttempts,
      });
      setAssets((current) => [...current, { id: placement.assetId, title: data.title, type: "QUIZ" }]);
      setPlacements((current) => [...current, placement]); setCreateKind(null);
      creationRequestId.current = null;
      setPendingLibraryPrompt({ assetType: "QUIZ", assetId: placement.assetId, title: data.title });
    } catch (e) { setError(classError(e)); }
    finally { setBusy(false); }
  }

  async function createFlashcardAtLocation() {
    if (!flashcardTitle.trim() || !nodeId || busy) return;
    creationRequestId.current ??= crypto.randomUUID();
    setBusy(true); setError("");
    try {
      const placement = await classroomService.createActivity(classId, allocationId, {
        requestId: creationRequestId.current, assetType: "FLASHCARD", nodeId, title: flashcardTitle.trim(),
        description: flashcardDescription.trim(),
      });
      setAssets((current) => [...current, { id: placement.assetId, title: flashcardTitle.trim(), type: "FLASHCARD" }]);
      setPlacements((current) => [...current, placement]); setCreateKind(null); setFlashcardTitle(""); setFlashcardDescription("");
      creationRequestId.current = null;
      setPendingLibraryPrompt({ assetType: "FLASHCARD", assetId: placement.assetId, title: flashcardTitle.trim() });
    } catch (e) { setError(classError(e)); }
    finally { setBusy(false); }
  }

  async function savePlacementAssetToLibrary(placement: ClassActivityPlacement) {
    setBusy(true); setError(""); setCatalogMessage("");
    try {
      await ContentLibraryService.setListed(placement.assetType, placement.assetId, true);
      const created = assets.find((asset) => asset.id === placement.assetId && asset.type === placement.assetType);
      if (created) setAssets((current) => current.some((asset) => asset.id === created.id && asset.type === created.type)
        ? current : [...current, created]);
      setCatalogMessage("The activity is now available in your library. This class placement and existing evidence are unchanged.");
    } catch (e) { setError(classError(e)); }
    finally { setBusy(false); }
  }

  async function resolveLibraryPrompt(saveToLibrary: boolean) {
    const pending = pendingLibraryPrompt;
    if (!pending) return;
    setLibraryPromptBusy(true); setLibraryPromptError("");
    try {
      if (saveToLibrary) await ContentLibraryService.setListed(pending.assetType, pending.assetId, true);
      setPendingLibraryPrompt(null);
      setCatalogMessage(saveToLibrary
        ? "Saved to your library. This class placement and existing evidence are unchanged."
        : "Kept only in this class. You can add it to the library from this placement later.");
      if (pending.assetType === "QUIZ") navigate(`/quizzes/${encodeURIComponent(pending.assetId)}/questions?returnTo=${encodeURIComponent(`${location.pathname}${location.search}${location.hash}`)}`);
      if (pending.assetType === "FLASHCARD") navigate(`/flashcards/teacher?setId=${encodeURIComponent(pending.assetId)}`);
    } catch (e) { setLibraryPromptError(classError(e)); }
    finally { setLibraryPromptBusy(false); }
  }

  return <section aria-label={assignmentOnly ? "Assign an existing assignment" : "Class-only learning activities"} className="space-y-4 text-[var(--foreground)]">
    {assignmentOnly ? <p className="text-sm text-[var(--foreground-muted)]">Choose a published assignment from your library for <strong>{className || "this class"}</strong>.</p> :
    <div><h3 className="font-semibold">Activities for this class only</h3><p className="mt-1 text-sm text-[var(--foreground-muted)]">Adding or creating an activity here affects <strong>{className || "this class"}</strong> only and does not change the shared Published roadmap or its Draft.</p></div>}
    <div className="flex flex-wrap gap-3 rounded-xl bg-[var(--surface-muted)] p-3 [&>select]:min-w-0 [&>select]:max-w-full [&>input]:min-w-0 [&>input]:max-w-full [&>button]:focus-visible:outline-2 [&>button]:focus-visible:outline-[var(--accent)]">
      {!assignmentOnly && <><label className="sr-only" htmlFor={`activity-node-${allocationId}`}>Published node</label><select id={`activity-node-${allocationId}`} value={nodeId} onChange={(event) => { setNodeId(event.target.value); placementRequestId.current = null; }} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2"><option value="">Select a Published node</option>{nodes.map((node) => <option key={node.id} value={node.id}>{node.label}</option>)}</select></>}
      <label className="sr-only" htmlFor={`activity-asset-${allocationId}`}>{assignmentOnly ? "Assignment" : "Quiz or Flashcard"}</label>
      <input aria-label="Search library" value={assetSearch} disabled={busy} onChange={(event) => { setAssetSearch(event.target.value); setAssetPage(0); }} placeholder="Search your library" className="min-w-48 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2" />
      <select id={`activity-asset-${allocationId}`} value={assetKey} disabled={busy || loadingAssets} onChange={(event) => { setAssetKey(event.target.value); placementRequestId.current = null; }} className="min-w-56 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2"><option value="">{loadingAssets ? "Loading library…" : "Select from your library"}</option>{assets.map((asset) => <option key={`${asset.type}:${asset.id}`} value={`${asset.type}:${asset.id}`}>{assignmentOnly ? asset.title : `${asset.type}: ${asset.title}`}</option>)}</select>
      <div className="flex items-center gap-2 text-sm text-[var(--foreground-muted)]"><button type="button" onClick={() => setAssetPage((page) => Math.max(0, page - 1))} disabled={assetPage === 0 || busy} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 transition-colors hover:bg-[var(--surface-muted)] disabled:opacity-50">Previous</button><span>Page {assetPage + 1} of {Math.max(assetPageCount, 1)}</span><button type="button" onClick={() => setAssetPage((page) => Math.min(Math.max(assetPageCount - 1, 0), page + 1))} disabled={assetPage + 1 >= assetPageCount || busy} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 transition-colors hover:bg-[var(--surface-muted)] disabled:opacity-50">Next</button></div>
      <button type="button" onClick={addPlacement} disabled={busy || !canAdd} className="rounded-lg bg-[var(--accent)] px-3 py-2 text-sm font-semibold text-[var(--accent-fg)] disabled:opacity-50">{busy ? "Adding…" : assignmentOnly ? "Assign" : "Add for this class"}</button>
      {!assignmentOnly && <>
      <button type="button" onClick={() => setCreateKind("QUIZ")} disabled={busy || !nodeId} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-semibold text-[var(--accent)] hover:bg-[var(--surface-muted)] disabled:opacity-50">Create Quiz here</button>
      <button type="button" onClick={() => setCreateKind("FLASHCARD")} disabled={busy || !nodeId} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-semibold text-[var(--accent)] hover:bg-[var(--surface-muted)] disabled:opacity-50">Create Flashcard here</button>
      </>}
    </div>
    {catalogMessage && <p role="status" className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-xs text-green-800">{catalogMessage}</p>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {!loadingAssets && !error && !assets.length && <p className="text-sm text-[var(--foreground-muted)]">{assignmentOnly ? "No assignments found in your library." : "Search for a saved activity or create one for this node."}</p>}
    {!assignmentOnly && placements.length > 0 && <ul className="space-y-1 text-sm">{placements.map((placement) => {
      const asset = assets.find((item) => item.id === placement.assetId && item.type === placement.assetType);
      const node = nodes.find((item) => item.id === placement.nodeId);
      return <li key={placement.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"><span className="min-w-0 flex-1"><span className="font-semibold">{asset?.title ?? "Class " + placement.assetType.toLowerCase()}</span><span className="mt-1 block text-xs text-[var(--foreground-muted)]">{placement.assetType} · Class-only · {placement.scope === "NODE" ? node?.label ?? "Published topic" : "Roadmap"}</span></span><button type="button" onClick={() => void savePlacementAssetToLibrary(placement)} disabled={busy} className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:opacity-50">Add to library</button></li>;
    })}</ul>}
    <CreateQuizModal isOpen={createKind === "QUIZ"} onClose={() => setCreateKind(null)} onCreate={createQuizAtLocation} isCreating={busy} contextLabel="class" />
    {createKind === "FLASHCARD" && <div role="dialog" aria-label="Create flashcard set for this class" className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"><h4 className="font-semibold">Create Flashcard set here</h4><input aria-label="Flashcard set title" value={flashcardTitle} onChange={(event) => setFlashcardTitle(event.target.value)} className="w-full rounded-lg border p-2" placeholder="Set title"/><textarea aria-label="Flashcard set description" value={flashcardDescription} onChange={(event) => setFlashcardDescription(event.target.value)} className="w-full rounded-lg border p-2" placeholder="Description (optional)"/><div className="flex justify-end gap-2"><button type="button" onClick={() => setCreateKind(null)} className="rounded-lg border px-3 py-2 hover:bg-[var(--surface-muted)]">Cancel</button><button type="button" onClick={() => void createFlashcardAtLocation()} disabled={busy || !flashcardTitle.trim()} className="rounded-lg bg-blue-700 px-3 py-2 font-semibold text-[var(--accent-fg)] hover:bg-blue-800 disabled:opacity-50">Create and add</button></div></div>}
    {pendingLibraryPrompt && <LibraryOptInDialog title={pendingLibraryPrompt.title}
      destination={`${className || "this class"} at the selected Published node`}
      saving={libraryPromptBusy} error={libraryPromptError} onChoose={(save) => void resolveLibraryPrompt(save)} />}
  </section>;
}
