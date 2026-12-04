import {
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  SelectionMode,
  useReactFlow,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
  type NodeProps,
  type NodeTypes,
  type OnSelectionChangeParams,
} from "@xyflow/react";

import "@xyflow/react/dist/style.css";
import "allotment/dist/style.css";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { IoCloseSharp } from "react-icons/io5";
import {
  ContentNodeTypes,
  CustomeNodeTypes,
} from "../../constants/roadmap-config";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import { setSelectedComponent } from "../../store/slices/roadmap/editorSlice";
import type { NodeData } from "../../types/Node";
import { StraightEdge } from "./components/edges/Edges";
import { LabeledGroupNode } from "./components/nodes/LabeledGroupNode";
import LabelNode from "./components/nodes/LabelNode";
import ParagraphNode from "./components/nodes/ParagraphNode";
import RoundedRectangleNode from "./components/nodes/RectangleNode";
import ResourceNode from "./components/nodes/ResourceNode";
import { UndoRedoContext } from "./context/UndoRedoContext";
import {
  convertToEdgeRequest,
  convertToEdges,
  convertToNodeRequest,
  sortNodesByZIndex,
  convertToTopics,
} from "./utils/convert-data";
import { Cursor } from "./components/cursor/Cursor";
import { useRoadmapSnapshot } from "./context/RoadmapSnapshotContext";
import { useHocuspocusContext } from "./context/HocuspocusContext";
import { EDGE_STYLE_PRESETS, NODE_STYLE_PRESETS } from "./constants/style-presets";
import { AlignmentGuides } from "./components/AlignmentGuides";
import { NodeContextMenu } from "./components/NodeContextMenu";
import { NodeSearch } from "./components/NodeSearch";
import { toast } from "react-toastify";
import NodeFloatingToolbar from "./components/editor-toolbar/NodeFloatingToolbar";

export type NodeWorkspaceSection = "OVERVIEW" | "CONTENT" | "RESOURCES" | "ACTIVITIES" | "APPEARANCE";
export type RoadmapEditorProps = {
  roadmapId: string;
  onOpenNodeWorkspace?: (nodeId: string, section: NodeWorkspaceSection) => void;
  nodeWorkspaceOpen?: boolean;
};

type AwarenessUserData = {
  userId: string;
  name: string;
  roadmapId: string;
  mousePosition: { x: number; y: number };
};

type ContextMenuState = {
  nodeId: string;
  nodeType: string;
  nodeLabel: string;
  isLocked: boolean;
  screenPosition: { x: number; y: number };
};

const EditDraftRectangleNode = (props: NodeProps<Node>) => (
  <RoundedRectangleNode {...props} disableInlineLabelEdit />
);
const EditDraftLabelNode = (props: NodeProps<Node>) => (
  <LabelNode {...props} disableInlineLabelEdit />
);
const EditDraftParagraphNode = (props: NodeProps<Node>) => (
  <ParagraphNode {...props} disableInlineLabelEdit />
);

const nodeTypes: NodeTypes = {
  [CustomeNodeTypes.RECTANGLE_TOPIC]: RoundedRectangleNode,
  [CustomeNodeTypes.LABEL]: LabelNode,
  [CustomeNodeTypes.PARAGRAPH]: ParagraphNode,
  [CustomeNodeTypes.LABELED_GROUP]: LabeledGroupNode,
  [CustomeNodeTypes.RESOURCE]: ResourceNode,
};
const editDraftNodeTypes: NodeTypes = {
  ...nodeTypes,
  [CustomeNodeTypes.RECTANGLE_TOPIC]: EditDraftRectangleNode,
  [CustomeNodeTypes.LABEL]: EditDraftLabelNode,
  [CustomeNodeTypes.PARAGRAPH]: EditDraftParagraphNode,
};
const edgeTypes = {
  "straight-edge": StraightEdge,
  straight: StraightEdge,
  default: StraightEdge,
  step: StraightEdge,
  smoothstep: StraightEdge,
  bezier: StraightEdge,
};
const connectionLineStyle = {
  stroke: "#0ea5e9",
  strokeWidth: 2,
  strokeDasharray: "5,5",
};
const DEFAULT_EDGE_PRESET = EDGE_STYLE_PRESETS.find(
  (preset) => preset.id === "roadmap",
);
const defaultEdgeOptions = {
  style: DEFAULT_EDGE_PRESET?.style ?? { stroke: "#0f172a", strokeWidth: 2.4 },
  type: DEFAULT_EDGE_PRESET?.type ?? "straight",
  zIndex: 8,
  markerEnd: DEFAULT_EDGE_PRESET?.markerEnd
    ? { ...DEFAULT_EDGE_PRESET.markerEnd }
    : undefined,
};

const DEFAULT_NODE_SIZES: Record<string, { width: number; height: number }> = {
  [CustomeNodeTypes.RECTANGLE_TOPIC]: { width: 184, height: 44 },
  [CustomeNodeTypes.LABEL]: { width: 160, height: 40 },
  [CustomeNodeTypes.LABELED_GROUP]: { width: 184, height: 44 },
  [CustomeNodeTypes.PARAGRAPH]: { width: 220, height: 72 },
  [CustomeNodeTypes.RESOURCE]: { width: 220, height: 100 },
};

const DEFAULT_TOPIC_STYLE =
  NODE_STYLE_PRESETS.find((preset) => preset.id === "roadmap")?.style ?? {};

function RoadmapEditor({ roadmapId, onOpenNodeWorkspace, nodeWorkspaceOpen = false }: RoadmapEditorProps) {
  const reactFlow = useReactFlow();
  const undoRedoContext = useContext(UndoRedoContext);
  const takeSnapshot = undoRedoContext?.takeSnapshot;
  const { provider, nodesMap, edgesMap } = useHocuspocusContext();
  const [awareness, setAwareness] = useState<AwarenessUserData[]>([]);
  const [showEditorGuide, setShowEditorGuide] = useState(() => {
    if (typeof window === "undefined") return true;
    return localStorage.getItem("memap:hide-editor-guide") !== "true";
  });
  const [showSearch, setShowSearch] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);

  const isDirtyRef = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const clipboardRef = useRef<Node[]>([]);
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);

  const profile = useAppSelector((state) => state.auth.user.profile);
  const dispatch = useAppDispatch();

  // ── Duplicate selected nodes (used by Ctrl+D and context menu) ──────────
  const duplicateNodes = useCallback(
    (nodesToDup: Node[]) => {
      if (!nodesMap || nodesToDup.length === 0) return;
      if (takeSnapshot) takeSnapshot();
      const offset = 30;
      for (const srcNode of nodesToDup) {
        const newNode: Node = {
          ...srcNode,
          id: crypto.randomUUID(),
          position: {
            x: srcNode.position.x + offset,
            y: srcNode.position.y + offset,
          },
          selected: false,
        };
        const req = convertToNodeRequest(newNode);
        nodesMap.set(req.nodeId, req);
      }
    },
    [nodesMap, takeSnapshot],
  );

  const handleNodeClick = (_event: React.MouseEvent, node: Node) => {
    dispatch(setSelectedComponent({ id: node.id, type: "NODE" }));
    setContextMenu(null);
  };
  const handleNodeDoubleClick = (_event: React.MouseEvent, node: Node) => {
    if (!onOpenNodeWorkspace) return;
    dispatch(setSelectedComponent({ id: node.id, type: "NODE" }));
    setContextMenu(null);
    onOpenNodeWorkspace(node.id, "OVERVIEW");
  };
  const handleEdgeClick = (_event: React.MouseEvent, edge: Edge) => {
    dispatch(setSelectedComponent({ id: edge.id, type: "EDGE" }));
    setContextMenu(null);
  };
  const handlePaneClick = () => {
    dispatch(setSelectedComponent({ id: null, type: null }));
    setContextMenu(null);
  };

  const handleSelectionChange = useCallback(
    ({ nodes: selectedNodes, edges: selectedEdges }: OnSelectionChangeParams) => {
      if (selectedNodes.length === 1 && selectedEdges.length === 0) {
        dispatch(setSelectedComponent({ id: selectedNodes[0].id, type: "NODE" }));
      } else if (selectedEdges.length === 1 && selectedNodes.length === 0) {
        dispatch(setSelectedComponent({ id: selectedEdges[0].id, type: "EDGE" }));
      } else if (onOpenNodeWorkspace) {
        dispatch(setSelectedComponent({ id: null, type: null }));
      }
    },
    [dispatch, onOpenNodeWorkspace],
  );

  // ── Right-click context menu ─────────────────────────────────────────────
  const handleNodeContextMenu = useCallback(
    (event: React.MouseEvent, node: Node) => {
      event.preventDefault();
      setContextMenu({
        nodeId: node.id,
        nodeType: node.type ?? "",
        nodeLabel: (node.data as NodeData)?.label ?? "",
        isLocked: node.draggable === false,
        screenPosition: { x: event.clientX, y: event.clientY },
      });
      dispatch(setSelectedComponent({ id: node.id, type: "NODE" }));
    },
    [dispatch],
  );

  // ── Context menu actions ─────────────────────────────────────────────────
  const ctxDuplicate = useCallback(() => {
    if (!contextMenu) return;
    const node = reactFlow.getNode(contextMenu.nodeId);
    if (node) duplicateNodes([node]);
    toast.success("Node duplicated.");
  }, [contextMenu, reactFlow, duplicateNodes]);

  const ctxDelete = useCallback(() => {
    if (!contextMenu || !nodesMap) return;
    if (takeSnapshot) takeSnapshot();
    nodesMap.delete(contextMenu.nodeId);
    if (edgesMap) {
      Array.from(edgesMap.values())
        .filter((e) => e.source === contextMenu.nodeId || e.target === contextMenu.nodeId)
        .forEach((e) => edgesMap.delete(e.edgeId));
    }
    dispatch(setSelectedComponent({ id: null, type: null }));
    toast.success("Node deleted.");
  }, [contextMenu, nodesMap, edgesMap, takeSnapshot, dispatch]);

  const ctxToggleLock = useCallback(() => {
    if (!contextMenu || !nodesMap) return;
    const node = reactFlow.getNode(contextMenu.nodeId);
    if (!node) return;
    const nowLocked = node.draggable !== false;
    const updated: Node = { ...node, draggable: nowLocked ? false : undefined };
    nodesMap.set(contextMenu.nodeId, convertToNodeRequest(updated));
    setNodes((prev) =>
      sortNodesByZIndex(
        prev.map((n) => n.id === contextMenu.nodeId ? updated : n),
      ),
    );
    toast.info(nowLocked ? "Node locked." : "Node unlocked.");
  }, [contextMenu, nodesMap, reactFlow, dispatch]);

  const ctxBringToFront = useCallback(() => {
    if (!contextMenu || !nodesMap) return;
    const allNodes = reactFlow.getNodes();
    const maxZ = Math.max(0, ...allNodes.map((n) => n.zIndex ?? 0));
    const node = reactFlow.getNode(contextMenu.nodeId);
    if (!node) return;
    const updated: Node = { ...node, zIndex: maxZ + 1, selected: false };
    nodesMap.set(contextMenu.nodeId, convertToNodeRequest(updated));
    setNodes((prev) =>
      sortNodesByZIndex(
        prev.map((n) => n.id === contextMenu.nodeId ? updated : n),
      ),
    );
    dispatch(setSelectedComponent({ id: contextMenu.nodeId, type: "NODE" }));
  }, [contextMenu, nodesMap, reactFlow, dispatch]);

  const ctxSendToBack = useCallback(() => {
    if (!contextMenu || !nodesMap) return;
    const allNodes = reactFlow.getNodes();
    const minZ = Math.min(0, ...allNodes.map((n) => n.zIndex ?? 0));
    const node = reactFlow.getNode(contextMenu.nodeId);
    if (!node) return;
    const updated: Node = { ...node, zIndex: minZ - 1, selected: false };
    nodesMap.set(contextMenu.nodeId, convertToNodeRequest(updated));
    setNodes((prev) =>
      sortNodesByZIndex(
        prev.map((n) => n.id === contextMenu.nodeId ? updated : n),
      ),
    );
    dispatch(setSelectedComponent({ id: contextMenu.nodeId, type: "NODE" }));
  }, [contextMenu, nodesMap, reactFlow]);

  // ── Keyboard shortcuts ───────────────────────────────────────────────────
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
      if (e.key === "Escape") {
        dispatch(setSelectedComponent({ id: null, type: null }));
        setContextMenu(null);
        setShowSearch(false);
        return;
      }

      // Ctrl+F — search
      if ((e.ctrlKey || e.metaKey) && e.key === "f") {
        if (isEditableTarget(e.target)) return;
        e.preventDefault();
        setShowSearch((prev) => !prev);
        return;
      }

      // Ctrl+A — select all
      if ((e.ctrlKey || e.metaKey) && e.key === "a") {
        if (isEditableTarget(e.target)) return;
        e.preventDefault();
        setNodes((prev) => prev.map((n) => ({ ...n, selected: true })));
        return;
      }

      // Ctrl+C — copy selected
      if ((e.ctrlKey || e.metaKey) && e.key === "c") {
        if (isEditableTarget(e.target)) return;
        const selected = reactFlow.getNodes().filter((n) => n.selected);
        if (selected.length > 0) clipboardRef.current = selected;
        return;
      }

      // Ctrl+V — paste
      if ((e.ctrlKey || e.metaKey) && e.key === "v") {
        if (isEditableTarget(e.target)) return;
        if (!nodesMap || clipboardRef.current.length === 0) return;
        if (takeSnapshot) takeSnapshot();
        const offset = 30;
        for (const srcNode of clipboardRef.current) {
          const newNode: Node = {
            ...srcNode,
            id: crypto.randomUUID(),
            position: {
              x: srcNode.position.x + offset,
              y: srcNode.position.y + offset,
            },
            selected: false,
          };
          const req = convertToNodeRequest(newNode);
          nodesMap.set(req.nodeId, req);
        }
        return;
      }

      // Ctrl+D — duplicate selected
      if ((e.ctrlKey || e.metaKey) && e.key === "d") {
        if (isEditableTarget(e.target)) return;
        e.preventDefault();
        const selected = reactFlow.getNodes().filter((n) => n.selected);
        duplicateNodes(selected);
        return;
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [dispatch, reactFlow, nodesMap, takeSnapshot, duplicateNodes]);

  useEffect(() => {
    if (!nodesMap || !edgesMap) return;

    const nodesObserver = () => {
      const nodesMapValues = Array.from(nodesMap.values());
      const nodeValue = convertToTopics(nodesMapValues);
      setNodes((prev) => {
        const selectedIds = new Set(
          prev.filter((n) => n.selected).map((n) => n.id),
        );
        if (selectedIds.size === 0) return nodeValue;
        return nodeValue.map((n) => ({
          ...n,
          selected: selectedIds.has(n.id),
        }));
      });
    };
    const edgesObserver = () => {
      const edgesMapValues = Array.from(edgesMap.values());
      const edgeValue = convertToEdges(edgesMapValues);
      setEdges((prev) => {
        const selectedIds = new Set(
          prev.filter((e) => e.selected).map((e) => e.id),
        );
        if (selectedIds.size === 0) return edgeValue;
        return edgeValue.map((e) => ({
          ...e,
          selected: selectedIds.has(e.id),
        }));
      });
    };

    nodesObserver();
    edgesObserver();
    nodesMap.observe(nodesObserver);
    edgesMap.observe(edgesObserver);

    return () => {
      nodesMap.unobserve(nodesObserver);
      edgesMap.unobserve(edgesObserver);
    };
  }, [nodesMap, edgesMap]);

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => {
      const selectionChanges = changes.filter((c) => c.type === "select");
      const structuralChanges = changes.filter((c) => c.type !== "select");

      if (selectionChanges.length > 0) {
        setNodes((prev) => applyNodeChanges(selectionChanges, prev));
      }

      if (structuralChanges.length === 0) return;

      isDirtyRef.current = true;

      const hasSignificantChange = structuralChanges.some(
        (c) => c.type === "remove" || c.type === "add" || c.type === "position",
      );
      if (hasSignificantChange && takeSnapshot) {
        takeSnapshot();
      }

      if (!nodesMap) return;

      const nodesMapValues = Array.from(nodesMap.values());
      const nodes = convertToTopics(nodesMapValues);
      const nextNodes = applyNodeChanges(structuralChanges, nodes);

      for (const change of structuralChanges) {
        if (change.type === "add" || change.type === "replace") {
          const node = convertToNodeRequest(change.item);
          nodesMap.set(node.nodeId, node);
        } else if (change.type === "remove" && nodesMap.has(change.id)) {
          nodesMap.delete(change.id);
          if (edgesMap) {
            Array.from(edgesMap.values())
              .filter((e) => e.source === change.id || e.target === change.id)
              .forEach((e) => edgesMap.delete(e.edgeId));
          }
        } else if (
          change.type === "dimensions" &&
          !change.resizing &&
          !change.setAttributes
        ) {
          continue;
        } else {
          const nodeToStore = nextNodes.find((n) => n.id === change.id);
          if (!nodeToStore) continue;

          if (change.type === "position" && change.dragging) {
            setNodes((prev) => applyNodeChanges([change], prev));
            continue;
          }

          const nodeReq = convertToNodeRequest(nodeToStore);
          nodesMap.set(nodeReq.nodeId, nodeReq);
        }
      }
    },
    [takeSnapshot, nodesMap, edgesMap, setNodes],
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      const selectionChanges = changes.filter((c) => c.type === "select");
      const structuralChanges = changes.filter((c) => c.type !== "select");

      if (selectionChanges.length > 0) {
        setEdges((prev) => applyEdgeChanges(selectionChanges, prev));
      }

      if (structuralChanges.length === 0) return;

      isDirtyRef.current = true;

      const hasSignificantChange = structuralChanges.some(
        (c) => c.type === "remove" || c.type === "add",
      );
      if (hasSignificantChange && takeSnapshot) {
        takeSnapshot();
      }

      if (!edgesMap) return;

      const edgesMapValues = Array.from(edgesMap.values());
      const edges = convertToEdges(edgesMapValues);
      const nextEdges = applyEdgeChanges(structuralChanges, edges);

      for (const change of structuralChanges) {
        if (change.type === "add" || change.type === "replace") {
          const edge = convertToEdgeRequest(change.item);
          edgesMap.set(change.item.id, edge);
        } else if (change.type === "remove" && edgesMap.has(change.id)) {
          edgesMap.delete(change.id);
        } else {
          const edgeToStore = nextEdges.find((n) => n.id === change.id)!;
          const edgeReq = convertToEdgeRequest(edgeToStore);
          edgesMap.set(edgeReq.edgeId, edgeReq);
        }
      }
    },
    [takeSnapshot, edgesMap],
  );

  const onConnect = useCallback(
    (params: Connection) => {
      if (takeSnapshot) takeSnapshot();

      const edgeId =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `e-${params.source}-${params.target}-${Date.now()}`;

      const paramsWithId = { ...params, id: edgeId };

      if (!edgesMap) return;

      const edgesMapValues = Array.from(edgesMap.values());
      const edges = convertToEdges(edgesMapValues);
      const nextEdges = addEdge({ ...paramsWithId }, edges);

      for (const edge of nextEdges) {
        if (edgesMap.has(edge.id)) continue;
        const edgeReq = convertToEdgeRequest(paramsWithId as Edge);
        edgesMap.set(edgeReq.edgeId, edgeReq);
      }
    },
    [takeSnapshot, edgesMap],
  );

  const onDragOver = (event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  };

  const onDrop = (event: React.DragEvent) => {
    event.preventDefault();
    const nodeType = event.dataTransfer.getData("application/reactflow");
    if (!nodeType) return;

    if (takeSnapshot) takeSnapshot();

    const position = reactFlow.screenToFlowPosition({
      x: event.clientX,
      y: event.clientY,
    });

    const baseData: NodeData = {
      label: `${nodeType}`,
      type: "NO_TOPIC_NODE",
    };

    if (ContentNodeTypes.has(nodeType)) {
      baseData.type = "TOPIC_NODE";
    }

    const defaultSize = DEFAULT_NODE_SIZES[nodeType] ?? { width: 184, height: 44 };

    const newNode: Node = {
      id: crypto.randomUUID(),
      position,
      data: {
        ...baseData,
        ...(nodeType === CustomeNodeTypes.RECTANGLE_TOPIC
          ? { stylePresetId: "roadmap", heightMode: "fixed" }
          : {}),
      },
      measured: defaultSize,
      style:
        nodeType === CustomeNodeTypes.RECTANGLE_TOPIC
          ? { ...DEFAULT_TOPIC_STYLE, boxSizing: "border-box" }
          : { boxSizing: "border-box" },
      type: nodeType,
    };
    if (!nodesMap) return;
    const node = convertToNodeRequest(newNode);
    nodesMap.set(node.nodeId, node);
  };

  const mouseSenderAwareness = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!provider?.awareness || !profile) return;
      const name = `${profile.firstName} ${profile.lastName}`.trim();
      const userId = profile.id;
      if (!reactFlow) return;
      const flowPos = reactFlow.screenToFlowPosition({ x: e.clientX, y: e.clientY });
      provider.awareness.setLocalStateField("userMetadata", {
        userId,
        name,
        roadmapId,
        mousePosition: { x: flowPos.x, y: flowPos.y },
      });
    },
    [profile, provider, reactFlow, roadmapId],
  );

  const handleNodeDrag = useCallback(
    (event: React.MouseEvent<Element>, node: Node) => {
      mouseSenderAwareness(event as React.MouseEvent<HTMLDivElement>);
      setDraggingNodeId(node.id);
    },
    [mouseSenderAwareness],
  );

  const handleNodeDragStop = useCallback(
    (_event: React.MouseEvent, _node: Node, movedNodes: Node[]) => {
      setDraggingNodeId(null);
      if (!nodesMap) return;
      for (const n of movedNodes) {
        nodesMap.set(n.id, convertToNodeRequest(n));
      }
    },
    [nodesMap],
  );

  useEffect(() => {
    if (!provider?.awareness) return;
    const awarenessObserver = () => {
      const states = provider.awareness?.getStates();
      if (!states) return;
      const updatedAwareness: AwarenessUserData[] = [];
      for (const [clientId, state] of states.entries()) {
        const userMetadata: AwarenessUserData | undefined = state.userMetadata;
        if (clientId === provider.awareness?.clientID || !userMetadata) continue;
        updatedAwareness.push({
          userId: userMetadata.userId,
          name: userMetadata.name,
          roadmapId: userMetadata.roadmapId,
          mousePosition: userMetadata.mousePosition,
        });
      }
      setAwareness(updatedAwareness);
    };
    provider.awareness.on("update", awarenessObserver);
    return () => { provider.awareness?.off("update", awarenessObserver); };
  }, [provider]);

  const { registerViewport } = useRoadmapSnapshot();
  useEffect(() => {
    const el = document.querySelector(".react-flow__viewport") as HTMLElement | null;
    registerViewport(el);
    return () => { registerViewport(null); };
  }, [registerViewport]);

  const handleCloseEditorGuide = () => {
    setShowEditorGuide(false);
    if (typeof window !== "undefined") {
      localStorage.setItem("memap:hide-editor-guide", "true");
    }
  };

  const selectedNodeCount = nodes.filter((n) => n.selected).length;
  const selectedEdgeCount = edges.filter((e) => e.selected).length;
  const totalSelected = selectedNodeCount + selectedEdgeCount;
  const selectedNode = selectedNodeCount === 1 && selectedEdgeCount === 0
    ? nodes.find((node) => node.selected)
    : undefined;

  return (
    <div className="relative w-full h-full">
      {/* Help + Search buttons */}
      <div className="absolute right-4 top-4 z-[101] flex items-center gap-2">
        <button
          type="button"
          onClick={() => setShowSearch((p) => !p)}
          className="flex items-center gap-2 rounded-xl border border-ink-300 bg-white px-3 py-2 text-sm font-medium text-ink-700 shadow-sm transition-all duration-200 hover:border-ink-900 hover:text-ink-900"
          title="Search nodes (Ctrl+F)"
        >
          <span>🔍</span>
          <span>Search</span>
        </button>
        <button
          type="button"
          onClick={() => setShowEditorGuide(true)}
          className="flex items-center gap-2 rounded-xl border border-ink-300 bg-white px-3 py-2 text-sm font-medium text-ink-700 shadow-sm transition-all duration-200 hover:border-ink-900 hover:text-ink-900"
        >
          <span>❓</span>
          <span>Help</span>
        </button>
      </div>

      {/* Node search spotlight */}
      {showSearch && (
        <NodeSearch nodes={nodes} onClose={() => setShowSearch(false)} />
      )}

      {/* Selection count pill */}
      {totalSelected > 1 && (
        <div className="pointer-events-none absolute bottom-24 left-1/2 z-[100] -translate-x-1/2">
          <div className="flex items-center gap-1.5 rounded-full bg-primary-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-lg">
            <svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M3 4a1 1 0 011-1h4a1 1 0 010 2H6.414l2.293 2.293a1 1 0 11-1.414 1.414L5 6.414V8a1 1 0 01-2 0V4zm9 1a1 1 0 010-2h4a1 1 0 011 1v4a1 1 0 01-2 0V6.414l-2.293 2.293a1 1 0 11-1.414-1.414L13.586 5H12zm-9 7a1 1 0 012 0v1.586l2.293-2.293a1 1 0 111.414 1.414L6.414 15H8a1 1 0 010 2H4a1 1 0 01-1-1v-4zm13-1a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 010-2h1.586l-2.293-2.293a1 1 0 111.414-1.414L15 13.586V12a1 1 0 011-1z" clipRule="evenodd"/>
            </svg>
            {totalSelected} selected
            {selectedNodeCount > 0 && selectedEdgeCount > 0
              ? ` (${selectedNodeCount} node${selectedNodeCount > 1 ? "s" : ""}, ${selectedEdgeCount} edge${selectedEdgeCount > 1 ? "s" : ""})`
              : selectedEdgeCount > 0
                ? ` edge${selectedEdgeCount > 1 ? "s" : ""}`
                : ""
            }
          </div>
        </div>
      )}

      {/* Editor guide */}
      {showEditorGuide && (
        <div className="absolute right-4 top-16 z-[101] max-w-md rounded-2xl border border-primary-200 bg-white/95 p-4 shadow-lg backdrop-blur-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-50 text-base text-primary-600">
              🛠️
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary-600">
                    Editor guide
                  </p>
                  <p className="mt-1 text-sm font-semibold text-ink-900">
                    How to use the roadmap editor
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCloseEditorGuide}
                  className="rounded-lg p-1 text-ink-400 transition-colors hover:bg-ink-100 hover:text-ink-700"
                  title="Hide guide"
                >
                  <IoCloseSharp className="h-4 w-4" />
                </button>
              </div>

              <ul className="mt-3 space-y-2 text-sm text-ink-700">
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 text-primary-500">•</span>
                  <span>Use the bottom <strong>toolbar</strong> to drag new nodes onto the canvas.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 text-emerald-500">•</span>
                  <span>Click a <strong>node</strong> or <strong>edge</strong> to select &amp; edit it in the right panel. <strong>Double-click</strong> a topic node to edit its label inline.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 text-fuchsia-500">•</span>
                  <span><kbd className="rounded border border-ink-300 bg-ink-50 px-1.5 py-0.5 text-xs font-semibold text-ink-700">Ctrl</kbd> + click to <strong>add/remove from selection</strong>. Drag on canvas to select area.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 text-violet-500">•</span>
                  <span><kbd className="rounded border border-ink-300 bg-ink-50 px-1.5 py-0.5 text-xs font-semibold text-ink-700">Ctrl+C</kbd> / <kbd className="rounded border border-ink-300 bg-ink-50 px-1.5 py-0.5 text-xs font-semibold text-ink-700">V</kbd> copy &amp; paste · <kbd className="rounded border border-ink-300 bg-ink-50 px-1.5 py-0.5 text-xs font-semibold text-ink-700">Ctrl+D</kbd> duplicate selected.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 text-orange-500">•</span>
                  <span>Drag between node handles to <strong>connect</strong> topics. <strong>Right-click</strong> a node for quick actions.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 text-primary-500">•</span>
                  <span><kbd className="rounded border border-ink-300 bg-ink-50 px-1.5 py-0.5 text-xs font-semibold text-ink-700">Delete</kbd> removes selected. <kbd className="rounded border border-ink-300 bg-ink-50 px-1.5 py-0.5 text-xs font-semibold text-ink-700">Esc</kbd> deselects. Hold <kbd className="rounded border border-ink-300 bg-ink-50 px-1.5 py-0.5 text-xs font-semibold text-ink-700">Space</kbd> + drag to pan.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 text-amber-500">•</span>
                  <span><kbd className="rounded border border-ink-300 bg-ink-50 px-1.5 py-0.5 text-xs font-semibold text-ink-700">Ctrl+Z</kbd> undo · <kbd className="rounded border border-ink-300 bg-ink-50 px-1.5 py-0.5 text-xs font-semibold text-ink-700">Ctrl+Y</kbd> redo · <kbd className="rounded border border-ink-300 bg-ink-50 px-1.5 py-0.5 text-xs font-semibold text-ink-700">Ctrl+A</kbd> select all · <kbd className="rounded border border-ink-300 bg-ink-50 px-1.5 py-0.5 text-xs font-semibold text-ink-700">Ctrl+F</kbd> search.</span>
                </li>
              </ul>

              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={handleCloseEditorGuide}
                  className="rounded-lg border border-ink-300 px-3 py-1.5 text-xs font-medium text-ink-700 transition-colors hover:border-ink-900 hover:text-ink-900"
                >
                  Got it
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={onOpenNodeWorkspace ? editDraftNodeTypes : nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onDragOver={onDragOver}
        onDrop={onDrop}
        onNodeClick={handleNodeClick}
        onNodeDoubleClick={handleNodeDoubleClick}
        onEdgeClick={handleEdgeClick}
        onPaneClick={handlePaneClick}
        onSelectionChange={handleSelectionChange}
        onMouseMove={mouseSenderAwareness}
        onNodeDrag={handleNodeDrag}
        onNodeDragStop={handleNodeDragStop}
        onNodeContextMenu={handleNodeContextMenu}
        onInit={(instance) => instance}
        connectionLineStyle={connectionLineStyle}
        defaultEdgeOptions={defaultEdgeOptions}
        connectionRadius={30}
        panOnDrag={true}
        panActivationKeyCode="Space"
        deleteKeyCode={["Delete", "Backspace"]}
        multiSelectionKeyCode="Control"
        selectionKeyCode="Control"
        selectionOnDrag={false}
        selectionMode={SelectionMode.Partial}
        zIndexMode="manual"
        elevateNodesOnSelect={false}
        snapToGrid={true}
        snapGrid={[15, 15]}
        fitView
        ref={containerRef}
      >
        <Background gap={15} />
        <Controls />
        <MiniMap zoomable pannable />
        <AlignmentGuides draggingNodeId={draggingNodeId} />
      </ReactFlow>

      {selectedNode && onOpenNodeWorkspace && (
        <NodeFloatingToolbar
          node={selectedNode}
          hostRef={containerRef}
          visible={!nodeWorkspaceOpen && !draggingNodeId}
          onEdit={() => onOpenNodeWorkspace(selectedNode.id, "OVERVIEW")}
        />
      )}

      {/* Collaborator cursors */}
      {awareness.map((user) => {
        if (!containerRef.current) return null;
        const screenPos = reactFlow.flowToScreenPosition({
          x: user.mousePosition.x,
          y: user.mousePosition.y,
        });
        const rect = containerRef.current.getBoundingClientRect();
        return (
          <Cursor
            key={user.userId}
            userId={user.userId}
            userName={user.name}
            cursorPosition={{ x: screenPos.x - rect.left, y: screenPos.y - rect.top }}
          />
        );
      })}

      {/* Right-click context menu */}
      {contextMenu && (
        <NodeContextMenu
          nodeId={contextMenu.nodeId}
          nodeType={contextMenu.nodeType}
          nodeLabel={contextMenu.nodeLabel}
          isLocked={contextMenu.isLocked}
          screenPosition={contextMenu.screenPosition}
          onClose={() => setContextMenu(null)}
          onDuplicate={ctxDuplicate}
          onDelete={ctxDelete}
          onToggleLock={ctxToggleLock}
          onBringToFront={ctxBringToFront}
          onSendToBack={ctxSendToBack}
          onEditContent={
            contextMenu.nodeType === CustomeNodeTypes.RECTANGLE_TOPIC
              ? () => {
                  dispatch(setSelectedComponent({ id: contextMenu.nodeId, type: "NODE" }));
                  setContextMenu(null);
                  if (onOpenNodeWorkspace) {
                    onOpenNodeWorkspace(contextMenu.nodeId, "CONTENT");
                  } else {
                    window.dispatchEvent(
                      new CustomEvent("memap:open-content-editor", {
                        detail: { nodeId: contextMenu.nodeId },
                      }),
                    );
                  }
                }
              : undefined
          }
        />
      )}
    </div>
  );
}

export default RoadmapEditor;
