import {
  useEdgesState,
  useNodesState,
  type Edge,
  type Node,
} from "@xyflow/react";
import { Allotment } from "allotment";
import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { Bounce, toast, ToastContainer } from "react-toastify";
import EditorHeader from "../components/Header/EditorHeader";
import MainHeader from "../components/Header/MainHeader";
import EditorToolbar from "../features/roadmap/components/editor-toolbar/EditorToolbar";
import DraftStaleReviewDialog from "../features/roadmap/components/DraftStaleReviewDialog";
import RightPanel from "../features/roadmap/components/right-panel/RightPanel";
import RoadmapKitModal from "../features/roadmap/components/resources/RoadmapKitModal";
import NodeWorkspaceModal from "../features/roadmap/components/right-panel/NodeWorkspaceModal";
import RoadmapCanvas, { type NodeWorkspaceSection } from "../features/roadmap/RoadmapEditor";
import { HocusProvider } from "../features/roadmap/context/HocusProvider";
import { useHocuspocusContext } from "../features/roadmap/context/HocuspocusContext";
import { UndoRedoContext } from "../features/roadmap/context/UndoRedoContext";
import { useUndoRedo } from "../features/roadmap/hooks/useUndoRedo";
import {
  convertToEdges,
  convertToTopics,
} from "../features/roadmap/utils/convert-data";
import { RoadmapService } from "../service/roadmap.service";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import {
  setRoadmapId,
  setSelectedComponent,
} from "../store/slices/roadmap/editorSlice";
import type { RoadmapDraftResponse, RoadmapPublishedResponse } from "../types/dto/roadmap.dto";

function EditorRoadmapContent() {
  const { id } = useParams();
  const location = useLocation();
  const [roadmapKitOpen, setRoadmapKitOpen] = useState(() => new URLSearchParams(location.search).get("roadmapKitOpen") === "true");
  const [nodeWorkspaceRequest, setNodeWorkspaceRequest] = useState<{ nodeId: string; section: NodeWorkspaceSection } | null>(() => {
    const params = new URLSearchParams(location.search);
    const nodeId = params.get("workspaceNodeId");
    const requestedSection = params.get("workspaceSection") as NodeWorkspaceSection | null;
    const validSections: NodeWorkspaceSection[] = ["OVERVIEW", "CONTENT", "RESOURCES", "ACTIVITIES", "APPEARANCE"];
    return nodeId ? { nodeId, section: requestedSection && validSections.includes(requestedSection) ? requestedSection : "OVERVIEW" } : null;
  });
  const navigate = useNavigate();
  const { undoManager, nodesMap, edgesMap } = useHocuspocusContext();

  const removeOverlayQuery = (keys: string[]) => {
    const params = new URLSearchParams(location.search);
    keys.forEach((key) => params.delete(key));
    const search = params.toString();
    if (search !== new URLSearchParams(location.search).toString()) {
      navigate({ pathname: location.pathname, search: search ? `?${search}` : "", hash: location.hash }, { replace: true });
    }
  };

  const [nodes, setNodes] = useNodesState<Node>([]);
  const [edges, setEdges] = useEdgesState<Edge>([]);
  const [roadmap, setRoadmap] = useState<RoadmapDraftResponse>();
  const [latestPublished, setLatestPublished] = useState<RoadmapPublishedResponse>();
  const [draftReviewAccepted, setDraftReviewAccepted] = useState(false);
  const [dismissedStaleNoticeKey, setDismissedStaleNoticeKey] = useState<string>();
  const [isLoading, setIsLoading] = useState(true);

  const { undo, redo, canUndo, canRedo, takeSnapshot } = useUndoRedo(
    nodes,
    edges,
    setNodes,
    setEdges,
    { undoManager },
  );

  const dispatch = useAppDispatch();
  const selectedComponent = useAppSelector(
    (state) => state.roadmap.editor.selectedComponent,
  );
  
  useEffect(() => {
    dispatch(setRoadmapId(id || null));
  }, [dispatch, id]);

  useEffect(() => {
    const isEditableTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;

      return (
        target.isContentEditable ||
        target.closest("[contenteditable='true']") !== null ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
      );
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return;

      const key = e.key.toLowerCase();
      const isMetaPressed = e.ctrlKey || e.metaKey;

      if (isMetaPressed && key === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
        return;
      }

      if (isMetaPressed && key === "y") {
        e.preventDefault();
        redo();
        return;
      }

      if (
        (e.key === "Delete" || e.key === "Backspace") &&
        selectedComponent.id
      ) {
        e.preventDefault();

        if (selectedComponent.type === "NODE") {
          takeSnapshot();
          nodesMap?.delete(selectedComponent.id);

          Array.from(edgesMap?.values() ?? [])
            .filter(
              (edge) =>
                edge.source === selectedComponent.id ||
                edge.target === selectedComponent.id,
            )
            .forEach((edge) => {
              edgesMap?.delete(edge.edgeId);
            });
        }

        if (selectedComponent.type === "EDGE") {
          takeSnapshot();
          edgesMap?.delete(selectedComponent.id);
        }

        dispatch(setSelectedComponent({ id: null, type: null }));
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [dispatch, edgesMap, nodesMap, redo, selectedComponent, takeSnapshot, undo]);

  useEffect(() => {
    if (id === undefined) {
      toast.error("Invalid roadmap ID. Please check the URL and try again.");
      return;
    }

    setIsLoading(true);

    RoadmapService.getRoadmapDraft(id)
      .then(async (res) => {
        const roadmap = res?.result;
        try { setLatestPublished((await RoadmapService.getCurrentPublishedRoadmap(id)).result); }
        catch { setLatestPublished(undefined); }
        console.log(
          "[EditorRoadmapPage] Draft API response — roadmap:",
          roadmap?.id,
          "nodes:",
          roadmap?.nodes?.length,
          "edges:",
          roadmap?.edges?.length,
        );
        setRoadmap(roadmap);
        setNodes(convertToTopics(roadmap?.nodes || []));
        setEdges(convertToEdges(roadmap?.edges || []));
      })
      .catch((err) => {
        console.log(err);
        if (err?.response?.status === 403) {
          navigate("/forbidden");
          return;
        }
        toast.error("Failed to load roadmap data. Please try again.");
      })
      .finally(() => {
        setIsLoading(false);
      });

  }, [dispatch, id, navigate, setEdges, setNodes]);

  const baselinePublishEventId = roadmap?.basePublishEventId;
  const currentPublishEventId = latestPublished?.publishEventId ?? undefined;
  const draftIsStale = Boolean(roadmap && currentPublishEventId && baselinePublishEventId !== currentPublishEventId);
  const staleNoticeKey = `${id ?? ""}:${currentPublishEventId ?? ""}`;
  const showStaleNotice = draftIsStale && dismissedStaleNoticeKey !== staleNoticeKey;
  return (
    <UndoRedoContext.Provider
      value={{ undo, redo, canUndo, canRedo, takeSnapshot }}
    >
      <div className="flex h-screen w-full flex-col overflow-hidden bg-ink-100">
        <MainHeader variant="compact" />
        <div className="flex min-h-0 w-full flex-1 flex-col bg-ink-100">
          <ToastContainer
            position="top-right"
            autoClose={2000}
            hideProgressBar={false}
            newestOnTop={false}
            closeOnClick={false}
            rtl={false}
            pauseOnFocusLoss
            draggable
            pauseOnHover
            theme="light"
            transition={Bounce}
          />
          {isLoading ? (
            <div className="flex flex-1 items-center justify-center">
              <div className="flex flex-col items-center gap-4">
                <div className="w-12 h-12 border-4 border-ink-200 border-t-ink-600 rounded-full animate-spin"></div>
                <p className="text-ink-500">Loading roadmap...</p>
              </div>
            </div>
          ) : roadmap ? (
            <>
              {showStaleNotice && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900" role="alert">
                  <strong>Published has changed. Review the Draft before continuing.</strong>
                  <button
                    type="button"
                    onClick={() => setDismissedStaleNoticeKey(staleNoticeKey)}
                    className="shrink-0 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 transition-colors hover:border-amber-400 hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 focus-visible:ring-offset-2"
                  >
                    I understand
                  </button>
                </div>
              )}
              <EditorHeader roadmap={roadmap} setRoadmap={(next) => setRoadmap({ ...roadmap, ...next })} onOpenRoadmapKit={() => { setNodeWorkspaceRequest(null); setRoadmapKitOpen((isOpen) => !isOpen); }} />
              <div className="min-h-0 flex-1 overflow-hidden">
                <Allotment defaultSizes={[200, 70]}>
                  <Allotment.Pane className="h-full w-full relative">
                    <div className="h-full w-full bg-white rounded-tl-2xl shadow-inner overflow-hidden">
                      <RoadmapCanvas
                        roadmapId={id || ""}
                        onOpenNodeWorkspace={(nodeId, section) => {
                          setRoadmapKitOpen(false);
                          setNodeWorkspaceRequest({ nodeId, section });
                        }}
                        nodeWorkspaceOpen={Boolean(nodeWorkspaceRequest)}
                      />
                      <EditorToolbar />
                    </div>
                  </Allotment.Pane>

                  <Allotment.Pane
                    visible={selectedComponent.type === "EDGE"}
                    minSize={280}
                    maxSize={400}
                    className="bg-white border-l border-ink-200 shadow-lg"
                  >
                    <RightPanel edgesOnly />
                  </Allotment.Pane>
                </Allotment>
              </div>
              {draftIsStale && !draftReviewAccepted && roadmap && currentPublishEventId && (
                <DraftStaleReviewDialog
                  roadmap={roadmap}
                  latestPublished={latestPublished}
                  onLeave={() => navigate(`/roadmap/${id}`)}
                  onContinue={() => setDraftReviewAccepted(true)}
                />
              )}
              {nodeWorkspaceRequest && (
                <NodeWorkspaceModal
                  key={nodeWorkspaceRequest.nodeId}
                  nodeId={nodeWorkspaceRequest.nodeId}
                  initialSection={nodeWorkspaceRequest.section}
                  onClose={(navigatingAway) => { setNodeWorkspaceRequest(null); if (!navigatingAway) removeOverlayQuery(["workspaceNodeId", "workspaceSection"]); }}
                />
              )}
              {roadmapKitOpen && (
                <RoadmapKitModal
                  roadmapId={id || ""}
                  roadmapName={roadmap.name}
                  onClose={() => { setRoadmapKitOpen(false); removeOverlayQuery(["roadmapKitOpen"]); }}
                />
              )}
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center">
              <div className="flex flex-col items-center gap-4">
                <p className="text-ink-500">Roadmap not found</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </UndoRedoContext.Provider>
  );
}

function EditorRoadmapPage() {
  const { id } = useParams();

  return (
    <HocusProvider roadmapId={id || ""}>
      <EditorRoadmapContent />
    </HocusProvider>
  );
}

export default EditorRoadmapPage;
