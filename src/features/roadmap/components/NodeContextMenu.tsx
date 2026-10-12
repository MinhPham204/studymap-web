import { useEffect, useRef } from "react";
import {
  HiOutlineDuplicate,
} from "react-icons/hi";
import {
  MdOutlineFlipToFront,
  MdOutlineFlipToBack,
  MdContentCopy,
} from "react-icons/md";
import { FaRegTrashAlt, FaLock, FaUnlock, FaRegEdit } from "react-icons/fa";
import { CustomeNodeTypes } from "../../../constants/roadmap-config";

interface NodeContextMenuProps {
  nodeId: string;
  nodeType: string;
  nodeLabel: string;
  isLocked: boolean;
  screenPosition: { x: number; y: number };
  onClose: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onToggleLock: () => void;
  onBringToFront: () => void;
  onSendToBack: () => void;
  onEditContent?: () => void;
}

export function NodeContextMenu({
  nodeType,
  nodeLabel,
  isLocked,
  screenPosition,
  onClose,
  onDuplicate,
  onDelete,
  onToggleLock,
  onBringToFront,
  onSendToBack,
  onEditContent,
}: NodeContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  // Adjust position so menu stays within viewport
  const menuStyle: React.CSSProperties = {
    position: "fixed",
    left: Math.min(screenPosition.x, window.innerWidth - 200),
    top: Math.min(screenPosition.y, window.innerHeight - 280),
    zIndex: 9999,
  };

  const itemClass =
    "flex items-center gap-2.5 w-full px-3 py-2 text-sm text-ink-700 hover:bg-ink-50 rounded-lg transition-colors cursor-pointer text-left";
  const dangerClass =
    "flex items-center gap-2.5 w-full px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer text-left";

  const action = (fn: () => void) => () => { fn(); onClose(); };

  return (
    <div
      ref={menuRef}
      style={menuStyle}
      className="w-48 rounded-xl border border-ink-200 bg-white shadow-2xl py-1.5 overflow-hidden"
    >
      {/* Node label header */}
      <div className="px-3 py-1.5 mb-1 border-b border-ink-100">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">
          {nodeType === CustomeNodeTypes.RECTANGLE_TOPIC ? "Topic" :
           nodeType === CustomeNodeTypes.LABEL || nodeType === CustomeNodeTypes.LABELED_GROUP ? "Label" :
           nodeType === CustomeNodeTypes.PARAGRAPH ? "Paragraph" : "Resource"}
        </p>
        <p className="text-xs font-medium text-ink-700 truncate mt-0.5">{nodeLabel || "Untitled"}</p>
      </div>

      <div className="px-1.5 space-y-0.5">
        {nodeType === CustomeNodeTypes.RECTANGLE_TOPIC && onEditContent && (
          <button onClick={action(onEditContent)} className={itemClass}>
            <FaRegEdit className="w-3.5 h-3.5 text-primary-500" />
            Edit Content
          </button>
        )}

        <button onClick={action(onDuplicate)} className={itemClass}>
          <HiOutlineDuplicate className="w-4 h-4 text-ink-500" />
          Duplicate
          <span className="ml-auto text-[10px] text-ink-400">Ctrl+D</span>
        </button>

        <button onClick={action(() => { const copied = {}; localStorage.setItem("copiedNode", JSON.stringify(copied)); })} className={itemClass}>
          <MdContentCopy className="w-4 h-4 text-ink-500" />
          Copy
          <span className="ml-auto text-[10px] text-ink-400">Ctrl+C</span>
        </button>

        <button onClick={action(onToggleLock)} className={itemClass}>
          {isLocked ? (
            <><FaUnlock className="w-3.5 h-3.5 text-orange-500" />Unlock</>
          ) : (
            <><FaLock className="w-3.5 h-3.5 text-ink-500" />Lock</>
          )}
        </button>

        <div className="my-1 border-t border-ink-100" />

        <button onClick={action(onBringToFront)} className={itemClass}>
          <MdOutlineFlipToFront className="w-4 h-4 text-purple-500" />
          Bring to Front
        </button>

        <button onClick={action(onSendToBack)} className={itemClass}>
          <MdOutlineFlipToBack className="w-4 h-4 text-purple-500" />
          Send to Back
        </button>

        <div className="my-1 border-t border-ink-100" />

        <button onClick={action(onDelete)} className={dangerClass}>
          <FaRegTrashAlt className="w-3.5 h-3.5" />
          Delete
          <span className="ml-auto text-[10px] text-red-400">Del</span>
        </button>
      </div>
    </div>
  );
}
