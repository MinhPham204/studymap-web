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
import type { PlacementImpact, PlacementResolution, RoadmapAttachmentConflict, RoadmapInfo, RoadmapResponse } from "../../types/dto/roadmap.dto";
import { useHocuspocusContext } from "../../features/roadmap/context/HocuspocusContext";
import { useIsRoadmapOwner } from "../../features/roadmap/hooks/useIsRoadmapOwner";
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
  onOpenRoadmapKit?: () => void;
}

type RedoCandidate = { key: string; logicalActivityId: string; assetType: "QUIZ" | "ASSIGNMENT"; assetId: string; location: string; classId: string; allocationId: string; className: string; students: Array<{ userId: string; displayName: string }> };
type PendingPublish = { resolutions: Record<string, "KEEP_PUBLISHED" | "USE_DRAFT">; conflicts: RoadmapAttachmentConflict[]; placementResolutions: Record<string, PlacementResolution>; impacts: PlacementImpact[]; candidates: RedoCandidate[]; graphSummary: { addedNodes: number; removedNodes: number; changedNodes: number; addedEdges: number; removedEdges: number } };

function EditorHeader({ roadmap, setRoadmap, onOpenRoadmapKit }: EditorHeaderProps) {
  const navigate = useNavigate();
  const [openAcess, setOpenAcess] = useState(false);
  const [openEditorInfor, setOpenEditorInfor] = useState(false);
  const [roadmapInfo, setRoadmapInfo] = useState<RoadmapInfo | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [pendingPublish, setPendingPublish] = useState<PendingPublish | null>(null);
  const [redoStudents, setRedoStudents] = useState<Record<string, string[]>>({});
  const [redoReason, setRedoReason] = useState("");
  const [placementChoices, setPlacementChoices] = useState<Record<string, { action: "MOVE_TO_NODE" | "HIDE"; targetNodeId?: string }>>({});
  const [attachmentChoices, setAttachmentChoices] = useState<Record<string, "KEEP_PUBLISHED" | "USE_DRAFT">>({});
  const publishRequestId = useRef("");
  const importInputRef = useRef<HTMLInputElement>(null);
  const isOwner = useIsRoadmapOwner(roadmap.ownerId);

  const { provider, nodesMap, edgesMap, roadmapInfoMap, persistenceStatus, connectionStatus } =
    useHocuspocusContext();

  const publishWithRedoRequests = useCallback(async (
    publishRequest: PendingPublish,
    selectedStudents: Record<string, string[]>,
    reason: string,
  ) => {
    setIsPublishing(true);
    try {
      if (!publishRequestId.current) publishRequestId.current = crypto.randomUUID();
      const published = await RoadmapService.publishRoadmap(roadmap.id, publishRequestId.current,
        publishRequest.resolutions, publishRequest.placementResolutions);
      const eventId = published.result?.publishEventId;
      const failures: string[] = [];
      if (eventId) for (const candidate of publishRequest.candidates) {
        const studentIds = selectedStudents[candidate.key] ?? [];
        if (!studentIds.length) continue;
        try { await classroomService.requestRedo(candidate.classId, candidate.allocationId, {
          logicalActivityId: candidate.logicalActivityId, changeEventId: eventId, assetType: candidate.assetType,
          assetId: candidate.assetId, studentIds, reason: reason.trim(),
        }); } catch { failures.push(candidate.className); }
      }
      setPendingPublish(null);
      publishRequestId.current = "";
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
  }, [roadmap.id]);

  const handlePublish = useCallback(async () => {
    setIsPublishing(true);
    try {
      const conflicts = (await RoadmapService.getPublishConflicts(roadmap.id)).result ?? [];
      const resolutions: Record<string, "KEEP_PUBLISHED" | "USE_DRAFT"> = {};
      const placementImpacts = (await RoadmapService.getPublishPlacementImpacts(roadmap.id)).result ?? [];
      const [draftResponse, publishedResponse] = await Promise.all([
        RoadmapService.getRoadmapDraft(roadmap.id), RoadmapService.getCurrentPublishedRoadmap(roadmap.id).catch((error: unknown) => {
          const response = (error as { response?: { status?: number; data?: { code?: number } } })?.response;
          if (response?.status === 404 && response.data?.code === 1039) return { result: undefined };
          throw error;
        }),
      ]);
      const draftNodes = draftResponse.result?.nodes ?? [];
      const publishedNodes = publishedResponse.result?.nodes ?? [];
      const draftNodeMap = new Map(draftNodes.map((node) => [node.nodeId, node]));
      const publishedNodeMap = new Map(publishedNodes.map((node) => [node.nodeId, node]));
      const changedNodes = draftNodes.filter((node) => {
        const old = publishedNodeMap.get(node.nodeId);
        return old && JSON.stringify([old.label, old.content, old.nodeType, old.resources])
          !== JSON.stringify([node.label, node.content, node.nodeType, node.resources]);
      }).length;
      const draftEdgeIds = new Set((draftResponse.result?.edges ?? []).map((edge) => edge.edgeId));
      const publishedEdgeIds = new Set((publishedResponse.result?.edges ?? []).map((edge) => edge.edgeId));
      const graphSummary = {
        addedNodes: draftNodes.filter((node) => !publishedNodeMap.has(node.nodeId)).length,
        removedNodes: publishedNodes.filter((node) => !draftNodeMap.has(node.nodeId)).length,
        changedNodes,
        addedEdges: [...draftEdgeIds].filter((edgeId) => !publishedEdgeIds.has(edgeId)).length,
        removedEdges: [...publishedEdgeIds].filter((edgeId) => !draftEdgeIds.has(edgeId)).length,
      };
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
      setPendingPublish({ resolutions, conflicts, placementResolutions: {}, impacts: placementImpacts, candidates: candidateRows, graphSummary });
      setPlacementChoices({});
      setAttachmentChoices({});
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
    if (pendingPublish.conflicts.some((conflict) => !attachmentChoices[conflict.logicalActivityId])) {
      toast.error("Choose which version of each changed learning activity to keep.");
      return;
    }
    if (pendingPublish.impacts.some((impact) => !placementChoices[impact.placementId])) {
      toast.error("Resolve each class placement before publishing.");
      return;
    }
    const placementResolutions = Object.fromEntries(pendingPublish.impacts.map((impact) => {
      const choice = placementChoices[impact.placementId]!;
      return [impact.placementId, { allocationId: impact.allocationId, action: choice.action, targetNodeId: choice.targetNodeId ?? null }];
    }));
    const resolutions = Object.fromEntries(pendingPublish.conflicts.map((conflict) =>
      [conflict.logicalActivityId, attachmentChoices[conflict.logicalActivityId]!],
    ));
    await publishWithRedoRequests({ ...pendingPublish, resolutions, placementResolutions }, redoStudents, redoReason);
  }, [attachmentChoices, pendingPublish, placementChoices, publishWithRedoRequests, redoReason, redoStudents]);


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
          <span className="inline-flex items-center rounded-full bg-blue-100 px-2.5 py-1 text-[11px] font-bold tracking-wide text-blue-800">
            DRAFT
          </span>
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
      <div className="flex flex-row flex-wrap justify-end gap-2 sm:gap-3 items-center">
        <input
          ref={importInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={handleImportRoadmap}
        />
        <button type="button" data-roadmap-kit-trigger onClick={onOpenRoadmapKit}
          className="inline-flex items-center gap-2 rounded-lg border border-primary-200 bg-primary-50 px-3 py-2 text-sm font-bold text-primary-800 transition hover:-translate-y-0.5 hover:border-primary-300 hover:bg-primary-100 hover:shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600">
          Roadmap Kit
        </button>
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
          type="button"
          onClick={() => navigate(`/roadmap/${encodeURIComponent(roadmap.id)}/published-preview`)}
          className="flex items-center gap-2 rounded-lg border border-primary-200 px-4 py-2 text-sm font-medium text-primary-700 shadow-sm transition-colors hover:bg-primary-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
        >
          <IoEyeOutline className="h-4 w-4" />
          Preview Published Roadmap
        </button>
        <div className={`inline-flex min-w-28 items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold ${persistenceStatus === "error" || connectionStatus === "disconnected" ? "bg-red-50 text-red-700" : persistenceStatus === "saved" && connectionStatus === "connected" ? "bg-emerald-50 text-emerald-700" : persistenceStatus === "unconfirmed" ? "bg-ink-100 text-ink-600" : "bg-amber-50 text-amber-800"}`} role="status" aria-live="polite">
          <span aria-hidden="true" className={`h-2 w-2 rounded-full ${persistenceStatus === "error" || connectionStatus === "disconnected" ? "bg-red-600" : persistenceStatus === "saved" && connectionStatus === "connected" ? "bg-emerald-600" : persistenceStatus === "unconfirmed" ? "bg-ink-400" : "animate-pulse bg-amber-500"}`} />
          {connectionStatus === "disconnected" ? "Connection lost" : persistenceStatus === "saving" ? "Saving Draft…" : persistenceStatus === "error" ? "Draft save failed" : persistenceStatus === "unconfirmed" ? "Checkpoint unconfirmed" : "Draft saved"}
        </div>
        {isOwner ? <button
          onClick={handlePublish}
          disabled={isPublishing}
          className="px-4 py-2 rounded-lg bg-primary-700 text-white text-sm font-medium hover:bg-primary-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPublishing ? "Publishing…" : "Publish"}
        </button> : roadmap.ownerId ? <p className="rounded-full border border-ink-200 bg-ink-50 px-3 py-2 text-xs font-semibold text-ink-600">
          Only the roadmap owner can publish
        </p> : null}
      </div>
      {pendingPublish && <div className="fixed inset-0 z-[250] flex items-center justify-center bg-black/50 px-4" role="presentation">
        <section role="dialog" aria-modal="true" aria-labelledby="publish-redo-title" className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-ink-200 bg-white p-5 shadow-xl">
          <h2 id="publish-redo-title" className="text-xl font-bold text-ink-900">{pendingPublish.impacts.length
            ? "Resolve class activities before Publish"
            : pendingPublish.candidates.length ? "Review redo requests before Publish" : "Publish roadmap?"}</h2>
          <p className="mt-2 text-sm leading-6 text-ink-600">{pendingPublish.impacts.length
            ? "Some class activities point to nodes removed from this Draft. Choose a new location or remove each activity from learners. The asset and past learning evidence will be kept."
            : pendingPublish.candidates.length
              ? "Students keep their old results. Choose specific students who should redo changed Quizzes or Assignments. Nothing is selected by default."
              : "Publish the saved Draft as the current roadmap. Students will see the update after it is published."}</p>
          <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-ink-200 bg-ink-50 p-3 text-xs text-ink-700 sm:grid-cols-5">
            <p><strong className="block text-ink-900">+{pendingPublish.graphSummary.addedNodes}</strong>nodes added</p>
            <p><strong className="block text-ink-900">−{pendingPublish.graphSummary.removedNodes}</strong>nodes removed</p>
            <p><strong className="block text-ink-900">{pendingPublish.graphSummary.changedNodes}</strong>nodes updated</p>
            <p><strong className="block text-ink-900">+{pendingPublish.graphSummary.addedEdges}</strong>connections added</p>
            <p><strong className="block text-ink-900">−{pendingPublish.graphSummary.removedEdges}</strong>connections removed</p>
          </div>
          {pendingPublish.conflicts.length > 0 && <section className="mt-4 space-y-3" aria-label="Learning activity changes">
            <div><h3 className="font-semibold text-ink-900">Choose the activity content to keep</h3><p className="mt-1 text-xs leading-5 text-ink-600">Each choice applies to this one activity when Publish succeeds. No choice is preselected.</p></div>
            {pendingPublish.conflicts.map((conflict) => <div key={conflict.logicalActivityId} className="rounded-xl border border-sky-200 bg-sky-50/60 p-4">
              <p className="font-semibold text-ink-900">{conflict.assetType} · {conflict.scope === "NODE" ? `Node ${conflict.nodeId ?? "unknown"}` : "Roadmap level"}</p>
              <p className="mt-1 break-all text-xs text-ink-600">Current Published: {conflict.publishedAssetId} · Draft: {conflict.draftAssetId}</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {(["KEEP_PUBLISHED", "USE_DRAFT"] as const).map((choice) => <label key={choice} className={`flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-sm transition-colors hover:border-primary-300 hover:bg-white ${attachmentChoices[conflict.logicalActivityId] === choice ? "border-primary-500 bg-white ring-1 ring-primary-200" : "border-ink-200 bg-white/70"}`}>
                  <input type="radio" name={`publish-conflict-${conflict.logicalActivityId}`} value={choice}
                    checked={attachmentChoices[conflict.logicalActivityId] === choice}
                    onChange={() => setAttachmentChoices((current) => ({ ...current, [conflict.logicalActivityId]: choice }))}
                    className="mt-0.5 accent-primary-700" />
                  <span>{choice === "KEEP_PUBLISHED" ? "Keep current Published" : "Use the Draft copy"}</span>
                </label>)}
              </div>
            </div>)}
          </section>}
          {pendingPublish.impacts.length > 0 && <ul className="mt-4 space-y-3">{pendingPublish.impacts.map((impact) => {
            const choice = placementChoices[impact.placementId];
            return <li key={impact.placementId} className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
              <div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-amber-800 ring-1 ring-amber-200">{impact.assetType}</span><span className="font-semibold text-ink-900">Class activity needs a new location</span></div>
              <p className="mt-2 text-sm text-ink-700">Class {impact.classId ?? "unknown"} · removed node {impact.removedNodeId}</p>
              <label className="mt-3 block text-sm font-semibold text-ink-800">Action for this class activity
                <select value={choice?.action ?? ""} onChange={(event) => {
                  const action = event.target.value as "MOVE_TO_NODE" | "HIDE" | "";
                  setPlacementChoices((current) => {
                    const next = { ...current };
                    if (!action) delete next[impact.placementId];
                    else next[impact.placementId] = { action, targetNodeId: undefined };
                    return next;
                  });
                }} className="mt-1.5 w-full rounded-lg border border-ink-300 bg-white px-3 py-2 font-normal transition-colors hover:border-primary-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600">
                  <option value="">Choose an action</option><option value="MOVE_TO_NODE">Move to a node</option><option value="HIDE">Remove from learners</option>
                </select>
              </label>
              {choice?.action === "MOVE_TO_NODE" && <label className="mt-3 block text-sm font-semibold text-ink-800">New node
                <select value={choice.targetNodeId ?? ""} onChange={(event) => setPlacementChoices((current) => ({
                  ...current, [impact.placementId]: { action: "MOVE_TO_NODE", targetNodeId: event.target.value || undefined },
                }))} className="mt-1.5 w-full rounded-lg border border-ink-300 bg-white px-3 py-2 font-normal transition-colors hover:border-primary-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600">
                  <option value="">Choose a node</option>{impact.availableNodes.map((node) => <option key={node.nodeId} value={node.nodeId}>{node.label || node.nodeId}</option>)}
                </select>
              </label>}
              {choice?.action === "HIDE" && <p className="mt-2 text-xs leading-5 text-ink-600">Learners will no longer see this placement after Publish. Its asset and existing attempts/submissions remain available in history.</p>}
            </li>;
          })}</ul>}
          {pendingPublish.candidates.length > 0 && <ul className="mt-4 space-y-3">{pendingPublish.candidates.map((candidate) => <li key={candidate.key} className="rounded-lg border border-ink-200 p-3">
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
            <button type="button" disabled={isPublishing} onClick={() => { setPendingPublish(null); publishRequestId.current = ""; }} className="rounded-lg border border-ink-300 px-4 py-2 text-sm font-medium transition-colors hover:bg-ink-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600">Cancel</button>
            <button type="button" disabled={isPublishing || pendingPublish.conflicts.some((conflict) => !attachmentChoices[conflict.logicalActivityId]) || pendingPublish.impacts.some((impact) => {
              const choice = placementChoices[impact.placementId];
              return !choice || (choice.action === "MOVE_TO_NODE" && !choice.targetNodeId);
            }) || (Object.values(redoStudents).some((ids) => ids.length > 0) && !redoReason.trim())} onClick={() => void confirmPublish()} className="rounded-lg bg-primary-700 px-4 py-2 text-sm font-semibold text-white transition-all hover:-translate-y-0.5 hover:bg-primary-800 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50">{isPublishing ? "Publishing…" : "Confirm Publish"}</button>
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
