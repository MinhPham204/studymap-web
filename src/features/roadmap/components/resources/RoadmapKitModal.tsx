import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { createPortal } from "react-dom";
import RoadmapKitPanel from "./RoadmapKitPanel";

export default function RoadmapKitModal({
  roadmapId,
  roadmapName,
  onClose,
}: {
  roadmapId: string;
  roadmapName?: string;
  onClose: () => void;
}) {
  const [isExiting, setIsExiting] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const closingRef = useRef(false);
  const close = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    setIsExiting(true);
  };

  useEffect(() => {
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const firstControl = dialogRef.current?.querySelector<HTMLElement>("button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex='-1'])");
    firstControl?.focus();
    return () => {
      if (previousFocusRef.current?.isConnected) previousFocusRef.current.focus();
    };
  }, []);

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const dialogs = document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"]');
    if (dialogs.item(dialogs.length - 1) !== dialogRef.current) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (event.key !== "Tab") return;
    const controls = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ) ?? []).filter((element) => element.offsetParent !== null);
    if (!controls.length) {
      event.preventDefault();
      return;
    }
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: isExiting ? 0 : 1 }} transition={{ duration: prefersReducedMotion ? 0.1 : 0.24, ease: "easeOut" }} className="fixed inset-0 z-[300] flex items-center justify-center bg-ink-950/45 p-0 backdrop-blur-[2px] sm:p-4" onMouseDown={(event) => { if (!isExiting && event.target === event.currentTarget) close(); }}>
      <motion.div id="roadmap-kit-modal" ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="roadmap-kit-title" onKeyDownCapture={onKeyDown} initial={{ opacity: 0, scale: prefersReducedMotion ? 1 : 0.96, y: prefersReducedMotion ? 0 : 10 }} animate={isExiting ? { opacity: 0, scale: prefersReducedMotion ? 1 : 0.97, y: prefersReducedMotion ? 0 : 8 } : { opacity: 1, scale: 1, y: 0 }} transition={prefersReducedMotion ? { duration: 0.1 } : { type: "spring", stiffness: 260, damping: 27, mass: 0.9 }} onAnimationComplete={() => { if (isExiting) onClose(); }} className={`h-full w-full max-w-6xl overflow-hidden xl:h-[min(88dvh,840px)] xl:rounded-2xl ${isExiting ? "pointer-events-none" : ""}`}>
        <RoadmapKitPanel roadmapId={roadmapId} roadmapName={roadmapName} onClose={close} />
      </motion.div>
    </motion.div>,
    document.body,
  );
}
