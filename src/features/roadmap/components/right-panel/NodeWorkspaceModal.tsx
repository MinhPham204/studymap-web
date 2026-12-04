import { useStore } from "@xyflow/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { IoClose } from "react-icons/io5";
import type { IconType } from "react-icons";
import { FiActivity, FiChevronLeft, FiChevronRight, FiFileText, FiFolder, FiHome, FiSliders } from "react-icons/fi";
import { motion, useReducedMotion } from "framer-motion";
import { createPortal } from "react-dom";
import { useAppDispatch } from "../../../../store/hooks";
import { setSelectedComponent } from "../../../../store/slices/roadmap/editorSlice";
import type { NodeData } from "../../../../types/Node";
import { useHocuspocusContext } from "../../context/HocuspocusContext";
import RightNodePanel from "./RightNodePanel";

export type NodeWorkspaceSection = "OVERVIEW" | "CONTENT" | "RESOURCES" | "ACTIVITIES" | "APPEARANCE";

const sections: { id: NodeWorkspaceSection; label: string; icon: IconType }[] = [
  { id: "OVERVIEW", label: "Overview", icon: FiHome },
  { id: "CONTENT", label: "Content", icon: FiFileText },
  { id: "RESOURCES", label: "Resources", icon: FiFolder },
  { id: "ACTIVITIES", label: "Activities", icon: FiActivity },
  { id: "APPEARANCE", label: "Appearance", icon: FiSliders },
];

export default function NodeWorkspaceModal({
  nodeId,
  initialSection = "OVERVIEW",
  onClose,
}: {
  nodeId: string;
  initialSection?: NodeWorkspaceSection;
  onClose: (navigatingAway?: boolean) => void;
}) {
  const node = useStore((state) => state.nodes.find((item) => item.id === nodeId));
  const [section, setSection] = useState(initialSection);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [closeState, setCloseState] = useState<"idle" | "waiting" | "blocked">("idle");
  const [isExiting, setIsExiting] = useState(false);
  const [closeRisk, setCloseRisk] = useState<{ type: "task" | "form"; label: string } | null>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const closeDialogRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const closeOnceRef = useRef(false);
  const closeRiskRef = useRef(closeRisk);
  const pendingNavigationRef = useRef<(() => void) | null>(null);
  const hasFoundNodeRef = useRef(false);
  const dispatch = useAppDispatch();
  const { persistenceStatus, connectionStatus, hasPendingLocalChanges } = useHocuspocusContext();
  const prefersReducedMotion = useReducedMotion();

  const closeNow = useCallback(() => {
    if (closeOnceRef.current) return;
    closeOnceRef.current = true;
    setIsExiting(true);
  }, []);

  const finishClose = useCallback(() => {
    const navigate = pendingNavigationRef.current;
    pendingNavigationRef.current = null;
    onClose(Boolean(navigate));
    navigate?.();
  }, [onClose]);

  const requestClose = useCallback(() => {
    if (closeRiskRef.current) {
      setCloseState("blocked");
      return;
    }
    if (persistenceStatus === "saved" || !hasPendingLocalChanges) {
      closeNow();
      return;
    }
    if (persistenceStatus === "saving" && connectionStatus !== "disconnected") {
      setCloseState("waiting");
      return;
    }
    setCloseState("blocked");
  }, [closeNow, connectionStatus, hasPendingLocalChanges, persistenceStatus]);

  const handleWorkspaceRiskChange = useCallback((risk: { type: "task" | "form"; label: string } | null) => {
    closeRiskRef.current = risk;
    setCloseRisk(risk);
  }, []);

  const handleWorkspaceNavigate = useCallback((navigate: () => void) => {
    pendingNavigationRef.current = navigate;
    requestClose();
  }, [requestClose]);

  useEffect(() => {
    if (closeState !== "waiting") return;
    if (closeRiskRef.current) {
      setCloseState("blocked");
      return;
    }
    if (persistenceStatus === "saved" || !hasPendingLocalChanges) {
      closeNow();
      return;
    }
    if (persistenceStatus === "error" || connectionStatus === "disconnected") {
      setCloseState("blocked");
      return;
    }
    const timeout = window.setTimeout(() => setCloseState("blocked"), 10_000);
    return () => window.clearTimeout(timeout);
  }, [closeNow, closeRisk, closeState, connectionStatus, hasPendingLocalChanges, persistenceStatus]);

  useEffect(() => {
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButtonRef.current?.focus();
    return () => {
      if (previousFocusRef.current?.isConnected) previousFocusRef.current.focus();
    };
  }, []);

  useEffect(() => {
    if (closeState !== "idle") closeDialogRef.current?.querySelector<HTMLElement>("button:not([disabled])")?.focus();
    else closeButtonRef.current?.focus();
  }, [closeState]);

  useEffect(() => {
    if (node) {
      if (!hasFoundNodeRef.current) {
        hasFoundNodeRef.current = true;
        dispatch(setSelectedComponent({ id: nodeId, type: "NODE" }));
      }
      return;
    }
    if (hasFoundNodeRef.current) {
      dispatch(setSelectedComponent({ id: null, type: null }));
      closeNow();
      return;
    }
    const timeout = window.setTimeout(closeNow, 10_000);
    return () => window.clearTimeout(timeout);
  }, [closeNow, dispatch, node, nodeId]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (isExiting) { event.stopPropagation(); return; }
    const topDialog = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"]')).at(-1);
    if (topDialog !== dialogRef.current) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      requestClose();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ) ?? []).filter((element) => element.getAttribute("aria-hidden") !== "true" && element.offsetParent !== null);
    if (focusable.length === 0) {
      event.preventDefault();
      closeButtonRef.current?.focus();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const data = node?.data as NodeData | undefined;

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: isExiting ? 0 : 1 }}
      transition={{ duration: prefersReducedMotion ? 0.1 : 0.24, ease: "easeOut" }}
      className="fixed inset-0 z-[300] flex items-center justify-center bg-ink-950/45 p-0 backdrop-blur-[2px] sm:p-4"
      onMouseDown={(event) => {
        const dialogs = document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"]');
        if (event.target === event.currentTarget && dialogs.item(dialogs.length - 1) === dialogRef.current) requestClose();
      }}
    >
      <motion.section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="node-workspace-title"
        onKeyDownCapture={handleKeyDown}
        initial={{ opacity: 0, scale: prefersReducedMotion ? 1 : 0.96, y: prefersReducedMotion ? 0 : 10 }}
        animate={isExiting ? { opacity: 0, scale: prefersReducedMotion ? 1 : 0.97, y: prefersReducedMotion ? 0 : 8 } : { opacity: 1, scale: 1, y: 0 }}
        transition={prefersReducedMotion ? { duration: 0.1 } : { type: "spring", stiffness: 260, damping: 27, mass: 0.9 }}
        onAnimationComplete={() => { if (isExiting) finishClose(); }}
        className={`flex h-full w-full max-w-[1600px] flex-col overflow-hidden bg-white shadow-2xl xl:h-[min(94dvh,1000px)] xl:rounded-2xl xl:border xl:border-ink-200 ${isExiting ? "pointer-events-none" : ""}`}
      >
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-ink-200 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-primary-700">Node Workspace</p>
            <h2 id="node-workspace-title" className="truncate text-lg font-bold text-ink-900">{data?.label || (node ? "Untitled" : "Loading node…")}</h2>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span className="text-[10px] text-ink-500 sm:text-xs" role="status">
              {closeRisk?.type === "form" ? "Unsaved changes" : closeRisk?.type === "task" ? closeRisk.label : connectionStatus === "disconnected" ? "Connection lost" : persistenceStatus === "saved" ? "Saved" : persistenceStatus === "error" ? "Save failed" : persistenceStatus === "saving" ? "Saving" : "Checkpoint not confirmed"}
            </span>
            <button ref={closeButtonRef} type="button" onClick={requestClose} aria-label="Close node workspace" className="rounded-lg p-2 text-ink-600 transition-colors hover:bg-ink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
              <IoClose className="h-5 w-5" />
            </button>
          </div>
        </header>
        <div className="flex min-h-0 flex-1 flex-col xl:flex-row">
          <nav aria-label="Node workspace sections" className={`flex shrink-0 gap-1 overflow-x-auto border-b border-ink-200 bg-ink-50 p-2 transition-[width] duration-200 motion-reduce:transition-none xl:flex-col xl:gap-1 xl:overflow-y-auto xl:border-b-0 xl:border-r xl:py-3 ${isSidebarCollapsed ? "xl:w-16 xl:px-2" : "xl:w-52 xl:px-3"}`}>
            <button
              type="button"
              aria-label={isSidebarCollapsed ? "Expand sections sidebar" : "Collapse sections sidebar"}
              aria-expanded={!isSidebarCollapsed}
              title={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => setIsSidebarCollapsed((collapsed) => !collapsed)}
              className="mx-0 mb-2 hidden h-9 w-9 shrink-0 items-center justify-center self-end rounded-lg text-ink-600 transition-colors hover:bg-white hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 xl:flex"
            >
              {isSidebarCollapsed ? <FiChevronRight aria-hidden="true" /> : <FiChevronLeft aria-hidden="true" />}
            </button>
            <div className="flex min-w-0 gap-1 xl:flex-col">
              {sections.map((item) => {
                const SectionIcon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={section === item.id ? "page" : undefined}
                    title={isSidebarCollapsed ? item.label : undefined}
                    onClick={() => setSection(item.id)}
                    className={`relative flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 xl:w-full ${isSidebarCollapsed ? "xl:justify-center xl:px-2" : ""} ${section === item.id ? "text-primary-800" : "text-ink-600 hover:text-ink-900"}`}
                  >
                    {section === item.id && <motion.span layoutId="node-workspace-nav-indicator" className="absolute inset-0 rounded-lg bg-white shadow-sm" transition={prefersReducedMotion ? { duration: 0.08 } : { type: "spring", stiffness: 380, damping: 32 }} />}
                    <SectionIcon aria-hidden="true" className="relative z-[1] hidden h-4 w-4 shrink-0 xl:block" />
                    <span className={`relative z-[1] ${isSidebarCollapsed ? "xl:sr-only" : ""}`}>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
          <main className="min-h-0 min-w-0 flex-1 overflow-hidden">
            {node ? <RightNodePanel
              id={node.id}
              data={node.data as never}
              position={node.position}
              measured={node.measured}
              style={node.style}
              type={node.type ?? "default"}
              workspaceMode
              workspaceSection={section}
              onWorkspaceSectionChange={setSection}
              onWorkspaceRiskChange={handleWorkspaceRiskChange}
              onWorkspaceNavigate={handleWorkspaceNavigate}
            /> : <div role="status" className="flex h-full items-center justify-center text-sm text-ink-500">Restoring node from the Draft session…</div>}
          </main>
        </div>
        {closeState !== "idle" && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-ink-950/35 p-4" role="presentation">
            <section ref={closeDialogRef} role="alertdialog" aria-modal="true" aria-labelledby="workspace-close-title" tabIndex={-1} onKeyDownCapture={(event) => {
              if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); if (closeState === "blocked") setCloseState("idle"); return; }
              if (event.key !== "Tab") return;
              const controls = Array.from(closeDialogRef.current?.querySelectorAll<HTMLElement>("button:not([disabled])") ?? []);
              if (!controls.length) { event.preventDefault(); return; }
              const first = controls[0]; const last = controls[controls.length - 1];
              if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
              else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
            }} className="w-full max-w-md rounded-2xl border border-ink-200 bg-white p-5 shadow-2xl">
              <h3 id="workspace-close-title" className="text-lg font-bold text-ink-900">{closeState === "waiting" ? "Finishing save" : "Changes may not be saved"}</h3>
              <p className="mt-2 text-sm leading-6 text-ink-600">
                {closeState === "waiting"
                  ? "Waiting for the Draft checkpoint to confirm the current node changes. The workspace will close when that confirmation arrives."
                  : closeRisk
                    ? `${closeRisk.label} is still active or has unsaved input. Keep editing, or leave only if you accept that the task may stop or its form data may be discarded.${persistenceStatus !== "saved" ? " Draft changes also lack a confirmed checkpoint." : ""}`
                    : persistenceStatus === "error" || connectionStatus === "disconnected"
                    ? "The current Draft checkpoint is not confirmed. Keep editing until the connection or save status recovers, or leave with the risk that pending changes may be lost."
                    : "The Draft save did not finish within 10 seconds. Keep editing, or leave with the risk that pending changes may be lost."}
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button type="button" onClick={() => { pendingNavigationRef.current = null; setCloseState("idle"); }} disabled={closeState === "waiting"} className="rounded-lg border border-ink-300 px-3 py-2 text-sm font-semibold text-ink-700 hover:bg-ink-50 disabled:opacity-50">Keep editing</button>
                {closeState === "blocked" && <button type="button" onClick={closeNow} className="rounded-lg bg-red-700 px-3 py-2 text-sm font-semibold text-white hover:bg-red-800">Leave anyway</button>}
              </div>
            </section>
          </div>
        )}
      </motion.section>
    </motion.div>,
    document.body,
  );
}
