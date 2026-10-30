import { useState } from "react";
import DOMPurify from "dompurify";
import AllocationLearning from "../classes/AllocationLearning";
import { ResourceReader } from "../classes/StudyPanel";
import type { StudyActivity } from "../classes/study.service";
import { useAssignedRoadmap } from "./assigned-roadmap";

export default function AssignedNodeLearning({ nodeId, quizzesOnly = false }: { nodeId: string; quizzesOnly?: boolean }) {
  const context = useAssignedRoadmap();
  const [readerKey, setReaderKey] = useState<string | null>();
  const [error, setError] = useState("");
  if (!context) return null;
  const { allocation, plan, progress, owner, refresh } = context;
  const node = allocation.nodes.find(n => n.nodeId === nodeId);
  const resources = plan.activities.filter(a => a.nodeId === nodeId && ["DOCUMENT", "VIDEO"].includes(a.kind));
  const reader: StudyActivity | undefined = readerKey === null ? undefined : resources.find(a => a.key === readerKey) ?? resources.find(a => a.key === `LESSON:${nodeId}`);
  const contents = allocation.contents.map(c => ({ ...c, nodeId: plan.activities.find(a => a.key === `${c.kind}:${c.contentId}`)?.nodeId ?? c.nodeId }))
    .filter(c => c.nodeId === nodeId);
  const state = progress?.nodes.find(n => n.nodeId === nodeId);
  if (quizzesOnly) return <AllocationLearning allocation={{ ...allocation, contents: contents.filter(c => c.kind === "QUIZ") }} owner={owner} />;
  return <div className="space-y-4">
    {error && <p role="alert">{error}</p>}
    <p>Hạn bài học: {allocation.schedule.nodeDeadlines[nodeId] ? new Date(allocation.schedule.nodeDeadlines[nodeId]).toLocaleString() : allocation.schedule.deadline ? new Date(allocation.schedule.deadline).toLocaleString() : "Không có"}</p>
    {state && <p>Tiến độ: {state.completed ? "Đã hoàn thành" : "Chưa hoàn thành"} · {state.missing.length} hoạt động bắt buộc còn thiếu</p>}
    {!plan.configured && <p>Giáo viên chưa cấu hình yêu cầu học cho lần giao này.</p>}
    {owner || !plan.configured || !reader
      ? <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(node?.content ?? "", { FORBID_TAGS: ["video", "iframe"] }) }} />
      : <ResourceReader key={`${allocation.allocationId}:${allocation.versionId}:${reader.key}`} allocation={allocation} activity={reader} onClose={() => { setReaderKey(null); void refresh().catch(e => setError(String(e))); }} />}
    {!owner && plan.configured && resources.map(a => <button key={a.key} onClick={() => setReaderKey(a.key)} className="mr-2 rounded border p-2">{a.kind === "VIDEO" ? "Xem video" : "Đọc"}: {a.title}</button>)}
    <AllocationLearning allocation={{ ...allocation, contents }} owner={owner} />
  </div>;
}
