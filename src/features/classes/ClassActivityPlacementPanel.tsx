import { useEffect, useState } from "react";
import { AssignmentService } from "../../service/assignment.service";
import { QuizService } from "../../service/quiz.service";
import { RoadmapService } from "../../service/roadmap.service";
import { classroomService, classError, type ClassActivityPlacement } from "./class.service";
import { CreateQuizModal } from "../roadmap/components/quizz/CreateQuizModal";
import AssignmentForm from "../assignment/components/AssignmentForm";
import type { QuizFormData } from "../../types/dto/quiz";
import type { AssignmentFormData } from "../../types/dto/assignment";

type Props = { classId: string; allocationId: string; roadmapId: string };

export default function ClassActivityPlacementPanel({ classId, allocationId, roadmapId }: Props) {
  const [placements, setPlacements] = useState<ClassActivityPlacement[]>([]);
  const [assets, setAssets] = useState<Array<{ id: string; title: string; type: "QUIZ" | "ASSIGNMENT" }>>([]);
  const [nodes, setNodes] = useState<Array<{ id: string; label: string }>>([]);
  const [scope, setScope] = useState<"ROADMAP" | "NODE">("ROADMAP");
  const [nodeId, setNodeId] = useState("");
  const [assetKey, setAssetKey] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [createKind, setCreateKind] = useState<"QUIZ" | "ASSIGNMENT" | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      classroomService.placements(classId, allocationId),
      RoadmapService.getCurrentPublishedRoadmap(roadmapId),
      QuizService.getQuizzes({ page: 0, size: 100 }),
      AssignmentService.getTeacherWorkspace({ page: 1, size: 100 }),
    ]).then(([rows, published, quizzes, assignments]) => {
      if (!active) return;
      setPlacements(rows);
      setNodes((published.result.nodes ?? []).map((node) => ({ id: node.nodeId, label: node.label ?? node.nodeId })));
      const options = [
        ...(quizzes.result?.data ?? []).map((quiz) => ({ id: quiz.id, title: quiz.title, type: "QUIZ" as const })),
        ...(assignments.result?.data ?? []).map((assignment) => ({ id: assignment.id, title: assignment.title, type: "ASSIGNMENT" as const })),
      ];
      setAssets(options);
      setAssetKey((current) => current || (options[0] ? `${options[0].type}:${options[0].id}` : ""));
    }).catch((e: unknown) => { if (active) setError(classError(e)); });
    return () => { active = false; };
  }, [classId, allocationId, roadmapId]);

  async function addPlacement() {
    const asset = assets.find((item) => `${item.type}:${item.id}` === assetKey);
    if (!asset || (scope === "NODE" && !nodeId) || busy) return;
    setBusy(true); setError("");
    try {
      const created = await classroomService.addPlacement(classId, allocationId, {
        scope, nodeId: scope === "NODE" ? nodeId : null, assetType: asset.type, assetId: asset.id,
        position: placements.filter((item) => item.scope === scope && item.nodeId === (scope === "NODE" ? nodeId : null)).length,
      });
      setPlacements((current) => [...current, created]);
    } catch (e) { setError(classError(e)); }
    finally { setBusy(false); }
  }

  async function createQuizAtLocation(data: QuizFormData) {
    setBusy(true); setError("");
    try {
      const created = await QuizService.createQuiz({ ...data, roadmapId, nodeId: scope === "NODE" ? nodeId : undefined });
      if (!created.result?.id) throw new Error("Quiz was created but its ID was not returned; refresh the library before adding it.");
      await QuizService.toggleVisibility(created.result.id, true);
      const placement = await classroomService.addPlacement(classId, allocationId, {
        scope, nodeId: scope === "NODE" ? nodeId : null, assetType: "QUIZ", assetId: created.result.id,
        position: placements.length,
      });
      setAssets((current) => [...current, { id: created.result!.id, title: created.result!.title, type: "QUIZ" }]);
      setPlacements((current) => [...current, placement]); setCreateKind(null);
    } catch (e) { setError(classError(e)); }
    finally { setBusy(false); }
  }

  async function createAssignmentAtLocation(data: AssignmentFormData) {
    setBusy(true); setError("");
    try {
      const created = await AssignmentService.createAssignment(roadmapId, { ...data, allocationId: undefined });
      if (!created.result?.id) throw new Error("Assignment was created but its ID was not returned; refresh the library before adding it.");
      const placement = await classroomService.addPlacement(classId, allocationId, {
        scope, nodeId: scope === "NODE" ? nodeId : null, assetType: "ASSIGNMENT", assetId: created.result.id,
        position: placements.length,
      });
      setAssets((current) => [...current, { id: created.result!.id, title: created.result!.title, type: "ASSIGNMENT" }]);
      setPlacements((current) => [...current, placement]); setCreateKind(null);
    } catch (e) { setError(classError(e)); }
    finally { setBusy(false); }
  }

  return <section aria-label="Class-only learning activities" className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/50 p-4">
    <div><h3 className="font-semibold">Activities for this class only</h3><p className="text-sm text-gray-700">These placements belong to this allocation and do not change the shared Published roadmap or its Draft.</p></div>
    <div className="flex flex-wrap gap-2">
      <label className="sr-only" htmlFor={`activity-scope-${allocationId}`}>Placement location</label>
      <select id={`activity-scope-${allocationId}`} value={scope} onChange={(event) => setScope(event.target.value as "ROADMAP" | "NODE")} className="rounded-lg border bg-white p-2">
        <option value="ROADMAP">Roadmap level</option><option value="NODE">Node</option>
      </select>
      {scope === "NODE" && <><label className="sr-only" htmlFor={`activity-node-${allocationId}`}>Published node</label><select id={`activity-node-${allocationId}`} value={nodeId} onChange={(event) => setNodeId(event.target.value)} className="rounded-lg border bg-white p-2"><option value="">Select a Published node</option>{nodes.map((node) => <option key={node.id} value={node.id}>{node.label}</option>)}</select></>}
      <label className="sr-only" htmlFor={`activity-asset-${allocationId}`}>Quiz or Assignment</label>
      <select id={`activity-asset-${allocationId}`} value={assetKey} onChange={(event) => setAssetKey(event.target.value)} className="min-w-56 rounded-lg border bg-white p-2"><option value="">Select from your library</option>{assets.map((asset) => <option key={`${asset.type}:${asset.id}`} value={`${asset.type}:${asset.id}`}>{asset.type === "QUIZ" ? "Quiz" : "Assignment"}: {asset.title}</option>)}</select>
      <button type="button" onClick={addPlacement} disabled={busy || !assetKey || (scope === "NODE" && !nodeId)} className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Adding…" : "Add for this class"}</button>
      <button type="button" onClick={() => setCreateKind("QUIZ")} disabled={busy || (scope === "NODE" && !nodeId)} className="rounded-lg border border-blue-300 bg-white px-3 py-2 text-sm font-semibold text-blue-700 disabled:opacity-50">Create Quiz here</button>
      <button type="button" onClick={() => setCreateKind("ASSIGNMENT")} disabled={busy || (scope === "NODE" && !nodeId)} className="rounded-lg border border-blue-300 bg-white px-3 py-2 text-sm font-semibold text-blue-700 disabled:opacity-50">Create Assignment here</button>
    </div>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {!assets.length && <p className="text-sm text-gray-700">Create or add a Quiz/Assignment to your library first.</p>}
    {placements.length > 0 && <ul className="space-y-1 text-sm">{placements.map((placement) => {
      const asset = assets.find((item) => item.id === placement.assetId && item.type === placement.assetType);
      const node = nodes.find((item) => item.id === placement.nodeId);
      return <li key={placement.id} className="rounded-lg bg-white px-3 py-2"><span className="font-medium">{asset?.title ?? `${placement.assetType} ${placement.assetId}`}</span><span className="ml-2 text-gray-700">Class-only · {placement.scope === "NODE" ? node?.label ?? "Published node" : "Roadmap"}</span></li>;
    })}</ul>}
    <CreateQuizModal isOpen={createKind === "QUIZ"} onClose={() => setCreateKind(null)} onCreate={createQuizAtLocation} isCreating={busy} contextLabel="class" />
    {createKind === "ASSIGNMENT" && <div role="dialog" aria-label="Create assignment for this class" className="rounded-xl border bg-white p-4"><h4 className="mb-3 font-semibold">Create Assignment here</h4><AssignmentForm onSubmit={createAssignmentAtLocation} onCancel={() => setCreateKind(null)} /></div>}
  </section>;
}
