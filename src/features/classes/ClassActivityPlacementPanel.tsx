import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ContentLibraryService } from "../../service/content-library.service";
import { classroomService, classError, type ActivityResultHistoryItem, type AllocationActivity, type ClassActivityPlacement, type ClassRoadmapAllocation } from "./class.service";
import { CreateQuizModal } from "../roadmap/components/quizz/CreateQuizModal";
import AssignmentForm from "../assignment/components/AssignmentForm";
import LibraryOptInDialog from "../../components/LibraryOptInDialog";
import ActionDropdown from "../../components/ActionDropdown/ActionDropdown";
import type { QuizFormData } from "../../types/dto/quiz";
import type { AssignmentFormData } from "../../types/dto/assignment";

type ActivityType = "QUIZ" | "ASSIGNMENT" | "FLASHCARD";
type Scope = "ROADMAP" | "NODE";
type LibraryAsset = { id: string; title: string; type: ActivityType };
type Props = { classId: string; className?: string; allocationId: string; roadmapId: string; allocation?: Pick<ClassRoadmapAllocation, "deadlineAt" | "nodeDeadlines">; onPlacementChanged?: () => void; initialNodeId?: string | null; assignmentOnly?: boolean; onAssigned?: () => void };
const TYPE_LABEL: Record<ActivityType, string> = { QUIZ: "Quiz", ASSIGNMENT: "Assignment", FLASHCARD: "Flashcard" };
const fieldClass = "w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]";

export default function ClassActivityPlacementPanel({ classId, className, allocationId, roadmapId, allocation, onPlacementChanged, initialNodeId, assignmentOnly = false, onAssigned }: Props) {
  const navigate = useNavigate();
  const location = useLocation();
  const [placements, setPlacements] = useState<ClassActivityPlacement[]>([]);
  const [publishedItems, setPublishedItems] = useState<AllocationActivity[]>([]);
  const [assets, setAssets] = useState<LibraryAsset[]>([]);
  const [activityDetails, setActivityDetails] = useState<Record<string, { title: string; deadline?: string | null }>>({});
  const [nodes, setNodes] = useState<Array<{ id: string; label: string }>>([]);
  const [expandedNodeIds, setExpandedNodeIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [placementsLoadError, setPlacementsLoadError] = useState("");
  const [nodesLoadError, setNodesLoadError] = useState("");
  const [detailsLoadError, setDetailsLoadError] = useState("");
  const [libraryError, setLibraryError] = useState("");
  const [actionError, setActionError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | ActivityType>("ALL");
  const [scopeFilter, setScopeFilter] = useState<"ALL" | Scope>("ALL");
  const [addOpen, setAddOpen] = useState(assignmentOnly || initialNodeId !== undefined);
  const [method, setMethod] = useState<"CREATE" | "LIBRARY">(assignmentOnly ? "LIBRARY" : "CREATE");
  const [scope, setScope] = useState<Scope>(initialNodeId ? "NODE" : "ROADMAP");
  const [activityType, setActivityType] = useState<ActivityType>("QUIZ");
  const [nodeId, setNodeId] = useState(initialNodeId ?? "");
  const [librarySearch, setLibrarySearch] = useState("");
  const [libraryPage, setLibraryPage] = useState(0);
  const [libraryPageCount, setLibraryPageCount] = useState(0);
  const [loadingLibrary, setLoadingLibrary] = useState(false);
  const [selectedAssetId, setSelectedAssetId] = useState("");
  const [busy, setBusy] = useState(false);
  const [openActionsFor, setOpenActionsFor] = useState<string | null>(null);
  const [openResultsFor, setOpenResultsFor] = useState<string | null>(null);
  const [activityResults, setActivityResults] = useState<Record<string, ActivityResultHistoryItem[]>>({});
  const [resultsError, setResultsError] = useState("");
  const [loadingResultsFor, setLoadingResultsFor] = useState<string | null>(null);
  const [placementToRemove, setPlacementToRemove] = useState<ClassActivityPlacement | null>(null);
  const [removingPlacementId, setRemovingPlacementId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [pendingLibraryPrompt, setPendingLibraryPrompt] = useState<{ assetType: ActivityType; assetId: string; title: string } | null>(null);
  const [libraryPromptBusy, setLibraryPromptBusy] = useState(false);
  const [libraryPromptError, setLibraryPromptError] = useState("");
  const placementRequestId = useRef<string | null>(null);
  const creationRequestId = useRef<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setPlacementsLoadError(""); setNodesLoadError(""); setDetailsLoadError("");
    const [placementResult, publishedResult, activityResult] = await Promise.allSettled([
      classroomService.placements(classId, allocationId),
      classroomService.publishedAllocation(classId, allocationId),
      classroomService.learningItems(classId, allocationId),
    ]);
    if (placementResult.status === "fulfilled") setPlacements(placementResult.value);
    else setPlacementsLoadError(classError(placementResult.reason));
    if (publishedResult.status === "fulfilled") {
      setNodes((publishedResult.value.published?.nodes ?? []).map((node) => ({ id: node.nodeId, label: node.label ?? node.nodeId })));
    } else setNodesLoadError(classError(publishedResult.reason));
    if (activityResult.status === "fulfilled") {
      setPublishedItems(activityResult.value.filter((item) => !item.placementId));
      setActivityDetails(Object.fromEntries(activityResult.value.filter((item) => item.placementId)
        .map((item) => [item.placementId!, { title: item.title, deadline: item.effectiveDeadlineAt }])));
    } else setDetailsLoadError(classError(activityResult.reason));
    setLoading(false);
  }, [classId, allocationId]);
  useEffect(() => { void loadWorkspace(); }, [loadWorkspace]);
  useEffect(() => { setExpandedNodeIds(nodes.map((node) => node.id)); }, [nodes]);

  const allowedTypes = useMemo<ActivityType[]>(() => scope === "NODE" ? ["QUIZ"] : ["QUIZ", "ASSIGNMENT", "FLASHCARD"], [scope]);
  useEffect(() => {
    if (!addOpen || method !== "LIBRARY") return;
    setLibraryError("");
    if (!assignmentOnly && !allowedTypes.includes(activityType)) { setActivityType("QUIZ"); return; }
    setLoadingLibrary(true);
    let active = true;
    const libraryType = assignmentOnly ? "ASSIGNMENT" : activityType;
    ContentLibraryService.list(libraryType, librarySearch, libraryPage, 20).then((response) => {
      if (!active) return;
      const next = (response.result?.data ?? []).map((item) => ({ id: item.id, title: item.title, type: libraryType }));
      setAssets(next);
      setLibraryPageCount(response.result?.totalPages ?? 0);
      setSelectedAssetId((current) => next.some((asset) => asset.id === current) ? current : next[0]?.id ?? "");
    }).catch((error: unknown) => { if (active) setLibraryError(classError(error)); }).finally(() => { if (active) setLoadingLibrary(false); });
    return () => { active = false; };
  }, [addOpen, method, activityType, librarySearch, libraryPage, scope, allowedTypes, assignmentOnly]);

  const visiblePlacements = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return placements.filter((placement) => {
      const title = activityDetails[placement.id]?.title ?? assets.find((asset) => asset.id === placement.assetId && asset.type === placement.assetType)?.title ?? "";
      return (typeFilter === "ALL" || placement.assetType === typeFilter)
        && (scopeFilter === "ALL" || placement.scope === scopeFilter)
        && (!term || title.toLocaleLowerCase().includes(term) || TYPE_LABEL[placement.assetType].toLocaleLowerCase().includes(term));
    });
  }, [placements, assets, activityDetails, search, typeFilter, scopeFilter]);
  const visiblePublishedItems = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return publishedItems.filter((item) => {
      const scope = item.nodeId ? "NODE" : "ROADMAP";
      return (typeFilter === "ALL" || item.assetType === typeFilter)
        && (scopeFilter === "ALL" || scope === scopeFilter)
        && (!term || item.title.toLocaleLowerCase().includes(term) || TYPE_LABEL[item.assetType].toLocaleLowerCase().includes(term));
    });
  }, [publishedItems, search, typeFilter, scopeFilter]);
  const roadmapRows = visiblePlacements.filter((item) => item.scope === "ROADMAP");
  const nodeRows = nodes.map((node) => ({ node, rows: visiblePlacements.filter((item) => item.scope === "NODE" && item.nodeId === node.id) }));
  const typeCounts = (Object.keys(TYPE_LABEL) as ActivityType[]).map((type) => ({ type, count: placements.filter((item) => item.assetType === type).length + publishedItems.filter((item) => item.assetType === type).length }));

  function closeAdd() {
    if (busy) return;
    setAddOpen(false); setActionError(""); setLibrarySearch(""); setLibraryPage(0); setSelectedAssetId("");
  }
  function startAdd(nextScope: Scope, nextNodeId?: string) {
    setAddOpen(true); setMethod("CREATE"); setScope(nextScope); setNodeId(nextNodeId ?? "");
    setActivityType("QUIZ"); setActionError("");
  }
  function openDeadlineSchedule() {
    const query = new URLSearchParams(location.search);
    query.set("tab", "learning-plan");
    navigate(`${location.pathname}?${query.toString()}#allocation-deadlines`);
  }
  function chooseScope(nextScope: Scope) {
    setLibraryError("");
    setScope(nextScope); setNodeId(""); setSelectedAssetId(""); setLibraryPage(0);
    if (nextScope === "NODE") setActivityType("QUIZ");
  }
  async function addLibraryActivity() {
    if (!selectedAssetId || (scope === "NODE" && !nodes.some((node) => node.id === nodeId)) || busy) return;
    placementRequestId.current ??= crypto.randomUUID();
    setBusy(true); setActionError(""); setSuccess("");
    try {
      const assetType = assignmentOnly ? "ASSIGNMENT" : activityType;
      const source = assets.find((asset) => asset.id === selectedAssetId && asset.type === assetType);
      if (!source) throw new Error("Choose an activity from the library.");
      const result = assignmentOnly
        ? await classroomService.addPlacement(classId, allocationId, { requestId: placementRequestId.current, scope: "ROADMAP", nodeId: null, assetType, assetId: selectedAssetId, position: 0 })
        : await classroomService.placeLibraryActivity(classId, allocationId, {
          requestId: placementRequestId.current, scope, nodeId: scope === "NODE" ? nodeId : null,
          assetType, sourceAssetId: selectedAssetId, title: source.title,
        });
      setPlacements((current) => [...current, result]);
      onPlacementChanged?.();
      if (!assignmentOnly) setAssets((current) => [...current, { id: result.assetId, title: `${source.title} (class copy)`, type: assetType }]);
      placementRequestId.current = null;
      setSuccess(assignmentOnly ? `${source.title} was assigned to ${className || "this class"}.` : `${TYPE_LABEL[assetType]} added to this class.`);
      if (assignmentOnly) onAssigned?.();
      setAddOpen(false); setActionError(""); setLibrarySearch(""); setLibraryPage(0); setSelectedAssetId("");
    } catch (error) { setActionError(classError(error)); }
    finally { setBusy(false); }
  }
  async function createActivity(data: QuizFormData | AssignmentFormData | { title: string; description?: string }) {
    setBusy(true); setActionError(""); setSuccess("");
    creationRequestId.current ??= crypto.randomUUID();
    const title = data.title.trim();
    try {
      const result = await classroomService.createActivity(classId, allocationId, {
        requestId: creationRequestId.current, scope, assetType: activityType,
        ...(scope === "NODE" ? { nodeId } : {}), title, description: data.description,
        ...(activityType === "QUIZ" ? { durationMinutes: (data as QuizFormData).durationMinutes, maxAttempts: (data as QuizFormData & { maxAttempts?: number }).maxAttempts, passingScore: (data as QuizFormData).passingScore } : {}),
        ...(activityType === "ASSIGNMENT" ? { assignmentType: (data as AssignmentFormData).type === "file" ? "FILE_UPLOAD" as const : "TEXT_SUBMISSION" as const } : {}),
      });
      creationRequestId.current = null;
      setPlacements((current) => [...current, result]);
      onPlacementChanged?.();
      setAssets((current) => [...current, { id: result.assetId, title, type: activityType }]);
      setEditorOpen(false); setAddOpen(false);
      setPendingLibraryPrompt({ assetType: activityType, assetId: result.assetId, title });
    } catch (error) { const message = classError(error); setActionError(message); throw new Error(message); }
    finally { setBusy(false); }
  }
  async function removePlacement() {
    const placement = placementToRemove;
    if (!placement || removingPlacementId) return;
    setRemovingPlacementId(placement.id); setActionError(""); setSuccess("");
    try {
      await classroomService.removePlacement(classId, allocationId, placement.id);
      setPlacements((current) => current.filter((item) => item.id !== placement.id));
      onPlacementChanged?.();
      setPlacementToRemove(null);
      setSuccess("Activity removed from this class. Existing student results were preserved.");
    } catch (error) { setActionError(classError(error)); }
    finally { setRemovingPlacementId(null); }
  }
  async function saveToLibrary(placement: ClassActivityPlacement) {
    setBusy(true); setActionError(""); setSuccess("");
    try {
      await ContentLibraryService.setListed(placement.assetType, placement.assetId, true);
      setSuccess("Activity saved to your library.");
    } catch (error) { setActionError(classError(error)); }
    finally { setBusy(false); }
  }
  function editActivity(placement: ClassActivityPlacement) {
    const returnTo = `${location.pathname}${location.search}${location.hash}`;
    if (placement.assetType === "QUIZ") {
      navigate(`/quizzes/${encodeURIComponent(placement.assetId)}/questions?returnTo=${encodeURIComponent(returnTo)}`);
    } else if (placement.assetType === "FLASHCARD") {
      navigate(`/flashcards/teacher?setId=${encodeURIComponent(placement.assetId)}`);
    } else {
      navigate(`/assignments/teacher?classId=${encodeURIComponent(classId)}&allocationId=${encodeURIComponent(allocationId)}&editAssignmentId=${encodeURIComponent(placement.assetId)}`);
    }
  }
  function reviewSubmissions(placement: ClassActivityPlacement) {
    navigate(`/roadmap/${encodeURIComponent(roadmapId)}/assignments/${encodeURIComponent(placement.assetId)}/submissions?allocationId=${encodeURIComponent(allocationId)}&logicalActivityId=${encodeURIComponent(placement.logicalActivityId)}`);
  }
  async function toggleActivityResults(placement: ClassActivityPlacement) {
    if (openResultsFor === placement.id) { setOpenResultsFor(null); return; }
    setOpenResultsFor(placement.id); setResultsError("");
    if (activityResults[placement.logicalActivityId]) return;
    await loadActivityResults(placement);
  }
  async function loadActivityResults(placement: ClassActivityPlacement) {
    setResultsError("");
    setLoadingResultsFor(placement.id);
    try {
      const rows = await classroomService.activityResults(classId, allocationId, placement.logicalActivityId);
      setActivityResults((current) => ({ ...current, [placement.logicalActivityId]: rows }));
    } catch (error) { setResultsError(classError(error)); }
    finally { setLoadingResultsFor(null); }
  }
  async function resolveLibraryPrompt(save: boolean) {
    const pending = pendingLibraryPrompt;
    if (!pending) return;
    setLibraryPromptBusy(true); setLibraryPromptError("");
    try {
      if (save) await ContentLibraryService.setListed(pending.assetType, pending.assetId, true);
      setPendingLibraryPrompt(null);
      setSuccess(save ? "Saved to your library." : "Activity remains available only in this class.");
      if (pending.assetType === "QUIZ") navigate(`/quizzes/${encodeURIComponent(pending.assetId)}/questions?returnTo=${encodeURIComponent(`${location.pathname}${location.search}${location.hash}`)}`);
      if (pending.assetType === "FLASHCARD") navigate(`/flashcards/teacher?setId=${encodeURIComponent(pending.assetId)}`);
      if (pending.assetType === "ASSIGNMENT") navigate(`/assignments/teacher?classId=${encodeURIComponent(classId)}&allocationId=${encodeURIComponent(allocationId)}`);
    } catch (error) { setLibraryPromptError(classError(error)); }
    finally { setLibraryPromptBusy(false); }
  }

  const titleFor = (placement: ClassActivityPlacement) => activityDetails[placement.id]?.title ?? assets.find((asset) => asset.id === placement.assetId && asset.type === placement.assetType)?.title ?? `${TYPE_LABEL[placement.assetType]} activity`;
  const deadlineForValue = (value?: string | null) => {
    if (!value) return "No deadline";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Deadline set" : `Due ${date.toLocaleString()}`;
  };
  const deadlineFor = (placement: ClassActivityPlacement) => deadlineForValue(activityDetails[placement.id]?.deadline);
  const renderRows = (rows: ClassActivityPlacement[]) => <ul className="divide-y divide-[var(--border)]">
    {rows.map((placement) => <li key={placement.id} className="py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-3">
        <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-xs font-bold text-[var(--accent)]">{placement.assetType === "QUIZ" ? "Q" : placement.assetType === "ASSIGNMENT" ? "A" : "F"}</span>
        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{titleFor(placement)}</span><span className="mt-0.5 block text-xs text-[var(--foreground-muted)]">{TYPE_LABEL[placement.assetType]} · {placement.scope === "ROADMAP" ? "Roadmap level" : "Node level"} · {deadlineFor(placement)}</span></span>
        {(placement.assetType === "QUIZ" || placement.assetType === "ASSIGNMENT") && <button type="button" onClick={() => void toggleActivityResults(placement)} aria-expanded={openResultsFor === placement.id} className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-medium text-[var(--foreground-muted)] hover:bg-[var(--surface-muted)]">{openResultsFor === placement.id ? "Hide results" : "View results"}</button>}
        {placement.assetType === "ASSIGNMENT" && <button type="button" onClick={() => reviewSubmissions(placement)} className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-medium text-[var(--foreground-muted)] hover:bg-[var(--surface-muted)]">Review submissions</button>}
        <button type="button" onClick={() => editActivity(placement)} className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-medium text-[var(--accent)] hover:bg-[var(--surface-muted)]">Edit</button>
        <button type="button" onClick={() => void saveToLibrary(placement)} disabled={busy} className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-medium text-[var(--foreground-muted)] hover:bg-[var(--surface-muted)] disabled:opacity-50">Save to library</button>
        {placement.assetType === "QUIZ" && placement.scope === "NODE" && <div className="relative"><button type="button" aria-label={`Actions for ${titleFor(placement)}`} aria-expanded={openActionsFor === placement.id} onClick={() => setOpenActionsFor((current) => current === placement.id ? null : placement.id)} className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-lg leading-none hover:bg-[var(--surface-muted)]">⋮</button><ActionDropdown isOpen={openActionsFor === placement.id} items={[{ icon: <span aria-hidden="true">×</span>, label: "Remove from node", onClick: () => { setOpenActionsFor(null); setPlacementToRemove(placement); } }]} /></div>}
      </div>
      {openResultsFor === placement.id && <div className="ml-12 mt-3 rounded-xl bg-[var(--surface-muted)] p-3">{loadingResultsFor === placement.id ? <p className="text-xs text-[var(--foreground-muted)]">Loading results…</p> : resultsError ? <div className="flex items-center justify-between gap-3 text-xs"><span role="alert" className="text-red-700">{resultsError}</span><button type="button" onClick={() => void loadActivityResults(placement)} className="font-semibold text-[var(--accent)] underline">Retry</button></div> : (activityResults[placement.logicalActivityId] ?? []).length === 0 ? <p className="text-xs text-[var(--foreground-muted)]">No results have been recorded yet.</p> : <ul className="space-y-2">{activityResults[placement.logicalActivityId].map((result) => <li key={result.resultId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--surface)] px-3 py-2 text-xs"><span className="font-medium">{result.studentName || result.studentId || "Student"}<span className="ml-2 text-[var(--foreground-muted)]">Round {result.round ?? 1}</span></span><span className="text-[var(--foreground-muted)]">{result.status || "Recorded"}{result.score ? ` · ${result.score}` : ""}{result.recordedAt ? ` · ${new Date(result.recordedAt).toLocaleString()}` : ""}</span></li>)}</ul>}</div>}
    </li>)}
  </ul>;
  const renderPublishedRows = (rows: AllocationActivity[]) => <ul className="divide-y divide-[var(--border)]">
    {rows.map((item) => <li key={item.logicalActivityId} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
      <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-xs font-bold text-[var(--accent)]">{item.assetType === "QUIZ" ? "Q" : item.assetType === "ASSIGNMENT" ? "A" : "F"}</span>
      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{item.title || TYPE_LABEL[item.assetType]}</span><span className="mt-0.5 block text-xs text-[var(--foreground-muted)]">Published · {TYPE_LABEL[item.assetType]} · {deadlineForValue(item.effectiveDeadlineAt)}</span></span>
      <span className="rounded-full border border-[var(--border)] px-2 py-1 text-xs text-[var(--foreground-muted)]">Shared roadmap</span>
    </li>)}
  </ul>;

  if (assignmentOnly) return <section aria-label="Assign an existing assignment" className="space-y-4 text-[var(--foreground)]">
    <p className="text-sm text-[var(--foreground-muted)]">Choose a published assignment from your library for <strong>{className || "this class"}</strong>.</p>
    <div className="flex flex-wrap gap-3 rounded-xl bg-[var(--surface-muted)] p-3">
      <label className="sr-only" htmlFor={`assignment-search-${allocationId}`}>Search library</label>
      <input id={`assignment-search-${allocationId}`} value={librarySearch} disabled={busy} onChange={(event) => { setLibrarySearch(event.target.value); setLibraryPage(0); }} placeholder="Search your library" className="min-w-48 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2" />
      <label className="sr-only" htmlFor={`assignment-asset-${allocationId}`}>Assignment</label>
      <select id={`assignment-asset-${allocationId}`} value={selectedAssetId ? `ASSIGNMENT:${selectedAssetId}` : ""} disabled={busy || loadingLibrary} onChange={(event) => { setSelectedAssetId(event.target.value.replace(/^ASSIGNMENT:/, "")); placementRequestId.current = null; }} className="min-w-56 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2"><option value="">{loadingLibrary ? "Loading library…" : "Select from your library"}</option>{assets.filter((asset) => asset.type === "ASSIGNMENT").map((asset) => <option key={asset.id} value={`ASSIGNMENT:${asset.id}`}>{asset.title}</option>)}</select>
      <div className="flex items-center gap-2 text-sm text-[var(--foreground-muted)]"><button type="button" onClick={() => setLibraryPage((page) => Math.max(0, page - 1))} disabled={libraryPage === 0 || busy} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 disabled:opacity-50">Previous</button><span>Page {libraryPage + 1} of {Math.max(libraryPageCount, 1)}</span><button type="button" onClick={() => setLibraryPage((page) => Math.min(Math.max(libraryPageCount - 1, 0), page + 1))} disabled={libraryPage + 1 >= libraryPageCount || busy} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 disabled:opacity-50">Next</button></div>
      <button type="button" onClick={() => void addLibraryActivity()} disabled={busy || loadingLibrary || !selectedAssetId} className="rounded-lg bg-[var(--accent)] px-3 py-2 text-sm font-semibold text-[var(--accent-fg)] disabled:opacity-50">{busy ? "Assigning…" : "Assign"}</button>
    </div>
    {success && <p role="status" className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-xs text-green-800">{success}</p>}
    {actionError && <p role="alert" className="text-sm text-red-700">{actionError}</p>}
    {libraryError && <p role="alert" className="text-sm text-red-700">{libraryError}</p>}
    {!loadingLibrary && !libraryError && !assets.length && <p className="text-sm text-[var(--foreground-muted)]">No assignments found in your library.</p>}
  </section>;

  return <section aria-label="Class activities" className="space-y-5 text-[var(--foreground)]">
    {initialNodeId === undefined && <>
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div><h3 className="text-lg font-semibold">Class activities</h3><p className="mt-1 max-w-2xl text-sm text-[var(--foreground-muted)]">Activities apply to {className || "this class"} only. The shared Published roadmap and its Draft stay unchanged.</p></div>
      <div className="flex flex-wrap items-center gap-2">{nodes.length > 0 && <><button type="button" onClick={() => setExpandedNodeIds(nodes.map((node) => node.id))} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm font-semibold text-[var(--foreground-muted)] hover:bg-[var(--surface-muted)]">Expand all</button><button type="button" onClick={() => setExpandedNodeIds([])} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm font-semibold text-[var(--foreground-muted)] hover:bg-[var(--surface-muted)]">Collapse all</button></>}<button type="button" onClick={openDeadlineSchedule} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--foreground-muted)] hover:bg-[var(--surface-muted)]">Manage deadlines</button><button type="button" onClick={() => startAdd("ROADMAP")} className="rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-fg)] shadow-sm transition-[box-shadow,opacity,transform] hover:-translate-y-0.5 hover:opacity-90 hover:shadow-md">+ Add activity</button></div>
    </header>
    <div className="flex flex-wrap gap-2" aria-label="Activity totals">{typeCounts.map(({ type, count }) => <div key={type} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs"><span className="font-semibold">{count}</span><span className="ml-1.5 text-[var(--foreground-muted)]">{TYPE_LABEL[type]}{count === 1 ? "" : "s"}</span></div>)}</div>
    <div className="flex flex-wrap gap-2">
      <label className="min-w-56 flex-1"><span className="sr-only">Search activities</span><input className={fieldClass} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search class activities" /></label>
      <label><span className="sr-only">Filter by type</span><select className={`${fieldClass} w-auto min-w-36`} value={typeFilter} onChange={(event) => setTypeFilter(event.target.value as "ALL" | ActivityType)}><option value="ALL">All types</option>{Object.entries(TYPE_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label><span className="sr-only">Filter by scope</span><select className={`${fieldClass} w-auto min-w-40`} value={scopeFilter} onChange={(event) => setScopeFilter(event.target.value as "ALL" | Scope)}><option value="ALL">All scopes</option><option value="ROADMAP">Roadmap level</option><option value="NODE">Node level</option></select></label>
    </div>
    {placementsLoadError && <LoadError message={`Activities: ${placementsLoadError}`} onRetry={() => void loadWorkspace()} />}
    {nodesLoadError && <LoadError message={`Published nodes: ${nodesLoadError}`} onRetry={() => void loadWorkspace()} />}
    {detailsLoadError && <LoadError message={`Activity details and deadlines: ${detailsLoadError}`} onRetry={() => void loadWorkspace()} />}
    {actionError && !addOpen && !editorOpen && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{actionError}</p>}
    {success && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{success}</p>}
    {loading && placements.length === 0 && publishedItems.length === 0 ? <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--foreground-muted)]">Loading class activities…</div> : <div className="space-y-4">{placements.length === 0 && publishedItems.length === 0 && !placementsLoadError && <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] px-6 py-6"><h4 className="font-semibold">No activities assigned yet</h4><p className="mt-1 text-sm text-[var(--foreground-muted)]">Add a roadmap activity or choose a node below.</p></div>}{(placements.length > 0 || publishedItems.length > 0) && visiblePlacements.length === 0 && visiblePublishedItems.length === 0 && <p className="rounded-xl bg-[var(--surface-muted)] px-4 py-6 text-center text-sm text-[var(--foreground-muted)]">No activities match these filters.</p>}{(placements.length === 0 && publishedItems.length === 0 || visiblePlacements.length > 0 || visiblePublishedItems.length > 0) && <div className="space-y-4">
      {(roadmapRows.length > 0 || visiblePublishedItems.some((item) => !item.nodeId)) && <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5"><div className="mb-4 flex items-center justify-between"><div><h4 className="font-semibold">Roadmap activities</h4><p className="text-xs text-[var(--foreground-muted)]">Published and class-only activities · {allocation?.deadlineAt ? `Roadmap deadline ${new Date(allocation.deadlineAt).toLocaleString()}` : "No roadmap deadline"}</p></div><div className="flex items-center gap-2"><span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-1 text-xs">{roadmapRows.length + visiblePublishedItems.filter((item) => !item.nodeId).length}</span><button type="button" onClick={() => startAdd("ROADMAP")} className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--surface-muted)]">+ Add</button></div></div>{renderPublishedRows(visiblePublishedItems.filter((item) => !item.nodeId))}{renderRows(roadmapRows)}</section>}
      {nodeRows.map(({ node, rows }) => { const published = visiblePublishedItems.filter((item) => item.nodeId === node.id); const nodeDeadline = allocation?.nodeDeadlines?.[node.id] || allocation?.deadlineAt; return <details key={node.id} open={expandedNodeIds.includes(node.id)} onToggle={(event) => { const isOpen = event.currentTarget.open; setExpandedNodeIds((current) => isOpen ? current.includes(node.id) ? current : [...current, node.id] : current.filter((id) => id !== node.id)); }} className="group rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5"><summary className="flex cursor-pointer list-none items-center justify-between gap-3"><div><h4 className="font-semibold">{node.label}</h4><p className="text-xs text-[var(--foreground-muted)]">{published.length + rows.length ? `${published.length + rows.length} effective activities` : "No activities yet"} · {nodeDeadline ? `Due ${new Date(nodeDeadline).toLocaleString()}` : "No node deadline"}</p></div><div className="flex items-center gap-2"><span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-1 text-xs">{published.length + rows.length}</span><span aria-hidden="true" className="text-[var(--foreground-muted)] transition group-open:rotate-180">⌄</span></div></summary><div className="mt-4 border-t border-[var(--border)] pt-3">{published.length > 0 || rows.length > 0 ? <><div className="mb-3 flex justify-end"><button type="button" onClick={() => startAdd("NODE", node.id)} className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--surface-muted)]">+ Add Quiz to this node</button></div>{renderPublishedRows(published)}{renderRows(rows)}</> : <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-[var(--foreground-muted)]">No activities yet in this node.</p><button type="button" onClick={() => startAdd("NODE", node.id)} className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--surface-muted)]">+ Add Quiz to this node</button></div>}</div></details>; })}
    </div>}</div>}

    </>}
    {addOpen && <div className="fixed inset-0 z-[240] flex items-center justify-center bg-black/40 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) closeAdd(); }}><section role="dialog" aria-modal="true" aria-labelledby="add-class-activity-title" className="class-modal-origin-scale max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xl">
      <header className="flex items-start justify-between border-b border-[var(--border)] px-5 py-4"><div><h3 id="add-class-activity-title" className="text-lg font-semibold">Add activity</h3><p className="mt-1 text-sm text-[var(--foreground-muted)]">Choose where it belongs and how to add it.</p></div><button type="button" onClick={closeAdd} aria-label="Close" className="rounded-lg px-2 py-1 text-xl text-[var(--foreground-muted)] hover:bg-[var(--surface-muted)]">×</button></header>
      <div className="space-y-5 p-5">
        <fieldset><legend className="mb-2 text-sm font-semibold">1. Choose a method</legend><div className="grid gap-3 sm:grid-cols-2">{([["CREATE", "Create new", "Make a new activity for this class."], ["LIBRARY", "From library", "Use one of your saved activities."]] as const).map(([value, label, detail]) => <label key={value} className={`cursor-pointer rounded-xl border p-4 transition ${method === value ? "border-[var(--accent)] bg-[var(--surface-muted)] ring-1 ring-[var(--accent)]" : "border-[var(--border)] hover:bg-[var(--surface-muted)]"}`}><input className="sr-only" type="radio" name="activity-method" checked={method === value} onChange={() => { setMethod(value); setActionError(""); }} /><span className="block text-sm font-semibold">{label}</span><span className="mt-1 block text-xs text-[var(--foreground-muted)]">{detail}</span></label>)}</div></fieldset>
        <fieldset><legend className="mb-2 text-sm font-semibold">2. Choose placement</legend><div className="grid gap-3 sm:grid-cols-2">{([["ROADMAP", "Roadmap level", "Shown in the class roadmap activities."], ["NODE", "Node level", "Shown while students study a specific node."]] as const).map(([value, label, detail]) => <label key={value} className={`cursor-pointer rounded-xl border p-3 transition ${scope === value ? "border-[var(--accent)] bg-[var(--surface-muted)] ring-1 ring-[var(--accent)]" : "border-[var(--border)] hover:bg-[var(--surface-muted)]"}`}><input className="sr-only" type="radio" name="activity-scope" checked={scope === value} onChange={() => chooseScope(value)} /><span className="block text-sm font-semibold">{label}</span><span className="mt-1 block text-xs text-[var(--foreground-muted)]">{detail}</span></label>)}</div></fieldset>
        {scope === "NODE" && <label className="block text-sm font-medium">3. Select a Published node<select className={`${fieldClass} mt-1`} value={nodeId} onChange={(event) => setNodeId(event.target.value)}><option value="">Choose a node</option>{nodes.map((node) => <option key={node.id} value={node.id}>{node.label}</option>)}</select></label>}
        <fieldset><legend className="mb-2 text-sm font-semibold">{scope === "NODE" ? "4." : "3."} Choose activity type</legend><div className="flex flex-wrap gap-2">{allowedTypes.map((type) => <button key={type} type="button" aria-pressed={activityType === type} onClick={() => { setActivityType(type); setSelectedAssetId(""); setActionError(""); }} className={`rounded-lg border px-3 py-2 text-sm ${activityType === type ? "border-[var(--accent)] bg-[var(--accent)] font-semibold text-[var(--accent-fg)]" : "border-[var(--border)] hover:bg-[var(--surface-muted)]"}`}>{TYPE_LABEL[type]}</button>)}</div></fieldset>
        {method === "LIBRARY" ? <div className="space-y-3"><label className="block text-sm font-medium">Find in your {TYPE_LABEL[activityType]} library<input className={`${fieldClass} mt-1`} value={librarySearch} onChange={(event) => { setLibrarySearch(event.target.value); setLibraryPage(0); }} placeholder="Search by title" /></label><label className="block text-sm font-medium">Select activity<select className={`${fieldClass} mt-1`} value={selectedAssetId} onChange={(event) => setSelectedAssetId(event.target.value)}><option value="">Choose an activity</option>{assets.map((asset) => <option key={asset.id} value={asset.id}>{asset.title}</option>)}</select></label><div className="flex items-center justify-between text-xs text-[var(--foreground-muted)]"><button type="button" disabled={libraryPage <= 0} onClick={() => setLibraryPage((page) => page - 1)} className="rounded-lg border border-[var(--border)] px-3 py-1.5 disabled:opacity-50">Previous</button><span>Page {libraryPage + 1} of {Math.max(libraryPageCount, 1)}</span><button type="button" disabled={libraryPage + 1 >= libraryPageCount} onClick={() => setLibraryPage((page) => page + 1)} className="rounded-lg border border-[var(--border)] px-3 py-1.5 disabled:opacity-50">Next</button></div></div> : <p className="rounded-xl bg-[var(--surface-muted)] px-4 py-3 text-sm text-[var(--foreground-muted)]">{activityType === "FLASHCARD" ? "A new set will be created for this class, then opened in the existing flashcard editor." : `A new ${TYPE_LABEL[activityType].toLowerCase()} will be created for this class.`}</p>}
        {(method === "LIBRARY" ? libraryError : actionError) && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{method === "LIBRARY" ? libraryError || actionError : actionError}</p>}
      </div>
      <footer className="flex justify-end gap-2 border-t border-[var(--border)] px-5 py-4"><button type="button" onClick={closeAdd} className="rounded-xl border border-[var(--border)] px-4 py-2 text-sm">Cancel</button>{method === "LIBRARY" && <button type="button" onClick={() => void addLibraryActivity()} disabled={busy || !selectedAssetId || (scope === "NODE" && !nodeId)} className="rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] disabled:opacity-50">{busy ? "Adding…" : "Add to class"}</button>}{method === "CREATE" && <button type="button" onClick={() => { if (scope === "NODE" && !nodeId) { setActionError("Choose a Published node first."); return; } setActionError(""); setEditorOpen(true); }} disabled={scope === "NODE" && !nodeId} className="rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] disabled:opacity-50">Continue to editor</button>}</footer>
    </section></div>}
    <CreateQuizModal isOpen={editorOpen && activityType === "QUIZ"} onClose={() => setEditorOpen(false)} onCreate={createActivity} isCreating={busy} contextLabel="class" />
    {editorOpen && activityType === "ASSIGNMENT" && <div className="fixed inset-0 z-[241] flex items-center justify-center bg-black/40 p-4"><section role="dialog" aria-modal="true" aria-label="Create class assignment" className="class-modal-origin-scale max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl"><h3 className="mb-4 text-lg font-semibold">Create assignment</h3><AssignmentForm onSubmit={createActivity} onCancel={() => { if (!busy) setEditorOpen(false); }} /></section></div>}
    {editorOpen && activityType === "FLASHCARD" && <CreateFlashcardDialog busy={busy} onCancel={() => setEditorOpen(false)} onCreate={(title, description) => createActivity({ title, description })} />}
    {placementToRemove && <div className="fixed inset-0 z-[250] flex items-center justify-center bg-black/40 p-4"><section role="dialog" aria-modal="true" aria-labelledby="remove-class-activity-title" className="class-modal-origin-scale w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xl"><h4 id="remove-class-activity-title" className="text-lg font-semibold">Remove activity from class?</h4><p className="mt-3 text-sm text-[var(--foreground-muted)]">Students will no longer see this activity here. Existing student results will be preserved.</p>{actionError && <p role="alert" className="mt-3 text-sm text-red-700">{actionError}</p>}<div className="mt-6 flex justify-end gap-3"><button type="button" disabled={Boolean(removingPlacementId)} onClick={() => setPlacementToRemove(null)} className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm">Cancel</button><button type="button" disabled={Boolean(removingPlacementId)} onClick={() => void removePlacement()} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{removingPlacementId ? "Removing…" : "Remove activity"}</button></div></section></div>}
    {pendingLibraryPrompt && <LibraryOptInDialog title={pendingLibraryPrompt.title} destination={`${className || "this class"} ${scope === "NODE" ? "node" : "roadmap"}`} saving={libraryPromptBusy} error={libraryPromptError} onChoose={(save) => void resolveLibraryPrompt(save)} />}
  </section>;
}

function CreateFlashcardDialog({ busy, onCancel, onCreate }: { busy: boolean; onCancel: () => void; onCreate: (title: string, description?: string) => Promise<void> }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  return <div className="fixed inset-0 z-[242] flex items-center justify-center bg-black/40 p-4"><section role="dialog" aria-modal="true" aria-label="Create class flashcard set" className="class-modal-origin-scale w-full max-w-xl rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl"><h3 className="mb-4 text-lg font-semibold">Create flashcard set</h3><div className="space-y-3"><label className="block text-sm font-medium">Title<input className={`${fieldClass} mt-1`} value={title} onChange={(event) => setTitle(event.target.value)} autoFocus /></label><label className="block text-sm font-medium">Description<textarea className={`${fieldClass} mt-1`} rows={3} value={description} onChange={(event) => setDescription(event.target.value)} /></label></div><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={onCancel} disabled={busy} className="rounded-xl border border-[var(--border)] px-4 py-2 text-sm">Cancel</button><button type="button" onClick={() => void onCreate(title, description)} disabled={busy || !title.trim()} className="rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] disabled:opacity-50">{busy ? "Creating…" : "Create set"}</button></div></section></div>;
}

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"><span>{message}</span><button type="button" onClick={onRetry} className="font-semibold underline">Retry</button></div>;
}
