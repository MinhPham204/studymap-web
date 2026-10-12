import { useEffect, useRef, useState } from "react";
import { useReactFlow, type Node } from "@xyflow/react";
import { IoClose, IoSearchOutline } from "react-icons/io5";
import type { NodeData } from "../../../types/Node";

interface NodeSearchProps {
  nodes: Node[];
  onClose: () => void;
}

export function NodeSearch({ nodes, onClose }: NodeSearchProps) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const reactFlow = useReactFlow();

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const filtered = query.trim()
    ? nodes.filter((n) => {
        const label = (n.data as NodeData)?.label ?? "";
        return label.toLowerCase().includes(query.toLowerCase());
      })
    : [];

  const handleSelect = (node: Node) => {
    const width = node.measured?.width ?? 184;
    const height = node.measured?.height ?? 44;
    const cx = node.position.x + width / 2;
    const cy = node.position.y + height / 2;
    reactFlow.setCenter(cx, cy, { zoom: 1.4, duration: 400 });
    onClose();
  };

  return (
    <div className="absolute left-1/2 top-4 z-[200] -translate-x-1/2 w-[420px]">
      <div className="rounded-2xl border border-ink-200 bg-white shadow-2xl overflow-hidden">
        {/* Search input */}
        <div className="flex items-center gap-2 px-4 py-3 border-b border-ink-100">
          <IoSearchOutline className="w-5 h-5 text-ink-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Search nodes by label…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1 bg-transparent text-sm text-ink-900 placeholder-ink-400 outline-none"
          />
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-ink-100 transition-colors"
          >
            <IoClose className="w-4 h-4 text-ink-500" />
          </button>
        </div>

        {/* Results */}
        {query.trim() && (
          <div className="max-h-64 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="px-4 py-6 text-center text-sm text-ink-400">
                No nodes match &ldquo;{query}&rdquo;
              </div>
            ) : (
              <ul className="py-1.5 px-1.5 space-y-0.5">
                {filtered.map((node) => {
                  const label = (node.data as NodeData)?.label || "Untitled";
                  return (
                    <li key={node.id}>
                      <button
                        onClick={() => handleSelect(node)}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-ink-50 transition-colors text-left"
                      >
                        <span className="w-2 h-2 rounded-full bg-primary-400 shrink-0" />
                        <span className="text-sm font-medium text-ink-800 truncate">
                          {label}
                        </span>
                        <span className="ml-auto text-[10px] text-ink-400 shrink-0">
                          {Math.round(node.position.x)},{Math.round(node.position.y)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {!query.trim() && (
          <div className="px-4 py-4 text-xs text-ink-400 text-center">
            Type to search · <kbd className="rounded border border-ink-200 bg-ink-50 px-1 py-0.5 font-mono text-ink-600">Esc</kbd> to close
          </div>
        )}
      </div>
    </div>
  );
}
