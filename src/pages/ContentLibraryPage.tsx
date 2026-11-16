import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { BookOpenCheck, ClipboardCheck, Layers3 } from "lucide-react";
import { RoadmapService } from "../service/roadmap.service";
import { ContentLibraryService } from "../service/content-library.service";
import type { RoadmapDraftResponse, RoadmapResponse } from "../types/dto/roadmap.dto";
import { classroomService } from "../features/classes/class.service";
import ContentLibraryGroup from "./content-library/ContentLibraryGroup";
import { isValidActivityScope, resolveActivityScope } from "./content-library/attachment-scope";

type AssetKind = "QUIZ" | "ASSIGNMENT" | "FLASHCARD";
type Asset = { id: string; title: string; description?: string | null; kind: AssetKind; listed?: boolean | null };
type AssetUsage = { state: string; roadmapId: string; roadmapName?: string | null; usageId?: string | null; logicalActivityId?: string | null; scope: "ROADMAP" | "NODE"; nodeId?: string | null; allocationId?: string | null; classId?: string | null; checkpointId?: string | null; checkpointSequence?: number | null; publishEventId?: string | null; placementUpdatedAt?: string | null };
const ignoreGroupCount = (_count: number) => {};

export default function ContentLibraryPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [activeKind, setActiveKind] = useState<AssetKind>(() => {
    const requested = new URLSearchParams(location.search).get("kind");
    return requested === "QUIZ" || requested === "FLASHCARD" || requested === "ASSIGNMENT" ? requested : "ASSIGNMENT";
  });
  const [assetCounts, setAssetCounts] = useState<Record<AssetKind, number | null>>({ ASSIGNMENT: null, QUIZ: null, FLASHCARD: null });
  const [assetCountErrors, setAssetCountErrors] = useState<Partial<Record<AssetKind, boolean>>>({});
  const [libraryRevision, setLibraryRevision] = useState(0);
  const [selectedAttachAsset, setSelectedAttachAsset] = useState<Asset | null>(null);
  const [roadmaps, setRoadmaps] = useState<RoadmapResponse[]>([]);
  const [draft, setDraft] = useState<RoadmapDraftResponse>();
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftError, setDraftError] = useState("");
  const [roadmapId, setRoadmapId] = useState("");
  const [destinationMode, setDestinationMode] = useState<"DRAFT" | "CLASS">("DRAFT");
  const [classes, setClasses] = useState<Array<{ classId: string; name: string; owner?: boolean }>>([]);
  const [classId, setClassId] = useState("");
  const [classAllocations, setClassAllocations] = useState<Array<{ allocationId: string; roadmapId: string }>>([]);
  const [allocationId, setAllocationId] = useState("");
  const [publishedNodes, setPublishedNodes] = useState<Array<{ nodeId: string; label?: string }>>([]);
  const [nodeId, setNodeId] = useState("");
  const [attachScope, setAttachScope] = useState<"ROADMAP" | "NODE">("ROADMAP");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [usageSource, setUsageSource] = useState<Asset | null>(null);
  const [usages, setUsages] = useState<AssetUsage[]>([]);
  const [usageError, setUsageError] = useState("");
  const [usageLoading, setUsageLoading] = useState(false);
  const [replacementAssetId, setReplacementAssetId] = useState("");
  const [selectedUsage, setSelectedUsage] = useState<AssetUsage | null>(null);
  const [redoRosters, setRedoRosters] = useState<Record<string, Array<{ userId: string; displayName: string }>>>({});
  const [redoAllocationIds, setRedoAllocationIds] = useState<string[]>([]);
  const [redoStudents, setRedoStudents] = useState<Record<string, string[]>>({});
  const [redoReason, setRedoReason] = useState("");
  const replacementRequestId = useRef("");
  const classPlacementRequestId = useRef<{ fingerprint: string; id: string } | null>(null);
  const assetCountRequestId = useRef(0);

  useEffect(() => {
    const requested = new URLSearchParams(location.search).get("kind");
    if (requested === "QUIZ" || requested === "FLASHCARD" || requested === "ASSIGNMENT") setActiveKind(requested);
  }, [location.search]);

  const refreshAssetCounts = useCallback(async () => {
    const requestId = ++assetCountRequestId.current;
    const kinds: AssetKind[] = ["ASSIGNMENT", "QUIZ", "FLASHCARD"];
    const results = await Promise.allSettled(kinds.map((kind) => ContentLibraryService.list(kind, "", 0, 1)));
    if (requestId !== assetCountRequestId.current) return;
    setAssetCounts((current) => {
      const next = { ...current };
      results.forEach((result, index) => { next[kinds[index]] = result.status === "fulfilled" ? result.value.result?.totalElements ?? 0 : null; });
      return next;
    });
    setAssetCountErrors(Object.fromEntries(kinds.map((kind, index) => [kind, results[index].status === "rejected"])));
  }, []);

  useEffect(() => { void refreshAssetCounts(); }, [libraryRevision, refreshAssetCounts]);

  useEffect(() => {
    void RoadmapService.getMyRoadmap({ page: 1, size: 100 }).then((response) => {
      const items = response.result?.data ?? [];
      setRoadmaps(items);
      if (items[0]) setRoadmapId(items[0].id);
    }).catch(() => setError("We couldn't load your roadmaps. Refresh the page to try again."));
  }, []);

  useEffect(() => {
    const state = location.state as { replaceSource?: Asset; replacementAssetId?: string } | null;
    if ((state as { libraryAssetCreated?: boolean; kind?: AssetKind } | null)?.libraryAssetCreated) {
      setLibraryRevision((value) => value + 1);
      const kind = (state as { kind?: AssetKind }).kind;
      if (kind) setActiveKind(kind);
      navigate(location.pathname, { replace: true, state: null });
      return;
    }
    if (!state?.replaceSource || !state.replacementAssetId) return;
    setUsageSource(state.replaceSource);
    setReplacementAssetId(state.replacementAssetId);
    setSelectedUsage(null);
    void loadAssetUsages(state.replaceSource);
    navigate(location.pathname, { replace: true, state: null });
  // location state is a one-shot handoff from a saved copy.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);

  useEffect(() => {
    let active = true;
    void classroomService.list().then((items) => {
      if (!active) return;
      const owned = items.filter((item) => item.owner);
      setClasses(owned);
      setClassId((current) => owned.some((item) => item.classId === current) ? current : owned[0]?.classId ?? "");
    }).catch(() => { if (active) setClasses([]); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    setClassAllocations([]); setAllocationId(""); setPublishedNodes([]);
    if (!classId) return;
    void classroomService.allocations(classId).then((items) => {
      if (!active) return;
      setClassAllocations(items);
      setAllocationId((current) => items.some((item) => item.allocationId === current) ? current : items[0]?.allocationId ?? "");
    }).catch(() => { if (active) setClassAllocations([]); });
    return () => { active = false; };
  }, [classId]);

  useEffect(() => {
    let active = true;
    setPublishedNodes([]);
    if (!classId || !allocationId) return;
    void classroomService.publishedAllocation(classId, allocationId).then((result) => {
      if (active) setPublishedNodes(result.published.nodes ?? []);
    }).catch(() => { if (active) setPublishedNodes([]); });
    return () => { active = false; };
  }, [classId, allocationId]);

  useEffect(() => {
    setDraft(undefined);
    setNodeId("");
    setDraftError("");
    if (!roadmapId) return;
    let cancelled = false;
    setDraftLoading(true);
    void RoadmapService.getRoadmapDraft(roadmapId).then((response) => {
      if (!cancelled) setDraft(response.result);
    }).catch(() => {
      if (!cancelled) setDraftError("We couldn't load the selected roadmap Draft. Try selecting the roadmap again.");
    }).finally(() => {
      if (!cancelled) setDraftLoading(false);
    });
    return () => { cancelled = true; };
  }, [roadmapId]);

  const selectedNodes = useMemo(() => draft?.nodes ?? [], [draft]);

  const confirmAttach = async (asset: Asset) => {
    const scope = resolveActivityScope(asset.kind, attachScope);
    if (destinationMode === "CLASS") {
      if (!classId || !allocationId || (scope === "NODE" && !nodeId)) return;
      const fingerprint = JSON.stringify({ classId, allocationId, scope, nodeId: scope === "NODE" ? nodeId : null, type: asset.kind, id: asset.id });
      if (classPlacementRequestId.current?.fingerprint !== fingerprint) classPlacementRequestId.current = { fingerprint, id: crypto.randomUUID() };
      setBusyId(asset.id); setMessage(""); setError("");
      try {
        await classroomService.addPlacement(classId, allocationId, { requestId: classPlacementRequestId.current.id,
          scope, nodeId: scope === "NODE" ? nodeId : null, assetType: asset.kind, assetId: asset.id, position: 0 });
        classPlacementRequestId.current = null;
        setMessage(`“${asset.title}” was assigned to the selected class node.`);
      } catch { setError(`We couldn't assign “${asset.title}”. Check the Published node and class permissions, then retry.`); }
      finally { setBusyId(""); }
      return;
    }
    if (!roadmapId || (scope === "NODE" && !nodeId)) return;
    setBusyId(asset.id);
    setMessage("");
    setError("");
    try {
      await RoadmapService.attachActivityToDraft(roadmapId, {
        assetType: asset.kind,
        assetId: asset.id,
        scope,
        nodeId: scope === "NODE" ? nodeId : null,
        position: draft?.attachments?.length ?? 0,
      });
      setMessage(`“${asset.title}” was attached to the Draft. Publish the roadmap to make it available to learners.`);
    } catch {
      setError(`We couldn't attach “${asset.title}”. Check that you own the asset and selected a valid destination.`);
    } finally {
      setBusyId("");
    }
  };

  const attach = async (asset: Asset) => { setSelectedAttachAsset(asset); setDestinationMode("DRAFT"); setAttachScope(asset.kind === "QUIZ" ? "NODE" : "ROADMAP"); setNodeId(""); setMessage(""); setError(""); };

  const createLibraryAsset = async (targetKind: AssetKind, title: string, description: string, assignmentType: "TEXT_SUBMISSION" | "FILE_UPLOAD", _durationMinutes?: number, _maxAttempts?: number, selectedRoadmapId?: string) => {
    if (targetKind === "QUIZ") {
      navigate("/quizzes/new/questions", {
        state: {
          pendingQuizCreation: {
            context: "LIBRARY",
            quiz: { title, description: description || undefined, durationMinutes: _durationMinutes, maxAttempts: _maxAttempts, visible: false },
            requestId: crypto.randomUUID(),
          },
        },
      });
      return;
    }
    if (targetKind === "ASSIGNMENT") {
      navigate("/assignments/new", { state: { pendingRoadmapAssignment: {
        context: "LIBRARY", roadmapId: selectedRoadmapId,
        roadmapName: roadmaps.find((item) => item.id === selectedRoadmapId)?.name,
        title, description, assignmentType,
      } } });
      return;
    }
    navigate("/flashcards/teacher/new", { state: { pendingRoadmapFlashcard: {
      context: "LIBRARY", roadmapId: selectedRoadmapId,
      roadmapName: roadmaps.find((item) => item.id === selectedRoadmapId)?.name,
      title, description,
    } } });
    return;
  };

  const loadAssetUsages = async (asset: Asset) => {
    setUsageLoading(true);
    setUsageError("");
    try {
      setUsages((await RoadmapService.getAssetUsage(asset.kind, asset.id)).result ?? []);
    } catch {
      setUsages([]);
      setUsageError("We couldn't load where this asset is used.");
    } finally {
      setUsageLoading(false);
    }
  };

  const copyAsset = (asset: Asset) => {
    if (asset.kind === "QUIZ") {
      navigate(`/content-library/copy-quiz/${encodeURIComponent(asset.id)}`);
      return;
    }
    navigate(`/content-library/copy/${asset.kind}/${encodeURIComponent(asset.id)}`);
  };

  const removeFromLibrary = async (asset: Asset) => {
    setBusyId(asset.id); setMessage(""); setError("");
    try {
      await ContentLibraryService.setListed(asset.kind, asset.id, false);
      setLibraryRevision((value) => value + 1);
      setMessage(`“${asset.title}” was removed from the library. Existing roadmap, class and evidence references are unchanged.`);
      setLibraryRevision((value) => value + 1);
    } catch { setError(`We couldn't remove “${asset.title}” from the library.`); }
    finally { setBusyId(""); }
  };

  const applyReplacement = async () => {
    if (!usageSource || !selectedUsage || !replacementAssetId || !selectedUsage.logicalActivityId) return;
    if (!replacementRequestId.current) replacementRequestId.current = crypto.randomUUID();
    setBusyId(usageSource.id); setError(""); setMessage("");
    try {
      const request = { expectedAssetId: usageSource.id, assetType: usageSource.kind, newAssetId: replacementAssetId };
      let changeEventId = "";
      if (selectedUsage.state === "DRAFT") {
        if (!selectedUsage.checkpointId || selectedUsage.checkpointSequence == null) throw new Error("The Draft checkpoint changed. Reload usage and try again.");
        await RoadmapService.replaceDraftActivity(selectedUsage.roadmapId, selectedUsage.logicalActivityId, {
          ...request, expectedCheckpointId: selectedUsage.checkpointId, expectedCheckpointSequence: selectedUsage.checkpointSequence,
        });
      } else if (selectedUsage.state === "PUBLISHED") {
        if (!selectedUsage.publishEventId) throw new Error("Published state could not be verified. Reload usage and try again.");
        const patched = await RoadmapService.replacePublishedActivity(selectedUsage.roadmapId, selectedUsage.logicalActivityId, {
          ...request, requestId: replacementRequestId.current, expectedPublishEventId: selectedUsage.publishEventId,
        });
        changeEventId = patched.result?.publishEventId ?? "";
      } else if (selectedUsage.state === "CLASS_PLACEMENT" && selectedUsage.allocationId && selectedUsage.classId && selectedUsage.usageId) {
        if (!selectedUsage.placementUpdatedAt) throw new Error("The class activity changed. Reload usage and try again.");
        const patched = await classroomService.replacePlacement(selectedUsage.classId, selectedUsage.allocationId, selectedUsage.usageId, {
          requestId: replacementRequestId.current, expectedAssetId: usageSource.id, newAssetId: replacementAssetId,
          expectedUpdatedAt: selectedUsage.placementUpdatedAt,
        });
        changeEventId = patched.events?.at(-1)?.requestId ?? "";
      } else if (selectedUsage.state === "ALLOCATION_SHARED" && selectedUsage.allocationId && selectedUsage.classId) {
        if (!selectedUsage.publishEventId) throw new Error("The Published roadmap changed. Reload usage and try again.");
        const patched = await classroomService.overrideSharedActivity(selectedUsage.classId, selectedUsage.allocationId,
          selectedUsage.logicalActivityId, { requestId: replacementRequestId.current, expectedAssetId: usageSource.id,
            newAssetId: replacementAssetId, assetType: usageSource.kind, expectedPublishEventId: selectedUsage.publishEventId });
        changeEventId = patched.events?.at(-1)?.requestId ?? "";
      } else {
        throw new Error("This usage inherits the shared Published attachment. Replace its Published location to affect all classes using it.");
      }
      const redoTargets = selectedUsage.state === "PUBLISHED"
        ? usages.filter((usage) => usage.state === "ALLOCATION_SHARED" && usage.allocationId && usage.classId
          && redoAllocationIds.includes(usage.allocationId) && (redoStudents[usage.allocationId] ?? []).length > 0)
        : (selectedUsage.state === "CLASS_PLACEMENT" || selectedUsage.state === "ALLOCATION_SHARED") && selectedUsage.allocationId && selectedUsage.classId
          && redoAllocationIds.includes(selectedUsage.allocationId) && (redoStudents[selectedUsage.allocationId] ?? []).length > 0
          ? [selectedUsage] : [];
      const redoFailures: string[] = [];
      if (redoTargets.length && changeEventId && usageSource.kind !== "FLASHCARD") {
        for (const target of redoTargets) {
          if (!target.allocationId || !target.classId || !selectedUsage.logicalActivityId) continue;
          try {
            await classroomService.requestRedo(target.classId, target.allocationId, {
              logicalActivityId: selectedUsage.logicalActivityId, changeEventId, assetType: usageSource.kind,
              assetId: replacementAssetId, studentIds: redoStudents[target.allocationId] ?? [], reason: redoReason.trim(),
            });
          } catch { redoFailures.push(target.classId); }
        }
      }
      setMessage(`“${usageSource.title}” was replaced with its copy at the selected location.`);
      replacementRequestId.current = "";
      if (redoFailures.length) setError(`The asset was replaced, but redo requests could not be sent to ${redoFailures.length} class allocation. Open the class page to retry.`);
      setSelectedUsage(null);
      setUsages((current) => current.filter((item) => item !== selectedUsage));
    } catch { setError("We couldn't replace the asset at the selected location. Its current version was kept."); }
    finally { setBusyId(""); }
  };

  const chooseUsage = async (usage: AssetUsage) => {
    replacementRequestId.current = "";
    setSelectedUsage(usage); setRedoAllocationIds([]); setRedoStudents({}); setRedoReason(""); setRedoRosters({});
    if (usage.state === "PUBLISHED") {
      const allocations = usages.filter((item) => item.state === "ALLOCATION_SHARED" && item.allocationId && item.classId);
      const entries = await Promise.all(allocations.map(async (item) => {
        try {
          const value = await classroomService.get(item.classId!);
          return [item.allocationId!, value.students ?? []] as const;
        } catch { return [item.allocationId!, []] as const; }
      }));
      setRedoRosters(Object.fromEntries(entries));
    } else if ((usage.state === "CLASS_PLACEMENT" || usage.state === "ALLOCATION_SHARED") && usage.classId && usage.allocationId) {
      try { const value = await classroomService.get(usage.classId); setRedoRosters({ [usage.allocationId]: value.students ?? [] }); }
      catch { setRedoRosters({ [usage.allocationId]: [] }); }
    }
  };

  const openAsset = (asset: Asset) => {
    if (asset.kind === "QUIZ") {
      const source = `${location.pathname}${location.search}${location.hash}`;
      navigate(`/quizzes/${encodeURIComponent(asset.id)}/questions?returnTo=${encodeURIComponent(source)}`);
      return;
    }
    navigate(`/content-library/open/${asset.kind}/${encodeURIComponent(asset.id)}`);
  };

  const usageLabels: Record<AssetUsage["state"], string> = {
    DRAFT: "Draft",
    PUBLISHED: "Published",
    CLASS_PLACEMENT: "Class activity",
    ALLOCATION_SHARED: "Shared with class",
    ALLOCATION_OVERRIDDEN: "Class override",
  };
  const scope = selectedAttachAsset ? resolveActivityScope(selectedAttachAsset.kind, attachScope) : "ROADMAP";
  const canAttach = destinationMode === "CLASS"
    ? Boolean(selectedAttachAsset && classId && allocationId && isValidActivityScope(selectedAttachAsset.kind, scope, scope === "NODE" && publishedNodes.some((node) => node.nodeId === nodeId) ? nodeId : scope === "ROADMAP" ? null : undefined))
    : Boolean(selectedAttachAsset && roadmapId && draft && isValidActivityScope(selectedAttachAsset.kind, scope, scope === "NODE" && draft.nodes?.some((node) => node.nodeId === nodeId) ? nodeId : scope === "ROADMAP" ? null : undefined));

  return (
    <main className="mx-auto min-h-screen max-w-7xl px-4 py-8 font-sans text-ink-900 sm:px-6 lg:px-8">
      <header className="mb-7">
        <p className="text-sm font-semibold uppercase tracking-wide text-primary-700">Reusable content</p>
        <h1 className="mt-1 text-3xl font-bold">Content Library</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-ink-600">Choose a content type to find, create, or attach reusable learning material.</p>
      </header>

      {message && <p role="status" className="mb-4 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">{message}</p>}
      {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <section aria-label="Content types" className="mb-6 grid gap-3 sm:grid-cols-3">
        {([
          { kind: "ASSIGNMENT", title: "Assignments", description: "Written and file submissions", Icon: ClipboardCheck },
          { kind: "QUIZ", title: "Quizzes", description: "Questions and assessments", Icon: BookOpenCheck },
          { kind: "FLASHCARD", title: "Flashcards", description: "Study sets and cards", Icon: Layers3 },
        ] as const).map(({ kind: groupKind, title, description, Icon }) => <button key={groupKind} type="button" aria-pressed={activeKind === groupKind} onClick={() => setActiveKind(groupKind)} className={`group flex min-h-28 items-center gap-4 rounded-2xl border p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 motion-reduce:transform-none motion-reduce:transition-none sm:p-5 ${activeKind === groupKind ? "border-primary-400 bg-primary-50 ring-2 ring-primary-100" : "border-ink-200 bg-white hover:border-primary-300"}`}>
          <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition-colors ${activeKind === groupKind ? "bg-primary-700 text-white" : "bg-ink-50 text-primary-700 group-hover:bg-primary-100"}`}><Icon aria-hidden="true" size={22} strokeWidth={1.8} /></span>
          <span className="min-w-0"><span className="flex items-center gap-2 font-bold text-ink-900">{title}<span aria-label={assetCountErrors[groupKind] ? `${title} count unavailable` : `${title} count`} className="rounded-full bg-white/80 px-2 py-0.5 text-xs font-semibold text-ink-600">{assetCountErrors[groupKind] ? "—" : assetCounts[groupKind] ?? "…"}</span></span><span className="mt-1 block text-sm text-ink-600">{description}</span></span>
        </button>)}
      </section>
      <section aria-label={`${activeKind.toLowerCase()} library`} className="animate-in fade-in duration-200 motion-reduce:animate-none">
        <ContentLibraryGroup key={activeKind} kind={activeKind} refreshKey={libraryRevision} busy={Boolean(busyId)} roadmaps={roadmaps} onCountChange={ignoreGroupCount} onOpen={(item) => openAsset({ id: item.id, title: item.title, description: item.description, kind: item.assetType, listed: item.listed })} onAttach={(item) => void attach({ id: item.id, title: item.title, description: item.description, kind: item.assetType, listed: item.listed })} onCopy={(item) => copyAsset({ id: item.id, title: item.title, description: item.description, kind: item.assetType, listed: item.listed })} onRemove={(item) => void removeFromLibrary({ id: item.id, title: item.title, description: item.description, kind: item.assetType, listed: item.listed })} onCreate={createLibraryAsset} onPublished={() => setLibraryRevision((value) => value + 1)} />
      </section>

      {selectedAttachAsset && <div role="dialog" aria-modal="true" aria-label={`Attach ${selectedAttachAsset.title}`} className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/40 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedAttachAsset(null); }}>
        <section className="w-full max-w-xl space-y-4 rounded-3xl border border-ink-100 bg-white p-6 shadow-2xl">
          <header><p className="text-xs font-bold uppercase tracking-[0.16em] text-primary-700">Attach selected content</p><h2 className="mt-1 text-xl font-bold">{selectedAttachAsset.title}</h2><p className="mt-1 text-sm text-ink-600">{selectedAttachAsset.kind === "QUIZ" ? "Place this Quiz on the roadmap or inside a node." : "Assignment and Flashcard assets attach at roadmap level."} Draft changes become available to learners after Publish; class placement affects only the selected class.</p></header>
          <label className="block text-sm font-semibold">Destination<select value={destinationMode} onChange={(event) => { setDestinationMode(event.target.value as "DRAFT" | "CLASS"); setNodeId(""); }} className="mt-1 w-full rounded-xl border border-ink-300 bg-white px-3 py-2.5"><option value="DRAFT">Shared roadmap Draft</option><option value="CLASS">One managed class</option></select></label>
          {selectedAttachAsset.kind === "QUIZ" ? <label className="block text-sm font-semibold">Attach at<select value={attachScope} onChange={(event) => { setAttachScope(event.target.value as "ROADMAP" | "NODE"); setNodeId(""); }} className="mt-1 w-full rounded-xl border border-ink-300 bg-white px-3 py-2.5"><option value="ROADMAP">Roadmap level</option><option value="NODE">Inside a node</option></select></label> : <p className="rounded-xl bg-primary-50 p-3 text-sm text-primary-900">This asset will be placed at the roadmap level.</p>}
          {destinationMode === "DRAFT" ? <>
            <label className="block text-sm font-semibold">Roadmap<select value={roadmapId} onChange={(event) => setRoadmapId(event.target.value)} className="mt-1 w-full rounded-xl border border-ink-300 px-3 py-2.5"><option value="">Select a roadmap</option>{roadmaps.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
            {scope === "NODE" && <label className="block text-sm font-semibold">Draft node<select value={nodeId} onChange={(event) => setNodeId(event.target.value)} disabled={!draft || draftLoading} className="mt-1 w-full rounded-xl border border-ink-300 px-3 py-2.5 disabled:bg-ink-50"><option value="">Select a node</option>{selectedNodes.map((node) => <option key={node.nodeId} value={node.nodeId}>{node.label || node.nodeId}</option>)}</select></label>}
            {draftError && <p role="alert" className="text-sm text-red-700">{draftError}</p>}
          </> : <>
            <label className="block text-sm font-semibold">Class<select value={classId} onChange={(event) => { setClassId(event.target.value); setNodeId(""); }} className="mt-1 w-full rounded-xl border border-ink-300 px-3 py-2.5"><option value="">Select a class you manage</option>{classes.map((item) => <option key={item.classId} value={item.classId}>{item.name}</option>)}</select></label>
            <label className="block text-sm font-semibold">Roadmap allocation<select value={allocationId} onChange={(event) => { setAllocationId(event.target.value); setNodeId(""); }} disabled={!classId} className="mt-1 w-full rounded-xl border border-ink-300 px-3 py-2.5 disabled:bg-ink-50"><option value="">Select allocation</option>{classAllocations.map((item) => <option key={item.allocationId} value={item.allocationId}>{roadmaps.find((r) => r.id === item.roadmapId)?.name ?? item.roadmapId}</option>)}</select></label>
            {scope === "NODE" && <label className="block text-sm font-semibold">Published node<select value={nodeId} onChange={(event) => setNodeId(event.target.value)} disabled={!allocationId} className="mt-1 w-full rounded-xl border border-ink-300 px-3 py-2.5 disabled:bg-ink-50"><option value="">Select a Published node</option>{publishedNodes.map((node) => <option key={node.nodeId} value={node.nodeId}>{node.label || node.nodeId}</option>)}</select></label>}
          </>}
          {destinationMode === "CLASS" && <p className="rounded-xl bg-primary-50 p-3 text-sm text-primary-900">This affects {classes.find((item) => item.classId === classId)?.name || "the selected class"}{scope === "NODE" ? ` at ${publishedNodes.find((node) => node.nodeId === nodeId)?.label || "the selected node"}` : " at roadmap level"} only.</p>}
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setSelectedAttachAsset(null)} className="rounded-xl border border-ink-300 px-4 py-2 text-sm font-semibold transition hover:bg-ink-50">Cancel</button><button type="button" onClick={() => void confirmAttach(selectedAttachAsset).then(() => { setSelectedAttachAsset(null); setLibraryRevision((value) => value + 1); })} disabled={Boolean(busyId) || !canAttach} className="rounded-xl bg-primary-700 px-4 py-2 text-sm font-bold text-white transition hover:bg-primary-800 hover:shadow-md disabled:opacity-50">{busyId === selectedAttachAsset.id ? "Attaching…" : "Confirm attachment"}</button></div>
        </section>
      </div>}

      {usageSource && <section aria-label="Asset usage and replacement" className="mt-5 space-y-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-amber-800">Copy and replace</p><h2 className="mt-1 font-semibold text-ink-900">Where “{usageSource.title}” is used</h2><p className="mt-1 text-sm text-ink-600">New copy: <span className="font-medium">{usageSource.title} (Copy)</span></p></div><button type="button" onClick={() => setUsageSource(null)} className="rounded-lg border border-ink-300 bg-white px-3 py-1.5 text-sm font-semibold text-ink-700 transition hover:bg-ink-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600">Close</button></div>
            {usageLoading ? <p className="rounded-lg bg-white p-3 text-sm text-ink-600">Loading asset usage…</p> : usageError ? <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-white p-3 text-sm text-red-700"><span>{usageError}</span><button type="button" onClick={() => void loadAssetUsages(usageSource)} className="rounded-lg border border-red-300 px-3 py-1.5 font-semibold transition hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-600">Retry</button></div> : !usages.length ? <p className="rounded-lg bg-white p-3 text-sm text-ink-600">No active usage was found for this asset. The copy is available in your library.</p> : <ul className="space-y-2">{usages.map((usage, index) => <li key={`${usage.state}-${usage.usageId}-${usage.allocationId}-${index}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink-200 bg-white p-3 transition hover:border-amber-300 hover:shadow-sm motion-reduce:transition-none">
              <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-ink-100 px-2 py-0.5 text-xs font-bold text-ink-700">{usageLabels[usage.state] ?? usage.state.replaceAll("_", " ")}</span><span className="font-medium">{usage.roadmapName ?? usage.roadmapId}</span></div><p className="mt-1 text-xs text-ink-600">{usage.scope === "NODE" ? `Node ${usage.nodeId}` : "Roadmap level"}{usage.classId ? ` · Class ${usage.classId}` : ""}{usage.allocationId ? ` · Allocation ${usage.allocationId}` : ""}</p></div>
              {usage.scope === "ROADMAP" ? <div className="flex flex-col items-start gap-1 sm:items-end"><span className="max-w-xs text-xs leading-5 text-ink-600">This activity is attached at roadmap level. You may reuse the asset on another roadmap or replace this attachment.</span><div className="flex flex-wrap gap-2"><button type="button" onClick={() => void attach(usageSource)} disabled={Boolean(busyId)} className="rounded-lg border border-primary-200 bg-white px-3 py-2 text-sm font-semibold text-primary-800 transition hover:bg-primary-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600">Attach to another roadmap</button>{usage.logicalActivityId && usage.state !== "ALLOCATION_OVERRIDDEN" && <button type="button" onClick={() => void chooseUsage(usage)} aria-pressed={selectedUsage === usage} className={`rounded-lg border px-3 py-2 text-sm font-semibold transition hover:border-primary-300 hover:bg-primary-50 ${selectedUsage === usage ? "border-primary-500 bg-primary-50 text-primary-800" : "border-ink-300 bg-white text-ink-700"}`}>Replace attachment</button>}</div></div>
                : usage.state === "ALLOCATION_OVERRIDDEN" ? <span className="text-xs text-ink-600">This class has its own override.</span>
                : usage.state === "ALLOCATION_SHARED" && usageSource.kind === "FLASHCARD" ? <span className="text-xs text-ink-600">Replacing the Published item updates classes that still share it.</span>
                  : <button type="button" onClick={() => void chooseUsage(usage)} aria-pressed={selectedUsage === usage} className={`rounded-lg border px-3 py-2 text-sm font-semibold transition hover:border-primary-300 hover:bg-primary-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600 motion-reduce:transition-none ${selectedUsage === usage ? "border-primary-500 bg-primary-50 text-primary-800" : "border-ink-300 bg-white text-ink-700"}`}>{usage.state === "ALLOCATION_SHARED" ? "Replace for this class" : "Select location"}</button>}
            </li>)}</ul>}
            {selectedUsage && <div role="group" aria-label="Confirm replacement" className="space-y-3 rounded-xl border border-amber-300 bg-white p-4">
              <div><h3 className="font-semibold">Confirm replacement</h3><p className="mt-1 text-sm text-ink-600">Replace at <strong>{usageLabels[selectedUsage.state] ?? selectedUsage.state}</strong> · {selectedUsage.roadmapName ?? selectedUsage.roadmapId}{selectedUsage.classId ? ` · Class ${selectedUsage.classId}` : ""}?</p></div>
              {usageSource.kind !== "FLASHCARD" && selectedUsage.state !== "DRAFT" && <fieldset className="space-y-2"><legend className="text-sm font-semibold">Request students to redo (optional)</legend><p className="text-xs text-ink-600">Nothing is selected by default. Existing results will be kept.</p>
                {(selectedUsage.state === "PUBLISHED" ? usages.filter((item) => item.state === "ALLOCATION_SHARED" && item.allocationId && item.classId) : [selectedUsage]).filter((item) => item.allocationId).map((item) => {
                  const allocationId = item.allocationId!; const enabled = redoAllocationIds.includes(allocationId);
                  return <div key={allocationId} className="rounded-lg border border-ink-200 p-3"><label className="flex gap-2 text-sm"><input type="checkbox" checked={enabled} onChange={(event) => setRedoAllocationIds((current) => event.target.checked ? [...current, allocationId] : current.filter((id) => id !== allocationId))} />Class {item.classId}</label>
                    {enabled && (redoRosters[allocationId] ?? []).map((student) => <label key={student.userId} className="ml-5 mt-2 flex gap-2 text-xs"><input type="checkbox" checked={(redoStudents[allocationId] ?? []).includes(student.userId)} onChange={(event) => setRedoStudents((current) => ({ ...current, [allocationId]: event.target.checked ? [...(current[allocationId] ?? []), student.userId] : (current[allocationId] ?? []).filter((id) => id !== student.userId) }))} />{student.displayName || student.userId}</label>)}
                  </div>;
                })}
                {redoAllocationIds.some((id) => (redoStudents[id] ?? []).length > 0) && <label className="block text-sm font-medium">Reason<input aria-label="Reason" className="mt-1 w-full rounded-lg border border-ink-300 px-3 py-2" maxLength={500} value={redoReason} onChange={(event) => setRedoReason(event.target.value)} /></label>}
              </fieldset>}
              <div className="flex flex-wrap gap-2"><button type="button" onClick={() => void applyReplacement()} disabled={Boolean(busyId) || !replacementAssetId || (redoAllocationIds.some((id) => (redoStudents[id] ?? []).length > 0) && !redoReason.trim())} className="rounded-lg bg-primary-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-800 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-50">{busyId ? "Applying…" : "Confirm replacement"}</button><button type="button" onClick={() => setSelectedUsage(null)} className="rounded-lg border border-ink-300 px-4 py-2 text-sm font-semibold text-ink-700 transition hover:bg-ink-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600">Cancel</button></div>
            </div>}
          </section>}
    </main>
  );
}
