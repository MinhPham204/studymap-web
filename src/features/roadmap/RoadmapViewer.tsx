import {
  Controls,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
  type NodeTypes,
  type ReactFlowInstance,
  type Viewport,
} from "@xyflow/react";

import "@xyflow/react/dist/style.css";
import "allotment/dist/style.css";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CustomeNodeTypes } from "../../constants/roadmap-config";
import type { NodeTracking, RoadmapPublishedResponse } from "../../types/dto/roadmap.dto";
import type { Resource } from "../../types/Node";
import { StraightEdge } from "./components/edges/Edges";
import { LabeledGroupNode } from "./components/nodes/LabeledGroupNode";
import LabelNode from "./components/nodes/LabelNode";
import ParagraphNode from "./components/nodes/ParagraphNode";
import RoundedRectangleNode from "./components/nodes/RectangleNode";
import ResourceNode from "./components/nodes/ResourceNode";
import ContentView from "./components/right-panel/content/ContentView";

const isTopicNode = (node: Node) =>
  node.data?.type === "TOPIC_NODE" || node.type === CustomeNodeTypes.RECTANGLE_TOPIC;

function RoadmapViewer({
  nodes,
  edges,
  focusRequest,
  autoOpenRequest,
  outlineNodes,
  onActiveNodeChange,
  onTrackingChange,
  readOnly = false,
  contentReadOnly = false,
  historyReadOnly = false,
  publishedPreview = false,
  roadmapId,
  publishedSnapshot,
  allowWheelPan = false,
  pageScroll = false,
  initialViewport,
  onViewportChange,
  heightClassName = "h-screen",
}: {
  nodes: Node[];
  edges: Edge[];
  focusRequest?: { nodeId: string; nonce: number } | null;
  autoOpenRequest?: { nodeId: string; nonce: number } | null;
  outlineNodes?: Node[];
  onActiveNodeChange?: (nodeId: string) => void;
  onTrackingChange?: () => void;
  readOnly?: boolean;
  contentReadOnly?: boolean;
  historyReadOnly?: boolean;
  publishedPreview?: boolean;
  roadmapId?: string;
  publishedSnapshot?: RoadmapPublishedResponse;
  allowWheelPan?: boolean;
  pageScroll?: boolean;
  initialViewport?: Viewport | null;
  onViewportChange?: (viewport: Viewport) => void;
  heightClassName?: string;
}) {
  const [openContent, setOpenContent] = useState(false);
  const [content, setContent] = useState<string>();
  const [nodeResources, setNodeResources] = useState<Resource[]>([]);
  const [isResourceNodeReader, setIsResourceNodeReader] = useState(false);
  const [idNode, setIdNode] = useState<string>();
  const [nodeTitle, setNodeTitle] = useState<string>();
  const [selectedTrackingStatus, setSelectedTrackingStatus] =
    useState<NodeTracking>();
  const [reactFlowInstance, setReactFlowInstance] =
    useState<ReactFlowInstance | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [pageScrollHeight, setPageScrollHeight] = useState<number | null>(null);
  const pageScrollLayoutRef = useRef<(zoomOverride?: number) => void>(() => {});
  const appliedZoomRef = useRef<number | null>(null);
  const hasInitializedViewportRef = useRef(false);

  const hasNodes = nodes.length > 0;

  const currentOutlineIndex = outlineNodes && idNode
    ? outlineNodes.findIndex((n) => n.id === idNode)
    : -1;
  const hasPrev = currentOutlineIndex > 0;
  const hasNext = outlineNodes ? currentOutlineIndex < outlineNodes.length - 1 : false;

  const getNodeBranch = (rootNodeId: string) => {
    const renderedNodes = reactFlowInstance?.getNodes() ?? [];
    const renderedNodeMap = new Map(renderedNodes.map((node) => [node.id, node]));
    const visited = new Set<string>();
    const queue = [rootNodeId];
    const branchNodes: Node[] = [];

    while (queue.length > 0) {
      const nodeId = queue.shift();

      if (!nodeId || visited.has(nodeId)) {
        continue;
      }

      visited.add(nodeId);

      const renderedNode = renderedNodeMap.get(nodeId);
      if (renderedNode) {
        branchNodes.push(renderedNode);
      }

      edges
        .filter((edge) => edge.source === nodeId)
        .forEach((edge) => {
          if (!visited.has(edge.target)) {
            queue.push(edge.target);
          }
        });
    }

    return branchNodes;
  };

  const scrollPageToNode = (node: Node) => {
    if (!reactFlowInstance || !containerRef.current) return;
    const viewport = reactFlowInstance.getViewport();
    const nodeY = viewport.y + (node.position?.y ?? 0) * viewport.zoom;
    const containerTop =
      containerRef.current.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: containerTop + nodeY - 120, behavior: "smooth" });
  };

  const focusNode = (node: Node) => {
    if (!reactFlowInstance) return;

    if (pageScroll) {
      scrollPageToNode(node);
      return;
    }

    const bounds = reactFlowInstance.getNodesBounds([node]);
    reactFlowInstance.fitBounds(bounds, { padding: 0.35, duration: 300 });
  };

  const openNodeById = (nodeId: string) => {
    const node = nodes.find((n) => n.id === nodeId);
    if (!node) return;

    setIdNode(node.id);
    setContent(node.data?.content as string);
    setNodeResources((node.data?.resources as Resource[] | undefined) ?? []);
    setIsResourceNodeReader(node.type === CustomeNodeTypes.RESOURCE);
    setNodeTitle(node.data?.label as string);
    setSelectedTrackingStatus(node.data?.trackingStatus as NodeTracking);
    setOpenContent(true);
    onActiveNodeChange?.(node.id);
    focusNode(node);
  };

  const handlePrev = () => {
    if (!outlineNodes || !hasPrev) return;
    openNodeById(outlineNodes[currentOutlineIndex - 1].id);
  };

  const handleNext = () => {
    if (!outlineNodes || !hasNext) return;
    openNodeById(outlineNodes[currentOutlineIndex + 1].id);
  };

  const handleNodeClick = (_event: React.MouseEvent, node: Node) => {
    onActiveNodeChange?.(node.id);

    if (isTopicNode(node)) {
      focusNode(node);
      setOpenContent(true);
      setContent(node.data?.content as string);
      setNodeResources((node.data?.resources as Resource[] | undefined) ?? []);
      setIsResourceNodeReader(false);
      setIdNode(node.id);
      setNodeTitle(node.data?.label as string);
    setNodeResources((node.data?.resources as Resource[] | undefined) ?? []);
      setSelectedTrackingStatus(node.data?.trackingStatus as NodeTracking);
    } else if (node.type === CustomeNodeTypes.RESOURCE) {
      focusNode(node);
      setOpenContent(true);
      setContent(undefined);
      setNodeResources((node.data?.resources as Resource[] | undefined) ?? []);
      setIdNode(node.id);
      setNodeTitle(node.data?.label as string);
      setSelectedTrackingStatus(undefined);
      setIsResourceNodeReader(true);
    }
  };

  useEffect(() => {
    if (pageScroll || !focusRequest || !reactFlowInstance) {
      return;
    }

    const renderedNode = reactFlowInstance
      .getNodes()
      .find((node) => node.id === focusRequest.nodeId);

    if (!renderedNode) {
      return;
    }

    const nodeBounds = reactFlowInstance.getNodesBounds([renderedNode]);

    reactFlowInstance.fitBounds(nodeBounds, {
      padding: 0.35,
      duration: 0,
    });
  }, [focusRequest, reactFlowInstance, pageScroll]);

  // Page-scroll mode: render the whole roadmap at full height so the page
  // scrolls vertically through it instead of boxing the canvas.
  useEffect(() => {
    if (!pageScroll || !reactFlowInstance || !hasNodes) {
      return;
    }

    const el = containerRef.current;
    if (!el) {
      return;
    }

    const PAD_X = 60;
    const PAD_Y = 60;

    // Lay out the whole roadmap top-aligned and horizontally centered at the
    // given zoom, then size the container to its full rendered height so the
    // page (not the canvas) scrolls. zoomOverride lets the user zoom while
    // keeping the layout consistent.
    const layout = (zoomOverride?: number) => {
      const bounds = reactFlowInstance.getNodesBounds(nodes);
      if (!bounds.width || !bounds.height) {
        return;
      }

      const width = el.clientWidth;
      const fitZoom = Math.min(1, (width - PAD_X * 2) / bounds.width);
      const zoom = zoomOverride ?? fitZoom;
      const offsetX = (width - bounds.width * zoom) / 2 - bounds.x * zoom;
      const offsetY = PAD_Y - bounds.y * zoom;

      appliedZoomRef.current = zoom;
      setPageScrollHeight(bounds.height * zoom + PAD_Y * 2);
      reactFlowInstance.setViewport(
        { x: offsetX, y: offsetY, zoom },
        { duration: 0 },
      );
    };

    pageScrollLayoutRef.current = layout;

    const recompute = () => layout(appliedZoomRef.current ?? undefined);

    recompute();

    const resizeObserver = new ResizeObserver(recompute);
    resizeObserver.observe(el);

    return () => resizeObserver.disconnect();
  }, [pageScroll, reactFlowInstance, nodes, hasNodes]);

  // Page-scroll mode: focus requests scroll the page to the node.
  useEffect(() => {
    if (!pageScroll || !focusRequest || !reactFlowInstance) {
      return;
    }

    const node = nodes.find((n) => n.id === focusRequest.nodeId);
    if (!node) {
      return;
    }

    scrollPageToNode(node);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest, reactFlowInstance, nodes, pageScroll]);

  useEffect(() => {
    if (!autoOpenRequest) return;
    openNodeById(autoOpenRequest.nodeId);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenRequest]);

  useEffect(() => {
    if (
      pageScroll ||
      hasInitializedViewportRef.current ||
      !reactFlowInstance ||
      !initialViewport
    ) {
      return;
    }

    hasInitializedViewportRef.current = true;
    reactFlowInstance.setViewport(initialViewport, { duration: 0 });
  }, [initialViewport, reactFlowInstance, pageScroll]);

  useEffect(() => {
    if (
      pageScroll ||
      hasInitializedViewportRef.current ||
      !reactFlowInstance ||
      !hasNodes ||
      focusRequest ||
      autoOpenRequest
    ) {
      return;
    }

    const initialNodeId = outlineNodes?.[0]?.id ?? nodes[0]?.id;

    if (!initialNodeId) {
      return;
    }

    const initialBranchNodes = getNodeBranch(initialNodeId);

    if (initialBranchNodes.length === 0) {
      return;
    }

    hasInitializedViewportRef.current = true;

    const initialBounds = reactFlowInstance.getNodesBounds(initialBranchNodes);

    reactFlowInstance.fitBounds(initialBounds, {
      padding: 0.12,
      duration: 450,
    });
  }, [
    autoOpenRequest,
    edges,
    focusRequest,
    hasNodes,
    nodes,
    outlineNodes,
    reactFlowInstance,
  ]);

  // When leaving page-scroll for interactive (pan) mode, the page-scroll
  // viewport is parked off-screen — re-fit so the roadmap stays visible.
  useEffect(() => {
    if (pageScroll || !reactFlowInstance || !hasNodes) {
      return;
    }

    reactFlowInstance.fitView({ padding: 0.2, duration: 300 });
  }, [pageScroll, reactFlowInstance, hasNodes]);

  // định nghĩa các loại custom node, edge
  const nodeTypes: NodeTypes = {
    [CustomeNodeTypes.RECTANGLE_TOPIC]: RoundedRectangleNode,
    [CustomeNodeTypes.LABEL]: LabelNode,
    [CustomeNodeTypes.PARAGRAPH]: ParagraphNode,
    [CustomeNodeTypes.LABELED_GROUP]: LabeledGroupNode,
    [CustomeNodeTypes.RESOURCE]: ResourceNode,
  };
  const edgeTypes = {
    "straight-edge": StraightEdge,
    straight: StraightEdge,
  };
  const portalContainer =
    typeof document !== "undefined"
      ? document.fullscreenElement ?? document.body
      : null;

  return (
    <div
      ref={containerRef}
      className={`relative w-full overflow-hidden ${
        pageScroll ? "" : heightClassName
      }`}
      style={
        pageScroll && pageScrollHeight ? { height: pageScrollHeight } : undefined
      }
    >
      {!hasNodes ? (
        <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-ink-200 bg-ink-50 p-6 text-sm text-ink-500">
          No roadmap nodes are available to display yet.
        </div>
      ) : (
        <div className="relative h-full">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            onNodeClick={handleNodeClick}
            onInit={setReactFlowInstance}
            defaultViewport={{ x: 0, y: 0, zoom: 1 }}
            fitView
            fitViewOptions={{ padding: 0.05, minZoom: 0.08, maxZoom: 1.1 }}
            minZoom={0.08}
            maxZoom={1.6}
            zoomOnScroll={true}
            zoomOnPinch={true}
            zoomActivationKeyCode="Control"
            panOnDrag={!pageScroll}
            panOnScroll={!pageScroll && allowWheelPan}
            panOnScrollMode="vertical"
            preventScrolling={!pageScroll && allowWheelPan}
            onMoveEnd={() => {
              if (!reactFlowInstance) {
                return;
              }

              const viewport = reactFlowInstance.getViewport();

              if (pageScroll) {
                // User zoomed (Ctrl+scroll / zoom buttons) — re-lay out at the
                // new zoom so the container height stays in sync.
                if (
                  Math.abs(viewport.zoom - (appliedZoomRef.current ?? viewport.zoom)) >
                  0.001
                ) {
                  pageScrollLayoutRef.current(viewport.zoom);
                }
                return;
              }

              onViewportChange?.(viewport);
            }}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable={false}
          >
            <Controls showInteractive={false} position="top-right" />
            <MiniMap zoomable pannable />
          </ReactFlow>
        </div>
      )}
      {portalContainer &&
        createPortal(
          <AnimatePresence>
            {openContent ? (
              <>
                <motion.div
                  key="content-backdrop"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="fixed inset-0 z-[250] bg-black/35 backdrop-blur-[1px]"
                  onClick={() => setOpenContent(false)}
                />
                <motion.div
                  key="content-panel"
                  initial={{ x: "100%" }}
                  animate={{ x: 0 }}
                  exit={{ x: "100%" }}
                  transition={{ type: "spring", damping: 28, stiffness: 280, mass: 0.9 }}
                  className="fixed inset-y-0 right-0 z-[300] pointer-events-none"
                >
                  <ContentView
                    id={idNode || ""}
                    content={content}
                    resources={nodeResources}
                    resourcesOnly={isResourceNodeReader}
                    setOpenContent={setOpenContent}
                    onTrackingChange={onTrackingChange}
                    nodeTitle={nodeTitle}
                    initialTrackingStatus={selectedTrackingStatus}
                    onPrev={handlePrev}
                    onNext={handleNext}
                    hasPrev={hasPrev}
                    hasNext={hasNext}
                    readOnly={readOnly}
                    contentReadOnly={contentReadOnly}
                    historyReadOnly={historyReadOnly}
                    publishedPreview={publishedPreview}
                    roadmapId={roadmapId}
                    publishedSnapshot={publishedSnapshot}
                  />
                </motion.div>
              </>
            ) : null}
          </AnimatePresence>,
          portalContainer,
        )}
    </div>
  );
}

export default RoadmapViewer;
