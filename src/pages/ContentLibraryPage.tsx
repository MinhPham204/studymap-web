import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AssignmentService } from "../service/assignment.service";
import { FlashcardService } from "../service/flashcard.service";
import { QuizService } from "../service/quiz.service";
import { RoadmapService } from "../service/roadmap.service";
import type { FlashcardSet } from "../types/dto/flashcard";
import type { AssignmentApiItem } from "../types/dto/assignment";
import type { Quiz } from "../types/dto/quiz";
import type { RoadmapDraftResponse, RoadmapResponse } from "../types/dto/roadmap.dto";
import { classroomService } from "../features/classes/class.service";

type AssetKind = "QUIZ" | "ASSIGNMENT" | "FLASHCARD";
type Asset = { id: string; title: string; description?: string | null; kind: AssetKind };
type AssetUsage = { state: string; roadmapId: string; roadmapName?: string | null; usageId?: string | null; logicalActivityId?: string | null; scope: "ROADMAP" | "NODE"; nodeId?: string | null; allocationId?: string | null; classId?: string | null };

export default function ContentLibraryPage() {
  const navigate = useNavigate();
  const [kind, setKind] = useState<AssetKind>("QUIZ");
  const [assets, setAssets] = useState<Asset[]>([]);
  const [roadmaps, setRoadmaps] = useState<RoadmapResponse[]>([]);
  const [draft, setDraft] = useState<RoadmapDraftResponse>();
  const [roadmapId, setRoadmapId] = useState("");
  const [scope, setScope] = useState<"ROADMAP" | "NODE">("ROADMAP");
  const [nodeId, setNodeId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [loading, setLoading] = useState(true);
  const [usageSource, setUsageSource] = useState<Asset | null>(null);
  const [usages, setUsages] = useState<AssetUsage[]>([]);
  const [replacementAssetId, setReplacementAssetId] = useState("");
  const [selectedUsage, setSelectedUsage] = useState<AssetUsage | null>(null);
  const [redoRosters, setRedoRosters] = useState<Record<string, Array<{ userId: string; displayName: string }>>>({});
  const [redoAllocationIds, setRedoAllocationIds] = useState<string[]>([]);
  const [redoStudents, setRedoStudents] = useState<Record<string, string[]>>({});
  const [redoReason, setRedoReason] = useState("");
  const [createHere, setCreateHere] = useState(false);
  const [newAssetTitle, setNewAssetTitle] = useState("");
  const [newAssetDescription, setNewAssetDescription] = useState("");

  const loadAssets = useCallback(async (targetKind: AssetKind) => {
    setLoading(true);
    setError("");
    try {
      if (targetKind === "QUIZ") {
        const response = await QuizService.getQuizzes({ page: 0, size: 100 });
        setAssets((response.result?.data ?? []).map((item: Quiz) => ({ id: item.id, title: item.title, description: item.description, kind: targetKind })));
      } else if (targetKind === "ASSIGNMENT") {
        const response = await AssignmentService.getTeacherWorkspace({ page: 1, size: 100 });
        setAssets((response.result?.data ?? []).map((item: AssignmentApiItem) => ({ id: item.id, title: item.title, description: item.description, kind: targetKind })));
      } else {
        const response = await FlashcardService.getTeacherSets();
        setAssets((response.result ?? []).map((item: FlashcardSet) => ({ id: item.id, title: item.title, description: item.description, kind: targetKind })));
      }
    } catch {
      setAssets([]);
      setError("Could not load the content library. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void RoadmapService.getMyRoadmap({ page: 1, size: 100 }).then((response) => {
      const items = response.result?.data ?? [];
      setRoadmaps(items);
      if (items[0]) setRoadmapId(items[0].id);
    }).catch(() => setError("Could not load your roadmaps."));
  }, []);

  useEffect(() => { void loadAssets(kind); }, [kind, loadAssets]);

  useEffect(() => {
    setDraft(undefined);
    setNodeId("");
    if (!roadmapId) return;
    void RoadmapService.getRoadmapDraft(roadmapId).then((response) => setDraft(response.result))
      .catch(() => setError("Could not load the selected roadmap Draft."));
  }, [roadmapId]);

  const selectedNodes = useMemo(() => draft?.nodes ?? [], [draft]);

  const attach = async (asset: Asset) => {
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
      setMessage(`Attached “${asset.title}” to the Draft. Publish the roadmap to make it visible to students.`);
    } catch {
      setError(`Could not attach “${asset.title}”. Check asset ownership and the target node.`);
    } finally {
      setBusyId("");
    }
  };

  const createAndAttachHere = async () => {
    if (!roadmapId || !newAssetTitle.trim() || (scope === "NODE" && !nodeId)) return;
    setBusyId("create"); setMessage(""); setError("");
    try {
      const common = { assetType: kind, scope, nodeId: scope === "NODE" ? nodeId : null,
        position: draft?.attachments?.length ?? 0 };
      const request = kind === "QUIZ"
        ? { ...common, quiz: { title: newAssetTitle.trim(), description: newAssetDescription.trim(), durationMinutes: 20, maxAttempts: 1, visible: false } }
        : kind === "ASSIGNMENT"
          ? { ...common, assignment: { title: newAssetTitle.trim(), description: newAssetDescription.trim(), type: "TEXT_SUBMISSION", visible: false } }
          : { ...common, flashcard: { title: newAssetTitle.trim(), description: newAssetDescription.trim(), visible: false } };
      const response = await RoadmapService.createAndAttachDraftActivity(roadmapId, request);
      setMessage(`Created “${response.result?.title ?? newAssetTitle.trim()}” and attached it to the Draft. Students will see it after publishing.`);
      setNewAssetTitle(""); setNewAssetDescription(""); setCreateHere(false);
      await loadAssets(kind);
      const refreshed = await RoadmapService.getRoadmapDraft(roadmapId);
      setDraft(refreshed.result);
    } catch {
      setError("Could not create and attach the content. The asset and attachment are saved together; check the node and your permissions, then try again.");
    } finally { setBusyId(""); }
  };

  const duplicate = async (asset: Asset) => {
    const title = `${asset.title} (copy)`;
    setBusyId(asset.id);
    setMessage("");
    setError("");
    try {
      const response = asset.kind === "QUIZ" ? await QuizService.duplicateQuiz(asset.id, title)
        : asset.kind === "ASSIGNMENT" ? await AssignmentService.duplicateAssignment(asset.id, title)
        : await FlashcardService.duplicateSet(asset.id, title);
      setReplacementAssetId(response.result?.id ?? "");
      setUsageSource(asset);
      setSelectedUsage(null);
      try { setUsages((await RoadmapService.getAssetUsage(asset.kind, asset.id)).result ?? []); }
      catch { setUsages([]); }
      setMessage(`Created an independent copy “${title}” with its own ID.`);
      await loadAssets(asset.kind);
    } catch {
      setError(`Could not duplicate “${asset.title}”.`);
    } finally {
      setBusyId("");
    }
  };

  const applyReplacement = async () => {
    if (!usageSource || !selectedUsage || !replacementAssetId || !selectedUsage.logicalActivityId) return;
    setBusyId(usageSource.id); setError(""); setMessage("");
    try {
      const request = { expectedAssetId: usageSource.id, assetType: usageSource.kind, newAssetId: replacementAssetId };
      let changeEventId = "";
      if (selectedUsage.state === "DRAFT") {
        await RoadmapService.replaceDraftActivity(selectedUsage.roadmapId, selectedUsage.logicalActivityId, request);
      } else if (selectedUsage.state === "PUBLISHED") {
        const current = await RoadmapService.getCurrentPublishedRoadmap(selectedUsage.roadmapId);
        if (!current.result.publishEventId) throw new Error("Published state could not be verified. Reload and try again.");
        const patched = await RoadmapService.replacePublishedActivity(selectedUsage.roadmapId, selectedUsage.logicalActivityId, {
          ...request, requestId: crypto.randomUUID(), expectedPublishEventId: current.result.publishEventId,
        });
        changeEventId = patched.result?.publishEventId ?? "";
      } else if (selectedUsage.state === "CLASS_PLACEMENT" && selectedUsage.allocationId && selectedUsage.classId && selectedUsage.usageId) {
        const patched = await classroomService.replacePlacement(selectedUsage.classId, selectedUsage.allocationId, selectedUsage.usageId, {
          requestId: crypto.randomUUID(), expectedAssetId: usageSource.id, newAssetId: replacementAssetId,
        });
        changeEventId = patched.events?.at(-1)?.requestId ?? "";
      } else if (selectedUsage.state === "ALLOCATION_SHARED" && selectedUsage.allocationId && selectedUsage.classId) {
        const patched = await classroomService.overrideSharedActivity(selectedUsage.classId, selectedUsage.allocationId,
          selectedUsage.logicalActivityId, { requestId: crypto.randomUUID(), expectedAssetId: usageSource.id,
            newAssetId: replacementAssetId, assetType: usageSource.kind });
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
      setMessage(`Replaced “${usageSource.title}” with the copy at the selected location.`);
      if (redoFailures.length) setError(`The asset was replaced, but redo requests failed for ${redoFailures.length} allocations. Open the class page to retry.`);
      setSelectedUsage(null);
      setUsages((current) => current.filter((item) => item !== selectedUsage));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not replace the asset at the selected location."); }
    finally { setBusyId(""); }
  };

  const chooseUsage = async (usage: AssetUsage) => {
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
    if (asset.kind === "QUIZ") navigate(`/quizzes/${asset.id}/questions`);
    else if (asset.kind === "ASSIGNMENT") navigate("/assignments/teacher");
    else navigate(`/flashcards/teacher?setId=${encodeURIComponent(asset.id)}`);
  };

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-8 text-ink-900 sm:px-6 lg:px-8">
      <header className="mb-6">
        <p className="text-sm font-semibold text-primary-700">Reusable content</p>
        <h1 className="mt-1 text-3xl font-bold">Content library</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-ink-600">Manage your quizzes, assignments and flashcards. Attach an asset to a roadmap Draft or duplicate it to edit an independent copy.</p>
      </header>

      <section className="mb-6 rounded-xl border border-ink-200 bg-white p-4 shadow-sm" aria-label="Draft attachment location">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Attach to a roadmap Draft</h2><button type="button" onClick={() => setCreateHere((open) => !open)} disabled={!roadmapId || Boolean(busyId)} className="rounded-lg border border-primary-300 px-3 py-1.5 text-sm font-semibold text-primary-800 disabled:opacity-50">{createHere ? "Close content form" : "Create here"}</button></div>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="text-sm font-medium">Roadmap
            <select value={roadmapId} onChange={(event) => setRoadmapId(event.target.value)} className="mt-1 w-full rounded-lg border border-ink-300 bg-white px-3 py-2">
              <option value="">Select a roadmap</option>
              {roadmaps.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium">Location
            <select value={scope} onChange={(event) => setScope(event.target.value as "ROADMAP" | "NODE")} className="mt-1 w-full rounded-lg border border-ink-300 bg-white px-3 py-2">
              <option value="ROADMAP">Roadmap level</option><option value="NODE">Within a node</option>
            </select>
          </label>
          {scope === "NODE" && <label className="text-sm font-medium">Node
            <select value={nodeId} onChange={(event) => setNodeId(event.target.value)} className="mt-1 w-full rounded-lg border border-ink-300 bg-white px-3 py-2">
              <option value="">Select a node</option>{selectedNodes.map((node) => <option key={node.nodeId} value={node.nodeId}>{node.label || node.nodeId}</option>)}
            </select>
          </label>}
        </div>
        {draft && <p className="mt-2 text-xs text-ink-600">Attaching to Draft “{draft.name}”. Students will see the content after publishing.</p>}
        {createHere && <div className="mt-4 grid gap-3 rounded-lg border border-primary-200 bg-primary-50/40 p-3 sm:grid-cols-2" aria-label="Create and attach an asset to the Draft">
          <label className="text-sm font-medium">Content title<input value={newAssetTitle} onChange={(event) => setNewAssetTitle(event.target.value)} maxLength={255} className="mt-1 w-full rounded-lg border border-ink-300 bg-white px-3 py-2" /></label>
          <label className="text-sm font-medium">Description<textarea value={newAssetDescription} onChange={(event) => setNewAssetDescription(event.target.value)} maxLength={2000} rows={2} className="mt-1 w-full rounded-lg border border-ink-300 bg-white px-3 py-2" /></label>
          <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-ink-600">Create a new {kind === "QUIZ" ? "Quiz" : kind === "ASSIGNMENT" ? "Assignment" : "Flashcard set"} and attach it to the selected location in one action.</p><button type="button" onClick={() => void createAndAttachHere()} disabled={!newAssetTitle.trim() || !roadmapId || (scope === "NODE" && !nodeId) || Boolean(busyId)} className="rounded-lg bg-primary-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">{busyId === "create" ? "Creating…" : "Create and attach to Draft"}</button></div>
        </div>}
      </section>

      <nav className="mb-4 flex flex-wrap gap-2" aria-label="Asset type">
        {(["QUIZ", "ASSIGNMENT", "FLASHCARD"] as const).map((item) => <button key={item} type="button" onClick={() => { setKind(item); setMessage(""); setError(""); }} aria-pressed={kind === item} className={`rounded-full px-4 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 ${kind === item ? "bg-primary-700 text-white" : "border border-ink-300 bg-white text-ink-700"}`}>{item === "QUIZ" ? "Quiz" : item === "ASSIGNMENT" ? "Assignment" : "Flashcard"}</button>)}
      </nav>

      {message && <p role="status" className="mb-3 rounded-lg bg-green-50 p-3 text-sm text-green-800">{message}</p>}
      {error && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <section className="overflow-hidden rounded-xl border border-ink-200 bg-white shadow-sm" aria-label="Teacher assets">
        {loading ? <p className="p-6 text-sm text-ink-600">Loading content library…</p> : assets.length === 0 ? <p className="p-6 text-sm text-ink-600">No assets in this category yet.</p> : <ul className="divide-y divide-ink-100">
          {assets.map((asset) => <li key={asset.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0"><h3 className="font-semibold">{asset.title}</h3><p className="mt-1 line-clamp-2 text-sm text-ink-600">{asset.description || "No description"}</p></div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <button type="button" onClick={() => void duplicate(asset)} disabled={Boolean(busyId)} className="rounded-lg border border-ink-300 px-3 py-2 text-sm font-semibold text-ink-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600 disabled:opacity-50">{busyId === asset.id ? "Processing…" : "Duplicate to edit"}</button>
              <button type="button" onClick={() => openAsset(asset)} className="rounded-lg border border-primary-300 px-3 py-2 text-sm font-semibold text-primary-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600">Open</button>
              <button type="button" onClick={() => void attach(asset)} disabled={!roadmapId || (scope === "NODE" && !nodeId) || Boolean(busyId)} className="rounded-lg bg-primary-700 px-3 py-2 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:opacity-50">Attach to Draft</button>
            </div>
          </li>)}
        </ul>}
      </section>
      {usageSource && <section aria-label="Asset usage" className="mt-5 space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
        <div><h2 className="font-semibold">Where “{usageSource.title}” is used</h2><p className="text-sm text-ink-600">Copy ID: {replacementAssetId || "awaiting response"}. Select a location and confirm to replace the asset only there.</p></div>
        {!usages.length ? <p className="text-sm">No usage locations were found for this asset.</p> : <ul className="space-y-2">{usages.map((usage, index) => <li key={`${usage.state}-${usage.usageId}-${usage.allocationId}-${index}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-white p-3 text-sm">
          <span>{usage.state.replaceAll("_", " ")} · {usage.roadmapName ?? usage.roadmapId}{usage.scope === "NODE" ? ` · node ${usage.nodeId}` : " · roadmap"}{usage.allocationId ? ` · allocation ${usage.allocationId}` : ""}</span>
          {usage.state === "ALLOCATION_OVERRIDDEN" ? <span className="text-xs text-ink-600">This class uses its own override.</span>
            : usage.state === "ALLOCATION_SHARED" && usageSource.kind === "FLASHCARD" ? <span className="text-xs text-ink-600">These flashcards are shared. Replacing them in Published updates every class still using this asset.</span>
              : <button type="button" onClick={() => void chooseUsage(usage)} className="rounded-lg border px-3 py-1.5 font-semibold" aria-pressed={selectedUsage === usage}>{usage.state === "ALLOCATION_SHARED" ? "Replace for this class only" : "Select location"}</button>}
        </li>)}</ul>}
        {selectedUsage && <div role="group" aria-label="Confirm content replacement" className="space-y-3 rounded-lg border border-amber-300 bg-white p-3">
          <p className="text-sm">Confirm replacement at {selectedUsage.state.replaceAll("_", " ")} · {selectedUsage.roadmapName ?? selectedUsage.roadmapId}?</p>
          {usageSource.kind !== "FLASHCARD" && selectedUsage.state !== "DRAFT" && <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">Request a redo (unchecked by default)</legend>
            {(selectedUsage.state === "PUBLISHED" ? usages.filter((item) => item.state === "ALLOCATION_SHARED" && item.allocationId && item.classId) : [selectedUsage]).filter((item) => item.allocationId).map((item) => {
              const allocationId = item.allocationId!; const enabled = redoAllocationIds.includes(allocationId);
              return <div key={allocationId} className="rounded border border-ink-200 p-2">
                <label className="flex gap-2 text-sm"><input type="checkbox" checked={enabled} onChange={(event) => setRedoAllocationIds((current) => event.target.checked ? [...current, allocationId] : current.filter((id) => id !== allocationId))} />Class {item.classId} · allocation {allocationId}</label>
                {enabled && (redoRosters[allocationId] ?? []).map((student) => <label key={student.userId} className="ml-5 mt-1 flex gap-2 text-xs"><input type="checkbox" checked={(redoStudents[allocationId] ?? []).includes(student.userId)} onChange={(event) => setRedoStudents((current) => ({ ...current, [allocationId]: event.target.checked ? [...(current[allocationId] ?? []), student.userId] : (current[allocationId] ?? []).filter((id) => id !== student.userId) }))} />{student.displayName || student.userId}</label>)}
              </div>;
            })}
            {redoAllocationIds.some((id) => (redoStudents[id] ?? []).length > 0) && <label className="block text-sm font-medium">Reason
              <input className="mt-1 w-full rounded-lg border border-ink-300 px-3 py-2" maxLength={500} value={redoReason} onChange={(event) => setRedoReason(event.target.value)} />
            </label>}
          </fieldset>}
          <div className="flex flex-wrap gap-2"><button type="button" onClick={() => void applyReplacement()} disabled={Boolean(busyId) || !replacementAssetId || (redoAllocationIds.some((id) => (redoStudents[id] ?? []).length > 0) && !redoReason.trim())} className="rounded-lg bg-primary-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Confirm replacement</button><button type="button" onClick={() => setSelectedUsage(null)} className="rounded-lg border px-3 py-2 text-sm">Cancel</button></div>
        </div>}
      </section>}
    </main>
  );
}
