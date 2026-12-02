import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { RoadmapService } from "../../service/roadmap.service";
import { ContentLibraryService } from "../../service/content-library.service";
import { classroomService, classError, type ClassActivityPlacement } from "./class.service";
import { CreateQuizModal } from "../roadmap/components/quizz/CreateQuizModal";
import AssignmentForm from "../assignment/components/AssignmentForm";
import LibraryOptInDialog from "../../components/LibraryOptInDialog";
import type { QuizFormData } from "../../types/dto/quiz";
import type { AssignmentFormData } from "../../types/dto/assignment";

type Props = { classId: string; className?: string; allocationId: string; roadmapId: string };

export default function ClassActivityPlacementPanel({ classId, className, allocationId, roadmapId }: Props) {
  const navigate = useNavigate();
  const location = useLocation();
  const [placements, setPlacements] = useState<ClassActivityPlacement[]>([]);
  const [assets, setAssets] = useState<Array<{ id: string; title: string; type: "QUIZ" | "ASSIGNMENT" | "FLASHCARD" }>>([]);
  const [assetSearch, setAssetSearch] = useState("");
  const [assetPage, setAssetPage] = useState(0);
  const [assetPageCount, setAssetPageCount] = useState(0);
  const [nodes, setNodes] = useState<Array<{ id: string; label: string }>>([]);
  const scope = "NODE" as const;
  const [nodeId, setNodeId] = useState("");
  const [assetKey, setAssetKey] = useState("");
  const [error, setError] = useState("");
  const [catalogMessage, setCatalogMessage] = useState("");
  const [pendingLibraryPrompt, setPendingLibraryPrompt] = useState<{ assetType: "QUIZ" | "ASSIGNMENT" | "FLASHCARD"; assetId: string; title: string } | null>(null);
  const [libraryPromptBusy, setLibraryPromptBusy] = useState(false);
  const [libraryPromptError, setLibraryPromptError] = useState("");
  const [busy, setBusy] = useState(false);
  const [createKind, setCreateKind] = useState<"QUIZ" | "ASSIGNMENT" | "FLASHCARD" | null>(null);
  const [flashcardTitle, setFlashcardTitle] = useState("");
  const [flashcardDescription, setFlashcardDescription] = useState("");
  const placementRequestId = useRef<string | null>(null);
  const creationRequestId = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      classroomService.placements(classId, allocationId),
      RoadmapService.getCurrentPublishedRoadmap(roadmapId),
      ContentLibraryService.list("QUIZ", assetSearch, assetPage, 50),
      ContentLibraryService.list("ASSIGNMENT", assetSearch, assetPage, 50),
      ContentLibraryService.list("FLASHCARD", assetSearch, assetPage, 50),
    ]).then(([rows, published, quizzes, assignments, flashcards]) => {
      if (!active) return;
      setPlacements(rows);
      setNodes((published.result?.nodes ?? []).map((node) => ({ id: node.nodeId, label: node.label ?? node.nodeId })));
      const options = [
        ...(quizzes.result?.data ?? []).map((quiz) => ({ id: quiz.id, title: quiz.title, type: "QUIZ" as const })),
        ...(assignments.result?.data ?? []).map((assignment) => ({ id: assignment.id, title: assignment.title, type: "ASSIGNMENT" as const })),
        ...(flashcards.result?.data ?? []).map((set) => ({ id: set.id, title: set.title, type: "FLASHCARD" as const })),
      ];
      setAssets(options);
      setAssetPageCount(Math.max(quizzes.result?.totalPages ?? 0, assignments.result?.totalPages ?? 0, flashcards.result?.totalPages ?? 0));
      setAssetKey((current) => options.some((asset) => `${asset.type}:${asset.id}` === current)
        ? current
        : options[0] ? `${options[0].type}:${options[0].id}` : "");
    }).catch((e: unknown) => { if (active) setError(classError(e)); });
    return () => { active = false; };
  }, [classId, allocationId, roadmapId, assetSearch, assetPage]);

  async function addPlacement() {
    const asset = assets.find((item) => `${item.type}:${item.id}` === assetKey);
    if (!asset || (scope === "NODE" && !nodeId) || busy) return;
    placementRequestId.current ??= crypto.randomUUID();
    setBusy(true); setError("");
    try {
      const created = await classroomService.addPlacement(classId, allocationId, {
        requestId: placementRequestId.current,
        scope: asset.type === "QUIZ" ? "NODE" : "ROADMAP", nodeId: asset.type === "QUIZ" ? nodeId : null, assetType: asset.type, assetId: asset.id,
        position: placements.filter((item) => item.assetType === asset.type && item.nodeId === (asset.type === "QUIZ" ? nodeId : null)).length,
      });
      setPlacements((current) => [...current, created]);
      placementRequestId.current = null;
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

  async function createAssignmentAtLocation(data: AssignmentFormData) {
    setBusy(true); setError("");
    creationRequestId.current ??= crypto.randomUUID();
    try {
      const placement = await classroomService.createActivity(classId, allocationId, {
        requestId: creationRequestId.current, assetType: "ASSIGNMENT", nodeId, title: data.title,
        description: data.description, assignmentType: data.type === "file" ? "FILE_UPLOAD" : "TEXT_SUBMISSION",
      });
      setAssets((current) => [...current, { id: placement.assetId, title: data.title, type: "ASSIGNMENT" }]);
      setPlacements((current) => [...current, placement]); setCreateKind(null);
      creationRequestId.current = null;
      setPendingLibraryPrompt({ assetType: "ASSIGNMENT", assetId: placement.assetId, title: data.title });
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

  return <section aria-label="Class-only learning activities" className="space-y-4 text-[var(--foreground)]">
    <div><h3 className="font-semibold">Activities for this class only</h3><p className="mt-1 text-sm text-[var(--foreground-muted)]">Adding or creating an activity here affects <strong>{className || "this class"}</strong> only and does not change the shared Published roadmap or its Draft.</p></div>
    <div className="flex flex-wrap gap-3 rounded-xl bg-[var(--surface-muted)] p-3 [&>select]:min-w-0 [&>select]:max-w-full [&>input]:min-w-0 [&>input]:max-w-full [&>button]:focus-visible:outline-2 [&>button]:focus-visible:outline-[var(--accent)]">
      <label className="sr-only" htmlFor={`activity-node-${allocationId}`}>Published node</label><select id={`activity-node-${allocationId}`} value={nodeId} onChange={(event) => setNodeId(event.target.value)} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2"><option value="">Select a Published node</option>{nodes.map((node) => <option key={node.id} value={node.id}>{node.label}</option>)}</select>
      <label className="sr-only" htmlFor={`activity-asset-${allocationId}`}>Quiz, Assignment or Flashcard</label>
      <input aria-label="Search library" value={assetSearch} onChange={(event) => { setAssetSearch(event.target.value); setAssetPage(0); }} placeholder="Search your library" className="min-w-48 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2" />
      <select id={`activity-asset-${allocationId}`} value={assetKey} onChange={(event) => setAssetKey(event.target.value)} className="min-w-56 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2"><option value="">Select from your library</option>{assets.map((asset) => <option key={`${asset.type}:${asset.id}`} value={`${asset.type}:${asset.id}`}>{asset.type}: {asset.title}</option>)}</select>
      <div className="flex items-center gap-2 text-sm text-[var(--foreground-muted)]"><button type="button" onClick={() => setAssetPage((page) => Math.max(0, page - 1))} disabled={assetPage === 0 || busy} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 transition-colors hover:bg-[var(--surface-muted)] disabled:opacity-50">Previous</button><span>Page {assetPage + 1} of {Math.max(assetPageCount, 1)}</span><button type="button" onClick={() => setAssetPage((page) => Math.min(Math.max(assetPageCount - 1, 0), page + 1))} disabled={assetPage + 1 >= assetPageCount || busy} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 transition-colors hover:bg-[var(--surface-muted)] disabled:opacity-50">Next</button></div>
      <button type="button" onClick={addPlacement} disabled={busy || !assetKey || (scope === "NODE" && !nodeId)} className="rounded-lg bg-[var(--accent)] px-3 py-2 text-sm font-semibold text-[var(--accent-fg)] disabled:opacity-50">{busy ? "Adding…" : "Add for this class"}</button>
      <button type="button" onClick={() => setCreateKind("QUIZ")} disabled={busy || !nodeId} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-semibold text-[var(--accent)] hover:bg-[var(--surface-muted)] disabled:opacity-50">Create Quiz here</button>
      <button type="button" onClick={() => setCreateKind("ASSIGNMENT")} disabled={busy || !nodeId} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-semibold text-[var(--accent)] hover:bg-[var(--surface-muted)] disabled:opacity-50">Create Assignment here</button>
      <button type="button" onClick={() => setCreateKind("FLASHCARD")} disabled={busy || !nodeId} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-semibold text-[var(--accent)] hover:bg-[var(--surface-muted)] disabled:opacity-50">Create Flashcard here</button>
    </div>
    {catalogMessage && <p role="status" className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-xs text-green-800">{catalogMessage}</p>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {!assets.length && <p className="text-sm text-[var(--foreground-muted)]">Search for a saved activity or create one for this node.</p>}
    {placements.length > 0 && <ul className="space-y-1 text-sm">{placements.map((placement) => {
      const asset = assets.find((item) => item.id === placement.assetId && item.type === placement.assetType);
      const node = nodes.find((item) => item.id === placement.nodeId);
      return <li key={placement.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"><span className="min-w-0 flex-1"><span className="font-semibold">{asset?.title ?? "Class " + placement.assetType.toLowerCase()}</span><span className="mt-1 block text-xs text-[var(--foreground-muted)]">{placement.assetType} · Class-only · {placement.scope === "NODE" ? node?.label ?? "Published topic" : "Roadmap"}</span></span><button type="button" onClick={() => void savePlacementAssetToLibrary(placement)} disabled={busy} className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:opacity-50">Add to library</button></li>;
    })}</ul>}
    <CreateQuizModal isOpen={createKind === "QUIZ"} onClose={() => setCreateKind(null)} onCreate={createQuizAtLocation} isCreating={busy} contextLabel="class" />
    {createKind === "ASSIGNMENT" && <div role="dialog" aria-label="Create assignment for this class" className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"><h4 className="mb-3 font-semibold">Create Assignment here</h4><AssignmentForm onSubmit={createAssignmentAtLocation} onCancel={() => setCreateKind(null)} /></div>}
    {createKind === "FLASHCARD" && <div role="dialog" aria-label="Create flashcard set for this class" className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"><h4 className="font-semibold">Create Flashcard set here</h4><input aria-label="Flashcard set title" value={flashcardTitle} onChange={(event) => setFlashcardTitle(event.target.value)} className="w-full rounded-lg border p-2" placeholder="Set title"/><textarea aria-label="Flashcard set description" value={flashcardDescription} onChange={(event) => setFlashcardDescription(event.target.value)} className="w-full rounded-lg border p-2" placeholder="Description (optional)"/><div className="flex justify-end gap-2"><button type="button" onClick={() => setCreateKind(null)} className="rounded-lg border px-3 py-2 hover:bg-[var(--surface-muted)]">Cancel</button><button type="button" onClick={() => void createFlashcardAtLocation()} disabled={busy || !flashcardTitle.trim()} className="rounded-lg bg-blue-700 px-3 py-2 font-semibold text-[var(--accent-fg)] hover:bg-blue-800 disabled:opacity-50">Create and add</button></div></div>}
    {pendingLibraryPrompt && <LibraryOptInDialog title={pendingLibraryPrompt.title}
      destination={`${className || "this class"} at the selected Published node`}
      saving={libraryPromptBusy} error={libraryPromptError} onChoose={(save) => void resolveLibraryPrompt(save)} />}
  </section>;
}
