import { useEffect, useState, useCallback } from "react";
import { Allotment } from "allotment";
import { FaEye, FaRobot, FaSave, FaTrashAlt } from "react-icons/fa";
import { HiOutlineSparkles } from "react-icons/hi2";
import {
  IoWarningOutline,
} from "react-icons/io5";
import { useNavigate, useParams } from "react-router-dom";
import { Bounce, toast, ToastContainer } from "react-toastify";
import ChatIcon from "../features/roadmap/components/chat/ChatIcon";
import EditorToolbar from "../features/roadmap/components/editor-toolbar/EditorToolbar";
import RightPanel from "../features/roadmap/components/right-panel/RightPanel";
import RoadmapCanvas from "../features/roadmap/RoadmapEditor";
import { HocusProvider } from "../features/roadmap/context/HocusProvider";
import { useHocuspocusContext } from "../features/roadmap/context/HocuspocusContext";
import { UndoRedoContext } from "../features/roadmap/context/UndoRedoContext";
import { useUndoRedo } from "../features/roadmap/hooks/useUndoRedo";
import { useWebRTC } from "../features/roadmap/hooks/useWebRTC";
import { RoadmapService } from "../service/roadmap.service";
import { GenerationJobService } from "../service/generation.service";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import {
  setRoadmapId,
  setSelectedComponent,
} from "../store/slices/roadmap/editorSlice";
import type {
  AIGeneratedRoadmapResponse,
} from "../types/dto/ai.dto";

const DEFAULT_AI_EDGE_STYLE: AIGeneratedRoadmapResponse["edges"][number]["style"] = {
  sourceHandle: null,
  targetHandle: null,
  type: "smoothstep",
  animated: false,
  decoration: {
    stroke: "#0f172a",
    strokeWidth: 2,
  },
  markerEnd: undefined,
  markerStart: undefined,
};

const getGeneratedEdgeId = (
  edge: AIGeneratedRoadmapResponse["edges"][number],
  index: number,
) => {
  if (typeof edge.edgeId === "string" && edge.edgeId.trim()) {
    return edge.edgeId;
  }

  const source = edge.source?.trim() || "source";
  const target = edge.target?.trim() || "target";
  return `ai-edge-${index + 1}-${source}-${target}`;
};

const normalizeGeneratedRoadmap = (
  generatedRoadmap: AIGeneratedRoadmapResponse,
): AIGeneratedRoadmapResponse => ({
  ...generatedRoadmap,
  edges: generatedRoadmap.edges.map((edge, index) => ({
    ...edge,
    edgeId: getGeneratedEdgeId(edge, index),
    style: {
      ...DEFAULT_AI_EDGE_STYLE,
      ...(edge.style ?? {}),
      decoration: {
        ...DEFAULT_AI_EDGE_STYLE.decoration,
        ...(edge.style?.decoration ?? {}),
      },
    },
  })),
});

function AIEditorRoadmapContent() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { nodesMap, edgesMap, undoManager, provider } = useHocuspocusContext();

  const [roadmap, setRoadmap] = useState<AIGeneratedRoadmapResponse>();
  const [isLoading, setIsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showDiscardDialog, setShowDiscardDialog] = useState(false);
  const [savedRoadmapId, setSavedRoadmapId] = useState<string | null>(null);

  const { undo, redo, canUndo, canRedo, takeSnapshot } = useUndoRedo(
    [],
    [],
    () => {},
    () => {},
    { undoManager },
  );

  const {
    message,
    sendData,
  } = useWebRTC(id, provider);

  const dispatch = useAppDispatch();
  const selectedComponent = useAppSelector(
    (state) => state.roadmap.editor.selectedComponent,
  );

  const effectiveRoadmapId = savedRoadmapId || id || "";

  const selectedId = selectedComponent.id;

  useEffect(() => {
    dispatch(setRoadmapId(effectiveRoadmapId));
  }, [dispatch, effectiveRoadmapId]);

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
    if (!id) return;
    let isMounted = true;

    const loadFromJob = async () => {
      setIsLoading(true);
      try {
        const response = await GenerationJobService.getJobStatus(id);
        const job = response.result;
        if (!isMounted) return;

        if (!job?.data) {
          if (job?.status === "PROCESSING" || job?.status === "PENDING") {
            toast.info("Roadmap is still being generated, please wait...");
          } else {
            toast.error("Could not load roadmap data.");
          }
          return;
        }
        setRoadmap(normalizeGeneratedRoadmap(job.data as AIGeneratedRoadmapResponse));
      } catch {
        if (isMounted) toast.error("Failed to load data. Please try again.");
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    void loadFromJob();
    return () => { isMounted = false; };
  }, [id]);

  useEffect(() => {
    if (!roadmap || !nodesMap || !edgesMap) return;

    const loadNodesAndEdges = () => {
      roadmap.nodes.forEach((node) => {
        const nodeResponse = {
          nodeId: node.nodeId,
          content: node.content,
          label: node.label,
          trackingStatus: node.trackingStatus,
          nodeType: node.nodeType,
          style: {
            ...node.style,
            type: node.style.type,
            decoration: node.style.decoration,
          },
        };
        nodesMap.set(node.nodeId, nodeResponse);
      });

      roadmap.edges.forEach((edge) => {
        const edgeResponse = {
          edgeId: edge.edgeId,
          source: edge.source,
          target: edge.target,
          style: {
            ...edge.style,
            sourceHandle: edge.style.sourceHandle,
            targetHandle: edge.style.targetHandle,
            type: edge.style.type,
            animated: edge.style.animated,
            decoration: edge.style.decoration,
            markerEnd: edge.style.markerEnd,
            markerStart: edge.style.markerStart,
          },
        };
        edgesMap.set(edge.edgeId, edgeResponse);
      });
    };

    loadNodesAndEdges();
  }, [roadmap, nodesMap, edgesMap]);

  const saveGeneratedRoadmap = useCallback(async () => {
    if (saving || !roadmap) return;
    setSaving(true);
    try {
      const response = await RoadmapService.saveGeneratedRoadmap(roadmap);
      const roadmapId = response?.result?.id;
      if (roadmapId) {
        setSavedRoadmapId(roadmapId);
        toast.success("Roadmap saved! Opening editor...");
        navigate(`/roadmap/edt/${roadmapId}`);
      } else {
        toast.error("Save failed. Please try again.");
      }
    } catch {
      toast.error("Failed to save roadmap. Please try again.");
    } finally {
      setSaving(false);
    }
  }, [navigate, roadmap, saving]);

  const handleSaveAndContinue = useCallback(() => {
    saveGeneratedRoadmap();
  }, [saveGeneratedRoadmap]);

  return (
    <UndoRedoContext.Provider
      value={{ undo, redo, canUndo, canRedo, takeSnapshot }}
    >
      <div className="h-screen w-full flex flex-col bg-ink-100">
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

        {/* Header */}
        <div className="bg-white border-b border-ink-200 shadow-sm">
          <div className="flex items-center justify-between px-6 py-4">
            <div className="flex-1 flex items-center gap-4">
              <div className="w-12 h-12 flex-shrink-0 rounded-xl bg-ink-900 flex items-center justify-center">
                <FaRobot className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold text-ink-800">
                    {isLoading ? "Loading..." : roadmap?.name}
                  </h1>
                  <span className="px-2 py-0.5 text-xs bg-blue-100 text-blue-700 rounded-full flex items-center gap-1">
                    <HiOutlineSparkles className="w-3 h-3" />
                    AI Generated
                  </span>
                  {savedRoadmapId && (
                    <span className="px-2 py-0.5 text-xs bg-green-100 text-green-700 rounded-full">
                      Saved
                    </span>
                  )}
                </div>
                <p className="text-sm text-ink-500 line-clamp-2">
                  {roadmap?.description ?? "Edit your AI-generated roadmap"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {!isLoading && roadmap && (
                <div className="flex items-center gap-2 px-4 py-2 bg-ink-100 rounded-xl text-sm text-ink-600">
                  <FaEye className="w-4 h-4" />
                  <span>{roadmap.nodes.length} nodes</span>
                  <span className="text-ink-400">•</span>
                  <span>{roadmap.edges.length} connections</span>
                </div>
              )}
              <button
                onClick={() => setShowDiscardDialog(true)}
                disabled={saving}
                className="flex items-center gap-2 px-5 py-2.5 bg-white border-2 border-red-300 text-red-600 rounded-md font-semibold hover:bg-red-50 hover:border-red-400 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <FaTrashAlt className="w-4 h-4" />
                Discard
              </button>
              <button
                onClick={handleSaveAndContinue}
                disabled={saving || !roadmap || isLoading}
                className="flex items-center gap-2 px-5 py-2.5 bg-green-600 text-white rounded-md font-semibold hover:bg-green-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <FaSave className="w-4 h-4" />
                {saving ? "Applying..." : savedRoadmapId ? "Open Editor" : "Apply & Edit"}
              </button>
            </div>
          </div>
        </div>

        {/* Editor Content */}
        {isLoading ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="flex flex-col items-center gap-4">
              <div className="w-12 h-12 border-4 border-ink-200 border-t-ink-600 rounded-full animate-spin"></div>
              <p className="text-ink-500">Loading roadmap...</p>
            </div>
          </div>
        ) : roadmap ? (
          <>
            <div className="flex-1 overflow-hidden">
              <Allotment
                key={selectedId ? "withRight" : "noRight"}
                defaultSizes={selectedId ? [200, 70] : [200]}
              >
                <Allotment.Pane className="h-full w-full relative">
                  <div className="h-full w-full bg-white rounded-tl-2xl shadow-inner overflow-hidden">
                    <RoadmapCanvas roadmapId={effectiveRoadmapId} />
                    <EditorToolbar />
                    <ChatIcon message={message} onSendMessage={sendData} />
                  </div>
                </Allotment.Pane>

                {selectedId && (
                  <Allotment.Pane
                    minSize={280}
                    maxSize={400}
                    className="bg-white border-l border-ink-200 shadow-lg"
                  >
                    <RightPanel />
                  </Allotment.Pane>
                )}
              </Allotment>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="flex flex-col items-center gap-4">
              <p className="text-ink-500">Roadmap not found</p>
            </div>
          </div>
        )}

        {/* Discard Confirmation Dialog */}
        {showDiscardDialog && (
          <div className="fixed inset-0 z-[210] bg-black/50 flex items-center justify-center px-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden">
              <div className="px-6 pt-6 pb-4">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
                    <IoWarningOutline className="w-5 h-5 text-red-600" />
                  </div>
                  <h3 className="text-base font-bold text-ink-900">Discard Roadmap?</h3>
                </div>
                <p className="text-sm text-ink-500 leading-relaxed">
                  {savedRoadmapId
                    ? "Your changes will be lost. You can access your saved roadmaps from the dashboard."
                    : "This roadmap will not be saved. You can always generate a new one from your dashboard."}
                </p>
              </div>
              <div className="px-6 pb-6 flex gap-3">
                <button
                  onClick={() => setShowDiscardDialog(false)}
                  className="flex-1 px-4 py-2.5 rounded-xl border-2 border-ink-200 text-ink-700 font-semibold hover:bg-ink-50 transition-colors text-sm"
                >
                  Keep Editing
                </button>
                <button
                  onClick={() => navigate("/dashboard")}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-red-600 text-white font-semibold hover:bg-red-700 transition-colors text-sm"
                >
                  Discard
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </UndoRedoContext.Provider>
  );
}

function AIPreviewRoadmapPage() {
  const { id } = useParams();

  return (
    <HocusProvider roadmapId={id || ""}>
      <AIEditorRoadmapContent />
    </HocusProvider>
  );
}

export default AIPreviewRoadmapPage;
