import {
  useEdgesState,
  useNodesState,
  type Edge,
  type Node,
} from "@xyflow/react";
import { Allotment } from "allotment";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Bounce, toast, ToastContainer } from "react-toastify";
import EditorHeader from "../components/Header/EditorHeader";
import EditorToolbar from "../features/roadmap/components/editor-toolbar/EditorToolbar";
import RightPanel from "../features/roadmap/components/right-panel/RightPanel";
import RoadmapCanvas from "../features/roadmap/RoadmapEditor";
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
import type { RoadmapResponse } from "../types/dto/roadmap.dto";

function EditorRoadmapContent() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { provider, nodesMap, edgesMap, roadmapInfoMap, undoManager } =
    useHocuspocusContext();

  const [nodes, setNodes] = useNodesState<Node>([]);
  const [edges, setEdges] = useEdgesState<Edge>([]);
  const [roadmap, setRoadmap] = useState<RoadmapResponse>();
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
  dispatch(setRoadmapId(id || null));
  
  const selectedId = selectedComponent.id;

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

    RoadmapService.getRoadmapById(id)
      .then((res) => {
        const roadmap = res?.result;
        console.log(
          "[EditorRoadmapPage] REST API response — roadmap:",
          roadmap?.id,
          "nodes:",
          roadmap?.nodes?.length,
          "edges:",
          roadmap?.edges?.length,
        );
        setRoadmap(roadmap);
        setNodes(convertToTopics(roadmap?.nodes || []));
        setEdges(convertToEdges(roadmap?.edges || []));
        dispatch(setRoadmapId(roadmap?.id));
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

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Hydrate the collaborative (Yjs) document from the REST snapshot the first
  // time a roadmap is opened in the editor. The canvas and header render purely
  // from the Yjs maps, so a roadmap that has never been edited collaboratively
  // (e.g. freshly AI-generated) would otherwise show a blank canvas and an
  // "Untitled Roadmap" title even though REST returned its nodes/edges.
  useEffect(() => {
    if (!provider || !roadmap || !nodesMap || !edgesMap || !roadmapInfoMap) {
      return;
    }

    const seedFromRest = () => {
      // Only seed when the shared document is empty so we never clobber data
      // already authored by collaborators.
      if (nodesMap.size === 0 && edgesMap.size === 0) {
        nodesMap.doc?.transact(() => {
          roadmap.nodes?.forEach((node) => nodesMap.set(node.nodeId, node));
          roadmap.edges?.forEach((edge) => edgesMap.set(edge.edgeId, edge));
        });
      }

      if (!roadmapInfoMap.get("roadmapInfo")) {
        roadmapInfoMap.set("roadmapInfo", {
          name: roadmap.name,
          description: roadmap.description ?? "",
          category: roadmap.category,
        });
      }
    };

    if (provider.synced) {
      seedFromRest();
      return;
    }

    provider.on("synced", seedFromRest);
    return () => {
      provider.off("synced", seedFromRest);
    };
  }, [provider, roadmap, nodesMap, edgesMap, roadmapInfoMap]);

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
        {isLoading ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="flex flex-col items-center gap-4">
              <div className="w-12 h-12 border-4 border-ink-200 border-t-ink-600 rounded-full animate-spin"></div>
              <p className="text-ink-500">Loading roadmap...</p>
            </div>
          </div>
        ) : roadmap ? (
          <>
            <EditorHeader
              roadmap={roadmap}
              setRoadmap={setRoadmap}
            />
            <div className="flex-1 overflow-hidden">
              <Allotment defaultSizes={[200, 70]}>
                <Allotment.Pane className="h-full w-full relative">
                  <div className="h-full w-full bg-white rounded-tl-2xl shadow-inner overflow-hidden">
                    <RoadmapCanvas roadmapId={id || ""} />
                    <EditorToolbar />
                  </div>
                </Allotment.Pane>

                <Allotment.Pane
                  visible={!!selectedId}
                  minSize={280}
                  maxSize={400}
                  className="bg-white border-l border-ink-200 shadow-lg"
                >
                  <RightPanel />
                </Allotment.Pane>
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
