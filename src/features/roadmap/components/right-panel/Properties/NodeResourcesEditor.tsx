import { useEffect, useState } from "react";
import { FaExternalLinkAlt, FaFilePdf, FaTrash } from "react-icons/fa";
import { toast } from "react-toastify";
import type { NodeData, Resource } from "../../../../../types/Node";
import { useUpdateNode } from "../../../hooks/useUpdateNode";
import { useAppSelector } from "../../../../../store/hooks";
import AddResourceModal, { type ResourceResult } from "./components/AddResource";
import { uploadRoadmapAsset } from "../../../utils/roadmap-upload";
import { getResourceHref } from "../../nodes/resource-link";

export default function NodeResourcesEditor({
  nodeId,
  data,
  onWorkspaceRiskChange,
}: {
  nodeId: string;
  data: NodeData;
  onWorkspaceRiskChange?: (risk: { type: "task" | "form"; label: string } | null) => void;
}) {
  const updateNode = useUpdateNode();
  const roadmapId = useAppSelector((state) => state.roadmap.editor.roadmapId);
  const [openAdd, setOpenAdd] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const resources = (data.resources || []) as Resource[];

  useEffect(() => {
    onWorkspaceRiskChange?.(isUploading ? { type: "task", label: "Resource upload" } : openAdd ? { type: "form", label: "Add resource form" } : null);
    return () => onWorkspaceRiskChange?.(null);
  }, [isUploading, onWorkspaceRiskChange, openAdd]);

  const patchResource = (index: number, patch: Partial<Resource>) => {
    updateNode(nodeId, (node) => ({
      ...node,
      data: {
        ...node.data,
        resources: ((node.data.resources || []) as Resource[]).map((resource, current) =>
          current === index ? { ...resource, ...patch } : resource,
        ),
      },
    }));
  };

  const moveResource = (index: number, direction: -1 | 1) => {
    updateNode(nodeId, (node) => {
      const next = [...((node.data.resources || []) as Resource[])];
      const target = index + direction;
      if (target < 0 || target >= next.length) return node;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...node, data: { ...node.data, resources: next.map((item, order) => ({ ...item, order })) } };
    });
  };

  const removeResource = (index: number) => {
    updateNode(nodeId, (node) => ({
      ...node,
      data: { ...node.data, resources: ((node.data.resources || []) as Resource[]).filter((_, current) => current !== index).map((item, order) => ({ ...item, order })) },
    }));
  };

  const addResource = async (result: ResourceResult) => {
    if (!result.file && !result.url) return;
    const toastId = result.file ? toast.loading("Uploading node resource...") : undefined;
    try {
      if (result.file) {
        setIsUploading(true);
      }
      const uploaded = result.file
        ? await uploadRoadmapAsset(result.file, undefined, roadmapId ?? undefined, "NODE_RESOURCE")
        : undefined;
      updateNode(nodeId, (node) => {
        const current = (node.data.resources || []) as Resource[];
        const resource: Resource = {
          resourceId: crypto.randomUUID(),
          ...(uploaded ? { fileId: uploaded.fileId } : {}),
          title: result.title,
          url: uploaded?.url ?? result.url,
          kind: result.url ? "REFERENCE" : result.kind,
          purpose: result.purpose,
          required: result.required,
          order: current.length,
        };
        return { ...node, data: { ...node.data, resources: [...current, resource] } };
      });
      if (toastId) toast.update(toastId, { render: "Node resource uploaded successfully.", type: "success", isLoading: false, autoClose: 2000 });
      else toast.success("External resource added.");
      setOpenAdd(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Node resource upload failed.";
      if (toastId) toast.update(toastId, { render: message, type: "error", isLoading: false, autoClose: 3000 });
      else toast.error(message);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <section className="space-y-3">
      <p className="text-xs leading-5 text-ink-600">Changes sync to Draft automatically. Learners see them after you publish.</p>
      {resources.length ? <ul className="space-y-2">{resources.map((resource, index) => {
        const href = getResourceHref(resource);
        return <li key={resource.resourceId || `${resource.fileId || resource.url}-${index}`} className="flex items-start gap-2 rounded-xl border border-ink-200 bg-white p-3 transition-colors hover:border-primary-300">
          <FaFilePdf className="mt-1 shrink-0 text-primary-600" />
          <div className="min-w-0 flex-1 space-y-2">
            <input aria-label={`Resource ${index + 1} title`} value={resource.title} onChange={(event) => patchResource(index, { title: event.target.value })} className="w-full rounded-md border border-ink-200 px-2 py-1 text-sm text-ink-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500" />
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-600">
              <label className="flex items-center gap-1">Type
                <select aria-label={`Resource ${index + 1} type`} value={resource.kind || "REFERENCE"} onChange={(event) => patchResource(index, { kind: event.target.value })} className="rounded border border-ink-200 bg-white px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
                  {["PDF", "DOCX", "IMAGE", "VIDEO", "REFERENCE"].map((kind) => <option key={kind} value={kind}>{kind}</option>)}
                </select>
              </label>
              <label className="flex items-center gap-1">Purpose
                <select aria-label={`Resource ${index + 1} purpose`} value={resource.purpose || "REFERENCE"} onChange={(event) => patchResource(index, { purpose: event.target.value })} className="rounded border border-ink-200 bg-white px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
                  {["LESSON", "PRACTICE", "REFERENCE"].map((purpose) => <option key={purpose} value={purpose}>{purpose}</option>)}
                </select>
              </label>
              <label className="flex items-center gap-1"><input type="checkbox" checked={Boolean(resource.required)} onChange={(event) => patchResource(index, { required: event.target.checked })} />Required</label>
              <button type="button" disabled={index === 0} onClick={() => moveResource(index, -1)} className="rounded px-2 py-1 hover:bg-ink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:opacity-40" aria-label={`Move ${resource.title} up`}>↑</button>
              <button type="button" disabled={index === resources.length - 1} onClick={() => moveResource(index, 1)} className="rounded px-2 py-1 hover:bg-ink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:opacity-40" aria-label={`Move ${resource.title} down`}>↓</button>
              {href && <a href={href} target="_blank" rel="noreferrer" className="rounded p-2 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500" aria-label={`Open ${resource.title}`}><FaExternalLinkAlt /></a>}
              <button type="button" onClick={() => removeResource(index)} className="rounded p-2 text-red-600 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500" aria-label={`Remove ${resource.title}`}><FaTrash /></button>
            </div>
          </div>
        </li>;
      })}</ul> : <div className="rounded-xl border-2 border-dashed border-ink-200 bg-ink-50 px-4 py-6 text-center text-sm text-ink-500">No learning resources on this node yet.</div>}
      <button type="button" onClick={() => setOpenAdd(true)} className="flex w-full items-center justify-center gap-2 rounded-xl bg-ink-900 px-4 py-3 font-medium text-white transition-colors hover:bg-ink-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">Add Resource</button>
      <AddResourceModal open={openAdd} onClose={() => !isUploading && setOpenAdd(false)} onSubmit={addResource} accept=".pdf,.doc,.docx,image/*,video/*" initialTitle="" heading="Add Node Resource" subheading="Upload a file or add an external link to this node" allowExternalUrl isUploading={isUploading} />
    </section>
  );
}
