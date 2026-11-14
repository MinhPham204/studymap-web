import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { FaRegEdit } from "react-icons/fa";
import { FiDownload, FiUpload } from "react-icons/fi";
import { IoEyeOutline } from "react-icons/io5";
import { PiDotsThreeBold } from "react-icons/pi";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import Access from "../../features/roadmap/components/access/Access";
import EditRoadmapInfoModal from "../../features/roadmap/components/form/EditRoadmapInfoModal";
import type { RoadmapInfo, RoadmapResponse } from "../../types/dto/roadmap.dto";
import { useHocuspocusContext } from "../../features/roadmap/context/HocuspocusContext";
import { RoadmapService } from "../../service/roadmap.service";
import { classroomService } from "../../features/classes/class.service";
import {
  buildRoadmapExportFile,
  buildRoadmapFromImport,
  downloadRoadmapJsonFile,
  parseRoadmapImportText,
} from "../../features/roadmap/utils/roadmap-import";

interface EditorHeaderProps {
  roadmap: RoadmapResponse;
  setRoadmap: (roadmap: RoadmapResponse) => void;
}

type RedoCandidate = { key: string; logicalActivityId: string; assetType: "QUIZ" | "ASSIGNMENT"; assetId: string; location: string; classId: string; allocationId: string; className: string; students: Array<{ userId: string; displayName: string }> };
type PendingPublish = { resolutions: Record<string, "KEEP_PUBLISHED" | "USE_DRAFT">; placementResolutions: Record<string, import("../../types/dto/roadmap.dto").PlacementResolution>; candidates: RedoCandidate[] };

function EditorHeader({ roadmap, setRoadmap }: EditorHeaderProps) {
  const navigate = useNavigate();
  const [openAcess, setOpenAcess] = useState(false);
  const [openEditorInfor, setOpenEditorInfor] = useState(false);
  const [openLiveViewModal, setOpenLiveViewModal] = useState(false);
  const [isLiveViewReady, setIsLiveViewReady] = useState(false);
  const [roadmapInfo, setRoadmapInfo] = useState<RoadmapInfo | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [pendingPublish, setPendingPublish] = useState<PendingPublish | null>(null);
  const [redoStudents, setRedoStudents] = useState<Record<string, string[]>>({});
  const [redoReason, setRedoReason] = useState("");
  const importInputRef = useRef<HTMLInputElement>(null);

  const { provider, nodesMap, edgesMap, roadmapInfoMap, persistenceStatus, savedCheckpoint } =
    useHocuspocusContext();

  const handlePublish = useCallback(async () => {
    if (!window.confirm("Replace the current Published roadmap with the saved Draft? Students will see the update after it is published.")) return;
    setIsPublishing(true);
    try {
      const conflicts = (await RoadmapService.getPublishConflicts(roadmap.id)).result ?? [];
      const resolutions: Record<string, "KEEP_PUBLISHED" | "USE_DRAFT"> = {};
      for (const conflict of conflicts) {
        const target = conflict.scope === "NODE" ? `node ${conflict.nodeId}` : "roadmap level";
        const keepPublished = window.confirm(`This Draft and current Published use different ${conflict.assetType} assets at ${target}. Choose OK to keep the current Published asset. Choose Cancel to review the Draft option.`);
        if (keepPublished) {
          resolutions[conflict.logicalActivityId] = "KEEP_PUBLISHED";
          continue;
        }
        const useDraft = window.confirm(`Use the Draft ${conflict.assetType} asset instead and replace the newer Published asset at ${target}? This choice will apply when Publish succeeds.`);
        if (!useDraft) return;
        resolutions[conflict.logicalActivityId] = "USE_DRAFT";
      }
      const placementImpacts = (await RoadmapService.getPublishPlacementImpacts(roadmap.id)).result ?? [];
      const placementResolutions: Record<string, import("../../types/dto/roadmap.dto").PlacementResolution> = {};
      for (const impact of placementImpacts) {
        const choice = window.prompt(
          `Class ${impact.classId ?? "unknown"}, allocation ${impact.allocationId} has a ${impact.assetType} on removed node ${impact.removedNodeId}. Enter HIDE, ROADMAP, or a target node ID: ${impact.availableNodes.map((node) => `${node.nodeId} (${node.label})`).join(", ")}`,
        );
        if (choice === null) return;
        const normalized = choice.trim();
        if (/^hide$/i.test(normalized)) placementResolutions[impact.placementId] = { allocationId: impact.allocationId, action: "HIDE" };
        else if (/^(roadmap|move_to_roadmap)$/i.test(normalized)) placementResolutions[impact.placementId] = { allocationId: impact.allocationId, action: "MOVE_TO_ROADMAP" };
        else if (impact.availableNodes.some((node) => node.nodeId === normalized)) placementResolutions[impact.placementId] = { allocationId: impact.allocationId, action: "MOVE_TO_NODE", targetNodeId: normalized };
        else { toast.error("Choose HIDE, ROADMAP, or one of the listed node IDs."); return; }
      }
      const [draftResponse, publishedResponse] = await Promise.all([
        RoadmapService.getRoadmapDraft(roadmap.id), RoadmapService.getCurrentPublishedRoadmap(roadmap.id).catch((error: unknown) => {
          const response = (error as { response?: { status?: number; data?: { code?: number } } })?.response;
          if (response?.status === 404 && response.data?.code === 1039) return { result: undefined };
          throw error;
        }),
      ]);
      const oldById = new Map((publishedResponse.result?.attachments ?? []).map((item) => [item.logicalActivityId, item]));
      const changed = (draftResponse.result?.attachments ?? []).filter((item) => {
        const old = oldById.get(item.logicalActivityId);
        return old && old.assetId !== item.assetId && item.assetType !== "FLASHCARD"
          && (item.assetType === "QUIZ" || item.assetType === "ASSIGNMENT");
      });
      const usageLists = await Promise.all(changed.map(async (item) => {
        const old = oldById.get(item.logicalActivityId)!;
        try { return [item, (await RoadmapService.getAssetUsage(item.assetType, old.assetId)).result ?? []] as const; }
        catch { return [item, []] as const; }
      }));
      const candidateRows: RedoCandidate[] = [];
      for (const [item, usages] of usageLists) {
        const allocations = usages.filter((usage) => usage.state === "ALLOCATION_SHARED" && usage.classId && usage.allocationId);
        const rosters = await Promise.all(allocations.map(async (usage) => {
          try { return [usage, await classroomService.get(usage.classId!)] as const; }
          catch { return [usage, null] as const; }
        }));
        for (const [usage, classroom] of rosters) if (classroom) candidateRows.push({
          key: `${item.logicalActivityId}:${usage.allocationId}`, logicalActivityId: item.logicalActivityId,
          assetType: item.assetType as "QUIZ" | "ASSIGNMENT", assetId: item.assetId,
          location: item.scope === "NODE" ? `node ${item.nodeId ?? "unknown"}` : "roadmap level",
          classId: usage.classId!, allocationId: usage.allocationId!, className: classroom.name,
          students: classroom.students ?? [],
        });
      }
      setPendingPublish({ resolutions, placementResolutions, candidates: candidateRows });
      setRedoStudents({}); setRedoReason("");
    } catch (error) {
      console.error("Failed to publish roadmap:", error);
      const responseCode = (error as { response?: { data?: { code?: number } } })?.response?.data?.code;
      toast.error(responseCode === 1038
        ? "Publish failed because the latest Draft checkpoint was not confirmed. Retry when the connection is stable."
        : responseCode === 1040
          ? "Published changed while this Draft was open. Reload it and review the attachment conflicts before trying again."
          : "Publish failed. Check your connection and review the Draft before trying again.");
    } finally {
      setIsPublishing(false);
    }
  }, [roadmap.id]);

  const confirmPublish = useCallback(async () => {
    if (!pendingPublish) return;
    setIsPublishing(true);
    try {
      const published = await RoadmapService.publishRoadmap(roadmap.id, crypto.randomUUID(),
        pendingPublish.resolutions, pendingPublish.placementResolutions);
      const eventId = published.result?.publishEventId;
      const failures: string[] = [];
      if (eventId) for (const candidate of pendingPublish.candidates) {
        const studentIds = redoStudents[candidate.key] ?? [];
        if (!studentIds.length) continue;
        try { await classroomService.requestRedo(candidate.classId, candidate.allocationId, {
          logicalActivityId: candidate.logicalActivityId, changeEventId: eventId, assetType: candidate.assetType,
          assetId: candidate.assetId, studentIds, reason: redoReason.trim(),
        }); } catch { failures.push(candidate.className); }
      }
      setPendingPublish(null);
      toast.success("The current Published roadmap has been updated.");
      if (failures.length) toast.error(`Some redo requests could not be saved for ${failures.join(", ")}. Use the class redo panel to retry.`);
    } catch (error) {
      console.error("Failed to publish roadmap:", error);
      const responseCode = (error as { response?: { data?: { code?: number } } })?.response?.data?.code;
      toast.error(responseCode === 1038
        ? "Publish failed because the latest Draft checkpoint was not confirmed. Retry when the connection is stable."
        : responseCode === 1040
          ? "Published changed while this Draft was open. Reload it and review the attachment conflicts before trying again."
          : "Publish failed. Check your connection and review the Draft before trying again.");
    } finally { setIsPublishing(false); }
  }, [pendingPublish, redoReason, redoStudents, roadmap.id]);


  const handleExportRoadmap = useCallback(() => {
    if (!nodesMap || !edgesMap) {
      toast.error("The roadmap editor is still loading. Please try again in a moment.");
      return;
    }

    const currentRoadmapInfo = {
      name: roadmapInfo?.name ?? roadmap.name,
      description: roadmapInfo?.description ?? roadmap.description ?? "",
    };

    const exportFile = buildRoadmapExportFile({
      roadmapInfo: currentRoadmapInfo,
      nodes: Array.from(nodesMap.values()),
      edges: Array.from(edgesMap.values()),
    });

    downloadRoadmapJsonFile(exportFile, currentRoadmapInfo.name);
    toast.success("Roadmap exported to JSON successfully.");
  }, [edgesMap, nodesMap, roadmap.description, roadmap.name, roadmapInfo]);

  const handleOpenLiveView = useCallback(() => {
    setIsLiveViewReady(false);
    setOpenLiveViewModal(true);
  }, []);

  const handleConfirmLiveView = useCallback(() => {
    setOpenLiveViewModal(false);
    navigate(`/roadmap/${roadmap.id}`);
  }, [navigate, roadmap.id]);

  const handleImportRoadmap = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];

      if (!file) {
        return;
      }

      try {
        if (!provider || !nodesMap || !edgesMap || !roadmapInfoMap) {
          throw new Error(
            "The roadmap editor is still loading. Please try again in a moment.",
          );
        }

        if (
          (nodesMap.size > 0 || edgesMap.size > 0) &&
          !window.confirm(
            "Importing a file will replace the current roadmap canvas. Continue?",
          )
        ) {
          return;
        }

        const importedFile = parseRoadmapImportText(await file.text());
        const importedRoadmap = buildRoadmapFromImport(importedFile, {
          category: roadmapInfo?.category ?? roadmap.category,
        });

        provider.document.transact(() => {
          nodesMap.clear();
          edgesMap.clear();

          importedRoadmap.nodes.forEach((node) => {
            nodesMap.set(node.nodeId, node);
          });
          importedRoadmap.edges.forEach((edge) => {
            edgesMap.set(edge.edgeId, edge);
          });
          roadmapInfoMap.set("roadmapInfo", importedRoadmap.roadmapInfo);
        });

        setRoadmap({
          ...roadmap,
          name: importedRoadmap.roadmapInfo.name,
          description: importedRoadmap.roadmapInfo.description,
          nodes: importedRoadmap.nodes,
          edges: importedRoadmap.edges,
        });

        toast.success(
          `Imported ${importedRoadmap.nodes.length} nodes and ${importedRoadmap.edges.length} edges from ${file.name}.`,
        );
      } catch (error) {
        console.error("Failed to import roadmap file:", error);
        toast.error(
          error instanceof Error
            ? error.message
            : "Failed to import the roadmap file.",
        );
      } finally {
        event.target.value = "";
      }
    },
    [
      provider,
      nodesMap,
      edgesMap,
      roadmapInfoMap,
      roadmapInfo?.category,
      roadmap,
      setRoadmap,
    ],
  );

  useEffect(() => {
    if (!openLiveViewModal) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setIsLiveViewReady(true);
    }, 3000);

    return () => {
      window.clearTimeout(timer);
    };
  }, [openLiveViewModal]);

  useEffect(() => {
    if (!roadmapInfoMap) return;

    const roadmapInfoObserver = () => {
      setRoadmapInfo(roadmapInfoMap.get("roadmapInfo") ?? null);
    };

    roadmapInfoObserver();

    roadmapInfoMap.observe(roadmapInfoObserver);

    return () => {
      roadmapInfoMap.unobserve(roadmapInfoObserver);
    };
  }, [roadmapInfoMap]);

  return (
    <div className="py-3 px-4 bg-white border-b border-ink-200 flex flex-row justify-between items-center flex-wrap shadow-sm">
      {openAcess && (
        <div
          className="fixed inset-0 bg-black/50 z-[199]"
          onClick={() => setOpenAcess(false)}
        ></div>
      )}
      {openAcess && (
        <div className="fixed z-[200] inset-0 flex items-center justify-center">
          <Access
            roadmapId={roadmap.id}
            setOpen={setOpenAcess}
          />
        </div>
      )}
      <div className="flex flex-col gap-0.5">
        <div className="flex flex-row gap-2 items-center">
          <h1 className="font-bold text-lg text-ink-800">
            {roadmapInfo?.name || "Untitled Roadmap"}
          </h1>
          <button
            className="p-1.5 rounded-lg hover:bg-ink-100 transition-colors"
            onClick={() => setOpenEditorInfor(!openEditorInfor)}
          >
            <FaRegEdit className="w-4 h-4 text-ink-500" />
          </button>
          <button className="p-1.5 rounded-lg hover:bg-ink-100 transition-colors">
            <PiDotsThreeBold className="w-4 h-4 text-ink-500" />
          </button>
        </div>
        <p className="text-sm text-ink-500 line-clamp-1 max-w-md">
          {roadmapInfo?.description && roadmapInfo.description.length > 80
            ? roadmapInfo?.description.slice(0, 80) + "..."
            : roadmapInfo?.description || "No description"}
        </p>
      </div>
      <div className="flex flex-row gap-3 items-center">
        <input
          ref={importInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={handleImportRoadmap}
        />
        <button
          onClick={handleExportRoadmap}
          className="flex items-center gap-2 px-4 py-2 border border-emerald-200 text-emerald-700 text-sm font-medium rounded-lg hover:bg-emerald-50 transition-colors shadow-sm"
        >
          <FiDownload className="w-4 h-4" />
          Export JSON
        </button>
        <button
          onClick={() => importInputRef.current?.click()}
          className="flex items-center gap-2 px-4 py-2 border border-primary-200 text-primary-700 text-sm font-medium rounded-lg hover:bg-primary-50 transition-colors shadow-sm"
        >
          <FiUpload className="w-4 h-4" />
          Import JSON
        </button>
        <button
          onClick={handleOpenLiveView}
          className="flex items-center gap-2 px-4 py-2 border border-ink-900 text-ink-900 text-sm font-medium rounded-lg hover:bg-ink-900 hover:text-white transition-colors shadow-sm"
        >
          <IoEyeOutline className="w-4 h-4" />
          Live View
        </button>
        <button
          type="button"
          onClick={() => navigate(`/roadmap/${encodeURIComponent(roadmap.id)}/published-preview`)}
          className="flex items-center gap-2 rounded-lg border border-primary-200 px-4 py-2 text-sm font-medium text-primary-700 shadow-sm transition-colors hover:bg-primary-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
        >
          <IoEyeOutline className="h-4 w-4" />
          Preview Published
        </button>
        <div className="text-xs text-ink-500 min-w-24" role="status" aria-live="polite">
          {persistenceStatus === "saving" && "Saving Draft…"}
          {persistenceStatus === "error" && "Draft save failed"}
          {persistenceStatus === "saved" && `Saved${savedCheckpoint ? ` · ${savedCheckpoint.checkpointSequence}` : ""}`}
        </div>
        <button
          onClick={handlePublish}
          disabled={isPublishing}
          className="px-4 py-2 rounded-lg bg-primary-700 text-white text-sm font-medium hover:bg-primary-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPublishing ? "Publishing…" : "Publish"}
        </button>
      </div>
      {openLiveViewModal && (
        <>
          <div
            className="fixed inset-0 bg-black/50 z-[209]"
            onClick={() => setOpenLiveViewModal(false)}
          ></div>
          <div className="fixed inset-0 z-[210] flex items-center justify-center px-4">
            <div className="w-full max-w-md rounded-2xl border border-ink-200 bg-white p-6 shadow-xl">
              <div className="flex items-start gap-3">
                <div className="rounded-full bg-amber-50 p-2 text-amber-700">
                  <IoEyeOutline className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-ink-900">Preparing Live View</h2>
                  <p className="mt-2 text-sm leading-relaxed text-ink-600">
                    Recent edits are syncing to the server. Please wait 3 seconds,
                    then click the button to open the roadmap view.
                  </p>
                </div>
              </div>
              {/* Progress bar */}
              <div className="mt-5">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink-100">
                  {!isLiveViewReady && (
                    <div
                      className="h-full rounded-full bg-amber-400"
                      style={{
                        animation: "liveview-progress 3s linear forwards",
                      }}
                    />
                  )}
                  {isLiveViewReady && (
                    <div className="h-full w-full rounded-full bg-emerald-400" />
                  )}
                </div>
                <p className="mt-1.5 text-right text-xs text-ink-400">
                  {isLiveViewReady ? "Ready!" : "Syncing…"}
                </p>
              </div>

              <div className="mt-4 flex justify-end gap-3">
                <button
                  onClick={() => setOpenLiveViewModal(false)}
                  className="rounded-lg border border-ink-200 px-4 py-2 text-sm font-medium text-ink-700 transition-colors hover:bg-ink-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmLiveView}
                  disabled={!isLiveViewReady}
                  className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors ${
                    isLiveViewReady
                      ? "bg-ink-900 hover:bg-ink-800"
                      : "cursor-not-allowed bg-ink-300"
                  }`}
                >
                  {!isLiveViewReady && (
                    <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  )}
                  {isLiveViewReady ? "Open Live View" : "Please wait…"}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
      {pendingPublish && <div className="fixed inset-0 z-[250] flex items-center justify-center bg-black/50 px-4" role="presentation">
        <section role="dialog" aria-modal="true" aria-labelledby="publish-redo-title" className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-ink-200 bg-white p-5 shadow-xl">
          <h2 id="publish-redo-title" className="text-lg font-semibold text-ink-900">Review redo requests before Publish</h2>
          <p className="mt-2 text-sm text-ink-600">Students keep their old results. Choose specific students who should redo changed Quizzes or Assignments. Nothing is selected by default.</p>
          {!pendingPublish.candidates.length ? <p className="mt-4 rounded-lg bg-ink-50 p-3 text-sm text-ink-600">No changed Quiz/Assignment currently used by a class was found.</p>
            : <ul className="mt-4 space-y-3">{pendingPublish.candidates.map((candidate) => <li key={candidate.key} className="rounded-lg border border-ink-200 p-3">
              <p className="font-medium">{candidate.assetType} · {candidate.className}</p>
              <p className="text-xs text-ink-600">{candidate.assetType} was replaced at {candidate.location}. Allocation {candidate.allocationId}; previous results stay in history.</p>
              {candidate.students.length ? candidate.students.map((student) => <label key={student.userId} className="mt-2 flex items-center gap-2 text-sm">
                <input type="checkbox" checked={(redoStudents[candidate.key] ?? []).includes(student.userId)} onChange={(event) => setRedoStudents((current) => ({
                  ...current, [candidate.key]: event.target.checked ? [...(current[candidate.key] ?? []), student.userId]
                    : (current[candidate.key] ?? []).filter((value) => value !== student.userId),
                }))} />{student.displayName || student.userId}
              </label>) : <p className="mt-2 text-xs text-ink-600">No student roster could be loaded; this allocation will not receive a redo request.</p>}
            </li>)}</ul>}
          {Object.values(redoStudents).some((ids) => ids.length > 0) && <label className="mt-4 block text-sm font-medium">Reason for redo
            <input value={redoReason} onChange={(event) => setRedoReason(event.target.value)} maxLength={500} className="mt-1 w-full rounded-lg border border-ink-300 px-3 py-2" placeholder="For example, the answer key changed" />
          </label>}
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" disabled={isPublishing} onClick={() => setPendingPublish(null)} className="rounded-lg border border-ink-300 px-4 py-2 text-sm font-medium">Cancel</button>
            <button type="button" disabled={isPublishing || (Object.values(redoStudents).some((ids) => ids.length > 0) && !redoReason.trim())} onClick={() => void confirmPublish()} className="rounded-lg bg-primary-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{isPublishing ? "Publishing…" : "Confirm Publish"}</button>
          </div>
        </section>
      </div>}
      {openEditorInfor && (
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[120]">
          <EditRoadmapInfoModal
            roadmapInfo={roadmapInfo}
            roadmapInfoMap={roadmapInfoMap}
            setOpen={setOpenEditorInfor}
          />
        </div>
      )}
      {openEditorInfor && (
        <div
          className="fixed inset-0 bg-black/50 z-[119]"
          onClick={() => setOpenEditorInfor(false)}
        ></div>
      )}
    </div>
  );
}

export default EditorHeader;
