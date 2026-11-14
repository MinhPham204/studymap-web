import { useEffect, useMemo, useRef, useState } from "react";
import { HiOutlineDocumentText } from "react-icons/hi";
import { IoCloseSharp } from "react-icons/io5";
import type { NodeResponse } from "../../../../types/dto/roadmap.dto";
import { getResourceHref, isResourcePreviewable } from "../nodes/resource-link";

type RoadmapResourcesPanelProps = {
  nodes: NodeResponse[];
  onNavigateToNode: (nodeId: string) => void;
  onClose?: () => void;
  className?: string;
};

/** Read-only catalogue projected from the current Published graph. */
export default function RoadmapResourcesPanel({ nodes, onNavigateToNode, onClose, className = "" }: RoadmapResourcesPanelProps) {
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => { searchRef.current?.focus(); }, []);

  const groups = useMemo(() => nodes.map((node) => ({
    nodeId: node.nodeId,
    label: node.label?.trim() || "Untitled node",
    resources: [...(node.resources || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
  })).filter((group) => group.resources.length > 0), [nodes]);
  const filteredGroups = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return groups;
    return groups.map((group) => ({
      ...group,
      resources: group.resources.filter((resource) => `${resource.title} ${resource.kind || ""} ${resource.purpose || ""}`.toLocaleLowerCase().includes(query)),
    })).filter((group) => group.label.toLocaleLowerCase().includes(query) || group.resources.length > 0);
  }, [groups, search]);
  const totalResources = groups.reduce((total, group) => total + group.resources.length, 0);
  const visibleResources = filteredGroups.reduce((total, group) => total + group.resources.length, 0);

  return (
    <section role="dialog" aria-modal="true" aria-labelledby="roadmap-resources-title" onKeyDown={(event) => {
      if (event.key === "Escape") { event.preventDefault(); onClose?.(); return; }
      if (event.key !== "Tab") return;
      const focusable = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), a[href]'));
      if (!focusable.length) return;
      if (event.shiftKey && document.activeElement === focusable[0]) { event.preventDefault(); focusable[focusable.length - 1].focus(); }
      else if (!event.shiftKey && document.activeElement === focusable[focusable.length - 1]) { event.preventDefault(); focusable[0].focus(); }
    }} className={`mx-auto w-full max-w-4xl overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-2xl ${className}`}>
      <header className="flex items-start justify-between gap-4 border-b border-ink-200 bg-ink-50 px-5 py-4 sm:px-7">
        <div className="flex items-start gap-3">
          <span className="rounded-xl bg-primary-100 p-2 text-primary-700"><HiOutlineDocumentText className="h-5 w-5" /></span>
          <div>
            <div className="flex flex-wrap items-center gap-2"><h2 id="roadmap-resources-title" className="text-lg font-bold text-ink-900">Roadmap resources</h2><span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-700">Published</span></div>
            <p className="mt-1 text-sm text-ink-600">Browse resources attached to roadmap nodes.</p>
            <p className="mt-2 text-xs font-medium text-ink-500">{totalResources} resources · {groups.length} nodes</p>
          </div>
        </div>
        <button type="button" onClick={onClose} aria-label="Close roadmap resources" className="shrink-0 rounded-lg p-2 text-ink-500 transition-colors hover:bg-ink-200 hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"><IoCloseSharp className="h-5 w-5" /></button>
      </header>
      <div className="max-h-[min(78vh,760px)] space-y-4 overflow-y-auto p-4 sm:p-6">
        <label className="block"><span className="mb-1 block text-sm font-semibold text-ink-800">Find a resource or node</span><input ref={searchRef} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search titles, types, purposes, nodes..." className="w-full rounded-xl border border-ink-300 bg-white px-4 py-3 text-sm text-ink-900 placeholder:text-ink-400 transition-colors hover:border-primary-300 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20" /></label>
        <p aria-live="polite" className="text-xs text-ink-500">Showing {visibleResources} of {totalResources} resources</p>
        {groups.length === 0 ? <div className="rounded-xl border border-dashed border-ink-300 bg-ink-50 px-5 py-10 text-center"><HiOutlineDocumentText className="mx-auto h-8 w-8 text-ink-400"/><p className="mt-2 font-semibold text-ink-800">No published resources</p><p className="mt-1 text-sm text-ink-600">Published learning resources will appear here, grouped by node.</p></div>
          : filteredGroups.length === 0 ? <div className="rounded-xl border border-dashed border-ink-300 bg-ink-50 px-5 py-8 text-center text-sm text-ink-600">No resources or nodes match “{search}”.</div>
          : <div className="space-y-3">{filteredGroups.map((group) => <section key={group.nodeId} className="overflow-hidden rounded-xl border border-ink-200 bg-white">
            <header className="flex flex-wrap items-center justify-between gap-3 bg-ink-50 px-4 py-3">
              <div><h3 className="font-bold text-ink-900">{group.label}</h3><p className="text-xs text-ink-500">{group.resources.length} {group.resources.length === 1 ? "resource" : "resources"}</p></div>
              <button type="button" onClick={() => onNavigateToNode(group.nodeId)} className="rounded-lg border border-primary-200 bg-white px-3 py-2 text-sm font-semibold text-primary-700 transition-colors hover:border-primary-400 hover:bg-primary-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">Open node</button>
            </header>
            <ul className="divide-y divide-ink-100">{group.resources.map((resource, index) => {
              const href = getResourceHref(resource);
              const external = !resource.fileId && Boolean(href);
              const download = Boolean(resource.fileId && !isResourcePreviewable(resource));
              return <li key={resource.resourceId || `${resource.fileId || resource.url || resource.title}-${index}`} className="flex flex-col gap-3 px-4 py-3 transition-colors hover:bg-primary-50/50 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-3"><span className="mt-0.5 rounded-lg bg-primary-50 px-2 py-1 text-xs font-bold text-primary-700">{resource.kind || "FILE"}</span><div className="min-w-0"><p className="break-words font-semibold text-ink-900">{resource.title}</p><div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-600"><span>{resource.purpose || "Reference"}</span><span aria-hidden="true">·</span><span className={resource.required ? "font-semibold text-amber-700" : "text-ink-500"}>{resource.required ? "Required" : "Reference"}</span><span aria-hidden="true">·</span><span>#{(resource.order ?? index) + 1}</span></div>{resource.fileId && !isResourcePreviewable(resource) && <p className="mt-1 text-xs text-ink-500">Inline preview unavailable; download the file.</p>}</div></div>
                {href ? <a href={href} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-primary-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2">{download ? "Download" : external ? "Open link" : "Preview"}<span aria-hidden="true">↗</span></a> : <span className="text-sm text-amber-700">Resource link unavailable</span>}
              </li>;
            })}</ul>
          </section>)}</div>}
      </div>
    </section>
  );
}
