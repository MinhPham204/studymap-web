import { useUpdateNodeInternals, type XYPosition } from "@xyflow/react";
import { useEffect, useState, type CSSProperties } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  FaRegEdit,
  FaRegTrashAlt,
  FaLock,
  FaUnlock,
  FaChevronDown,
  FaChevronUp,
} from "react-icons/fa";
import { HiOutlineDuplicate } from "react-icons/hi";
import {
  MdOutlineFlipToFront,
  MdOutlineFlipToBack,
} from "react-icons/md";
import {
  IoClose,
  IoSettingsOutline,
  IoLayersOutline,
  IoColorPaletteOutline,
} from "react-icons/io5";
import { useReactFlow } from "@xyflow/react";
import { toast } from "react-toastify";
import type { NodeData } from "../../../../types/Node";
import ContentEdit from "./content/ContentEdit";
import NodeProperties from "./Properties/NodeProperties";
import LabelProperties from "./Properties/LabelProperties";
import ParagraphProperties from "./Properties/ParagraphProperties";
import ResourceProperties from "./Properties/ResourceProperties";
import { CustomeNodeTypes } from "../../../../constants/roadmap-config";
import { useAppDispatch, useAppSelector } from "../../../../store/hooks";
import { setSelectedComponent } from "../../../../store/slices/roadmap/editorSlice";
import { useHocuspocusContext } from "../../context/HocuspocusContext";
import { useUndoRedoContext } from "../../context/UndoRedoContext";
import { useUpdateNode } from "../../hooks/useUpdateNode";
import { convertToNodeRequest } from "../../utils/convert-data";
import type { Node } from "@xyflow/react";
import NodeResourcesEditor from "./Properties/NodeResourcesEditor";
import NodeActivityEditor from "./content/NodeActivityEditor";

interface RightNodePanelProps {
  id: string;
  data: NodeData;
  position: XYPosition;
  measured?: { width?: number; height?: number };
  style: CSSProperties | undefined;
  type: string;
  workspaceMode?: boolean;
  workspaceSection?: "OVERVIEW" | "CONTENT" | "RESOURCES" | "ACTIVITIES" | "APPEARANCE";
  onWorkspaceSectionChange?: (section: "OVERVIEW" | "CONTENT" | "RESOURCES" | "ACTIVITIES" | "APPEARANCE") => void;
  onWorkspaceRiskChange?: (risk: { type: "task" | "form"; label: string } | null) => void;
  onWorkspaceNavigate?: (navigate: () => void) => void;
}

// ── Shared sub-components ─────────────────────────────────────────────────

interface QuickActionsProps {
  onDuplicate: () => void;
  onDelete: () => void;
  isLocked: boolean;
  onToggleLock: () => void;
}

function QuickActionsGrid({
  onDuplicate,
  onDelete,
  isLocked,
  onToggleLock,
}: QuickActionsProps) {
  const btnBase =
    "flex min-h-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-transparent bg-white px-2 py-3 text-center transition-colors duration-200 hover:border-ink-200 hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2";
  return (
    <div className="grid grid-cols-2 gap-2">
      <button
        onClick={onDuplicate}
        className={`${btnBase} text-ink-600 hover:text-primary-600`}
        title="Duplicate (Ctrl+D)"
        type="button"
      >
        <HiOutlineDuplicate className="w-4 h-4" />
        <span className="text-[11px] font-medium">Duplicate</span>
      </button>
      <button
        onClick={onDelete}
        className={`${btnBase} text-ink-600 hover:text-red-500`}
        title="Delete (Del)"
        type="button"
      >
        <FaRegTrashAlt className="w-3.5 h-3.5" />
        <span className="text-[11px] font-medium">Delete</span>
      </button>
      <button
        onClick={onToggleLock}
        className={`${btnBase} ${isLocked ? "text-orange-500" : "text-ink-600 hover:text-orange-500"}`}
        title={isLocked ? "Unlock" : "Lock"}
        type="button"
      >
        {isLocked ? <FaLock className="w-3.5 h-3.5" /> : <FaUnlock className="w-3.5 h-3.5" />}
        <span className="text-[11px] font-medium">{isLocked ? "Unlock" : "Lock"}</span>
      </button>
    </div>
  );
}

interface LayerControlsProps {
  onBringToFront: () => void;
  onSendToBack: () => void;
}

function LayerControlsGrid({
  onBringToFront,
  onSendToBack,
}: LayerControlsProps) {
  const btnBase =
    "flex min-h-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-transparent bg-white px-2 py-3 text-center transition-colors duration-200 hover:border-ink-200 hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2";
  return (
    <div className="grid grid-cols-2 gap-2">
      <button onClick={onBringToFront} className={`${btnBase} text-ink-600 hover:text-purple-600`} title="Bring to Front" type="button">
        <MdOutlineFlipToFront className="w-4 h-4" />
        <span className="text-[11px] font-medium">Front</span>
      </button>
      <button onClick={onSendToBack} className={`${btnBase} text-ink-600 hover:text-purple-600`} title="Send to Back" type="button">
        <MdOutlineFlipToBack className="w-4 h-4" />
        <span className="text-[11px] font-medium">Back</span>
      </button>
    </div>
  );
}

// ── Collapsible section wrapper ───────────────────────────────────────────

function Section({
  label,
  icon,
  open,
  onToggle,
  children,
}: {
  label: string;
  icon: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-ink-50 rounded-xl overflow-hidden">
      <button
        onClick={onToggle}
        className="flex w-full cursor-pointer items-center justify-between px-3 py-2.5 transition-colors hover:bg-ink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-inset"
        type="button"
      >
        <div className="flex items-center gap-2">
          {icon}
          <span className="text-xs font-semibold text-ink-700 uppercase tracking-wide">
            {label}
          </span>
        </div>
        {open ? (
          <FaChevronUp className="w-3 h-3 text-ink-400" />
        ) : (
          <FaChevronDown className="w-3 h-3 text-ink-400" />
        )}
      </button>
      {open && <div className="px-3 pb-3">{children}</div>}
    </div>
  );
}

// ── Main panel ────────────────────────────────────────────────────────────

function RightNodePanel(props: RightNodePanelProps) {
  const { id, data, type } = props;
  const [openContent, setOpenContent] = useState(false);
  const [focusResources, setFocusResources] = useState(false);
  const [showQuickActions, setShowQuickActions] = useState(true);
  const [showLayerControls, setShowLayerControls] = useState(true);
  const { setNodes, getNodes, getNode } = useReactFlow();
  const updateNodeInternals = useUpdateNodeInternals();
  const { nodesMap, edgesMap } = useHocuspocusContext();
  const updateNode = useUpdateNode();
  const { takeSnapshot } = useUndoRedoContext();
  const dispatch = useAppDispatch();
  const roadmapId = useAppSelector((state) => state.roadmap.editor.roadmapId);
  const workspaceSection = props.workspaceSection ?? "OVERVIEW";
  const [visitedWorkspaceSections, setVisitedWorkspaceSections] = useState<Set<string>>(
    () => new Set(["OVERVIEW", "CONTENT", workspaceSection]),
  );
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    setVisitedWorkspaceSections((current) => new Set(current).add(workspaceSection));
  }, [workspaceSection]);

  // Lock state derived from node.draggable (synced via Yjs)
  const currentNode = getNode(id);
  const isLocked = currentNode?.draggable === false;

  // Listen for context-menu "open content editor" event
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.nodeId === id) setOpenContent(true);
    };
    window.addEventListener("memap:open-content-editor", handler);
    return () => window.removeEventListener("memap:open-content-editor", handler);
  }, [id]);

  const handleClosePanel = () => {
    dispatch(setSelectedComponent({ id: null, type: null }));
  };

  const getNodeTypeName = () => {
    switch (type) {
      case CustomeNodeTypes.RECTANGLE_TOPIC: return "Topic Node";
      case CustomeNodeTypes.LABEL:
      case CustomeNodeTypes.LABELED_GROUP: return "Label";
      case CustomeNodeTypes.PARAGRAPH: return "Paragraph";
      case CustomeNodeTypes.RESOURCE: return "Resource";
      default: return "Node";
    }
  };

  // ── Actions ──────────────────────────────────────────────────────────────

  const handleDuplicate = () => {
    const node = getNode(id);
    if (!node || !nodesMap) return;
    const newNode: Node = {
      ...node,
      id: crypto.randomUUID(),
      position: { x: node.position.x + 50, y: node.position.y + 50 },
      selected: false,
    };
    nodesMap.set(newNode.id, convertToNodeRequest(newNode));
    toast.success("Node duplicated.");
  };

  const handleDelete = () => {
    if (!nodesMap || !edgesMap) {
      setNodes((nodes) => nodes.filter((n) => n.id !== id));
      dispatch(setSelectedComponent({ id: null, type: null }));
      toast.success("Node removed.");
      return;
    }
    takeSnapshot();
    nodesMap.delete(id);
    Array.from(edgesMap.values())
      .filter((e) => e.source === id || e.target === id)
      .forEach((e) => edgesMap.delete(e.edgeId));
    dispatch(setSelectedComponent({ id: null, type: null }));
    toast.success("Node removed.");
  };

  const handleBringToFront = () => {
    const allNodes = getNodes();
    const maxZ = Math.max(0, ...allNodes.map((n) => n.zIndex ?? 0));
    updateNode(id, (n) => ({ ...n, zIndex: maxZ + 1, selected: false }));
    requestAnimationFrame(() => updateNodeInternals(id));
    toast.success("Moved to front.");
  };

  const handleSendToBack = () => {
    const allNodes = getNodes();
    const minZ = Math.min(0, ...allNodes.map((n) => n.zIndex ?? 0));
    updateNode(id, (n) => ({ ...n, zIndex: minZ - 1, selected: false }));
    requestAnimationFrame(() => updateNodeInternals(id));
    toast.success("Moved to back.");
  };

  // Lock — sync draggable to Yjs via updateNode → convertToNodeRequest
  const handleToggleLock = () => {
    updateNode(id, (n) => ({ ...n, draggable: isLocked ? undefined : false }));
    toast.info(isLocked ? "Node unlocked." : "Node locked.");
  };

  // ── Header color per node type ────────────────────────────────────────────

  const headerColor =
    type === CustomeNodeTypes.RECTANGLE_TOPIC ? "bg-amber-500" :
    type === CustomeNodeTypes.LABEL || type === CustomeNodeTypes.LABELED_GROUP ? "bg-primary-500" :
    type === CustomeNodeTypes.PARAGRAPH ? "bg-green-500" :
    "bg-purple-500";

  // ── Slide-in ContentEdit ─────────────────────────────────────────────────

  const contentPanel = openContent && (
    <>
      <div
        className="fixed inset-0 bg-black/30 z-[199]"
        onClick={() => setOpenContent(false)}
      />
      <div className="fixed right-0 top-0 bottom-0 w-[65vw] z-[200] bg-white shadow-2xl flex flex-col overflow-hidden">
        <ContentEdit
          id={id}
          content={data.content}
          setOpenContent={setOpenContent}
          nodeTitle={data.label}
          nodeData={data}
          resourcesOnly={type === CustomeNodeTypes.RESOURCE}
          focusResources={focusResources}
        />
      </div>
    </>
  );

  // ── Render ────────────────────────────────────────────────────────────────

  if (type !== CustomeNodeTypes.RECTANGLE_TOPIC &&
      type !== CustomeNodeTypes.LABEL &&
      type !== CustomeNodeTypes.LABELED_GROUP &&
      type !== CustomeNodeTypes.PARAGRAPH &&
      type !== CustomeNodeTypes.RESOURCE) {
    return null;
  }

  if (props.workspaceMode) {
    const section = workspaceSection;
    const sectionOrder: RightNodePanelProps["workspaceSection"][] = ["OVERVIEW", "CONTENT", "RESOURCES", "ACTIVITIES", "APPEARANCE"];
    const activeSectionIndex = sectionOrder.indexOf(section);
    const sectionPanel = (children: React.ReactNode, contentFirst = false) => (
      <div className={contentFirst ? "h-full min-h-0 overflow-hidden" : "h-full min-h-0 overflow-y-auto p-4 sm:p-6"}>{children}</div>
    );
    const workspaceView = (id: string, children: React.ReactNode, contentFirst = false) => visitedWorkspaceSections.has(id) && (
      <motion.div key={id} data-workspace-section={id} aria-hidden={section !== id} initial={false} animate={section === id ? { opacity: 1, x: 0 } : { opacity: 0, x: sectionOrder.indexOf(id as RightNodePanelProps["workspaceSection"]) < activeSectionIndex ? -8 : 8 }} transition={{ duration: prefersReducedMotion ? 0.08 : 0.18, ease: "easeOut" }} style={{ display: section === id ? "block" : "none", height: "100%" }}>
        {sectionPanel(children, contentFirst)}
      </motion.div>
    );
    return (
      <div className="h-full min-h-0 bg-white">
        {workspaceView("OVERVIEW", <div className="mx-auto max-w-3xl space-y-6">
            <header className="border-b border-ink-200 pb-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary-700">{getNodeTypeName()}</p>
              <h3 className="mt-1 text-2xl font-bold text-ink-900">{data.label || "Untitled"}</h3>
              <p className="mt-2 text-sm text-ink-600">Manage this node in the Draft roadmap.</p>
            </header>
            <section aria-label="Quick Actions" className="space-y-3">
              <h4 className="text-sm font-semibold text-ink-800">Quick Actions</h4>
              <QuickActionsGrid onDuplicate={handleDuplicate} onDelete={handleDelete} isLocked={isLocked} onToggleLock={handleToggleLock} />
            </section>
          </div>)}
        {workspaceView("CONTENT", <ContentEdit
            id={id}
            content={data.content}
            setOpenContent={() => undefined}
            nodeTitle={data.label}
            nodeData={data}
            workspaceMode
            onWorkspaceRiskChange={props.onWorkspaceRiskChange}
          />, true)}
        {workspaceView("RESOURCES",
          <div className="mx-auto max-w-4xl space-y-4">
            <header><h3 className="text-xl font-bold text-ink-900">Learning Resources</h3><p className="mt-1 text-sm text-ink-600">Files and links attached to this node.</p></header>
            <NodeResourcesEditor nodeId={id} data={data} onWorkspaceRiskChange={props.onWorkspaceRiskChange} />
          </div>,
        )}
        {workspaceView("ACTIVITIES",
          <div className="mx-auto max-w-4xl space-y-4">
            <header><h3 className="text-xl font-bold text-ink-900">Learning Activities</h3><p className="mt-1 text-sm text-ink-600">Quizzes and other activities attached to this node.</p></header>
            {roadmapId ? <NodeActivityEditor roadmapId={roadmapId} nodeId={id} nodeTitle={data.label} onWorkspaceRiskChange={props.onWorkspaceRiskChange} onNavigate={props.onWorkspaceNavigate} /> : <p role="status">Save this roadmap before adding learning activities.</p>}
          </div>,
        )}
        {workspaceView("APPEARANCE",
          <div className="mx-auto max-w-3xl space-y-6">
            <section aria-label="Appearance" className="space-y-3">
              <h3 className="text-xl font-bold text-ink-900">Appearance</h3>
              {type === CustomeNodeTypes.RECTANGLE_TOPIC && <NodeProperties {...props} />}
              {type === CustomeNodeTypes.RESOURCE && <ResourceProperties {...props} onManageResources={() => props.onWorkspaceSectionChange?.("RESOURCES")} />}
              {(type === CustomeNodeTypes.LABEL || type === CustomeNodeTypes.LABELED_GROUP) && <LabelProperties {...props} />}
              {type === CustomeNodeTypes.PARAGRAPH && <ParagraphProperties {...props} />}
            </section>
            <section aria-label="Layer" className="space-y-3 border-t border-ink-200 pt-5">
              <h3 className="text-sm font-semibold text-ink-800">Layer</h3>
              <LayerControlsGrid onBringToFront={handleBringToFront} onSendToBack={handleSendToBack} />
            </section>
          </div>,
        )}
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-white">
      {/* Header */}
      <div className={`${headerColor} px-4 py-3 flex items-center justify-between`}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
            <IoSettingsOutline className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-white font-bold text-sm">{getNodeTypeName()}</h2>
            <p className="text-white/80 text-xs truncate max-w-[120px]" title={data.label}>
              {data.label || "Untitled"}
            </p>
          </div>
        </div>
        <button
          onClick={handleClosePanel}
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-white/20 transition-colors hover:bg-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
          type="button"
        >
          <IoClose className="w-4 h-4 text-white" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        <Section
          label="Quick Actions"
          icon={<IoSettingsOutline className="w-4 h-4 text-primary-500" />}
          open={showQuickActions}
          onToggle={() => setShowQuickActions((p) => !p)}
        >
          <p className="mb-3 text-xs leading-5 text-ink-500">
            Keep only the direct node actions and remove controls that feel unclear or low-feedback.
          </p>
          <QuickActionsGrid
            onDuplicate={handleDuplicate}
            onDelete={handleDelete}
            isLocked={isLocked}
            onToggleLock={handleToggleLock}
          />
        </Section>

        <Section
          label="Layer"
          icon={<IoLayersOutline className="w-4 h-4 text-purple-500" />}
          open={showLayerControls}
          onToggle={() => setShowLayerControls((p) => !p)}
        >
          <p className="mb-3 text-xs leading-5 text-ink-500">
            Use this when you need to change the stacking order between nodes.
          </p>
          <LayerControlsGrid
            onBringToFront={handleBringToFront}
            onSendToBack={handleSendToBack}
          />
        </Section>

        {/* Appearance */}
        <div className="bg-ink-50 rounded-xl p-3">
          <div className="flex items-center gap-2 mb-3">
            <IoColorPaletteOutline className="w-4 h-4 text-amber-500" />
            <span className="text-xs font-semibold text-ink-700 uppercase tracking-wide">Appearance</span>
          </div>
          {type === CustomeNodeTypes.RECTANGLE_TOPIC && <NodeProperties {...props} />}
          {type === CustomeNodeTypes.RESOURCE && <ResourceProperties {...props} onManageResources={() => { setFocusResources(false); setOpenContent(true); }} />}
          {(type === CustomeNodeTypes.LABEL || type === CustomeNodeTypes.LABELED_GROUP) && <LabelProperties {...props} />}
          {type === CustomeNodeTypes.PARAGRAPH && <ParagraphProperties {...props} />}
        </div>
      </div>

      {/* Edit Content button — only for Topic Node */}
      {type === CustomeNodeTypes.RECTANGLE_TOPIC && (
        <div className="p-4 border-t border-ink-200 bg-ink-50">
          <p className="mb-2 text-center text-xs text-ink-600">{(data.resources || []).length} learning resources</p>
          <button
            onClick={() => { setFocusResources(false); setOpenContent(true); }}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-ink-900 px-4 py-3 text-sm font-semibold text-ink-900 transition-all duration-200 hover:bg-ink-900 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink-900 focus-visible:ring-offset-2"
            type="button"
          >
            <FaRegEdit className="w-4 h-4" />
            Edit Content
          </button>
          <button onClick={() => { setFocusResources(true); setOpenContent(true); }} className="mt-2 w-full rounded-xl px-4 py-2 text-sm font-semibold text-primary-700 transition-colors hover:bg-primary-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500" type="button">
            Manage Resources
          </button>
        </div>
      )}

      {/* Slide-in content panel */}
      {contentPanel}
    </div>
  );
}

export default RightNodePanel;
