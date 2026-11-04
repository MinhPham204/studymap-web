import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

export default function CreationDialog({ title, onClose, wide = false, className = "", children }: {
  title: string; onClose: () => void; wide?: boolean; className?: string; children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    root.current?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close.current(); }
      if (event.key !== "Tab") return;
      const focusable = Array.from(root.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href], [tabindex="0"]') ?? []);
      const first = focusable[0]; const last = focusable.at(-1);
      if (!first) { event.preventDefault(); root.current?.focus(); }
      else if (event.shiftKey && (document.activeElement === first || document.activeElement === root.current)) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || document.activeElement === root.current)) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", keydown, true);
    return () => { document.removeEventListener("keydown", keydown, true); document.body.style.overflow = previousOverflow; previous?.focus(); };
  }, []);
  return createPortal(<div className="fixed inset-0 z-[400] flex items-center justify-center bg-black/40 p-4">
    <div ref={root} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}
      className={`max-h-[90dvh] w-full overflow-y-auto rounded-2xl bg-[var(--surface)] text-[var(--foreground)] shadow-2xl ${wide ? "max-w-5xl" : "max-w-md"} ${className}`}>
      {children}
    </div>
  </div>, document.body);
}
