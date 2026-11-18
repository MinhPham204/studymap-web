import { useCallback, useEffect, useState } from "react";
import { RoadmapService } from "../../service/roadmap.service";
import type { RoadmapPublishedResponse } from "../../types/dto/roadmap.dto";
import { classError, classroomService, type ActivityResultHistoryItem, type ClassActivityPlacement, type Classroom, type RedoRequirement } from "./class.service";

type Props = { classId: string; allocationId: string; roadmapId: string; audience: "teacher" | "student" };
type Target = { logicalActivityId: string; eventId: string; assetId: string; assetType: "QUIZ" | "ASSIGNMENT"; title: string; source: string };

export default function ClassRedoRequirementsPanel({ classId, allocationId, roadmapId, audience }: Props) {
  const [classroom, setClassroom] = useState<Classroom>();
  const [published, setPublished] = useState<RoadmapPublishedResponse>();
  const [placements, setPlacements] = useState<ClassActivityPlacement[]>([]);
  const [requirements, setRequirements] = useState<RedoRequirement[]>([]);
  const [history, setHistory] = useState<Record<string, ActivityResultHistoryItem[]>>({});
  const [targetId, setTargetId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const reload = useCallback(async () => {
    setError("");
    try {
      const values = await Promise.all([
        classroomService.redoRequirements(classId, allocationId, audience),
        audience === "teacher" ? classroomService.get(classId) : Promise.resolve(undefined),
        audience === "teacher" ? RoadmapService.getCurrentPublishedRoadmap(roadmapId) : Promise.resolve(undefined),
        audience === "teacher" ? classroomService.placements(classId, allocationId) : Promise.resolve([]),
      ]);
      setRequirements(values[0]);
      const historyPairs = await Promise.all(values[0].map(async (requirement) => {
        const key = `${requirement.logicalActivityId}:${requirement.studentId}`;
        try { return [key, await classroomService.activityResultHistory(classId, allocationId, requirement.logicalActivityId, audience, requirement.studentId)] as const; }
        catch { return [key, []] as const; }
      }));
      setHistory(Object.fromEntries(historyPairs));
      setClassroom(values[1]);
      setPublished(values[2]?.result);
      setPlacements(values[3]);
    } catch (cause) { setError(classError(cause)); }
  }, [allocationId, audience, classId, roadmapId]);

  useEffect(() => { void reload(); }, [reload]);

  const targets: Target[] = [
    ...(published?.attachments ?? []).filter((item) => item.assetType !== "FLASHCARD"
      && published?.lastPublishChanges?.some((change) => change.type === "ACTIVITY_UPDATED" && change.logicalId === item.logicalActivityId)).map((item) => ({
      logicalActivityId: item.logicalActivityId,
      eventId: published?.publishEventId ?? "",
      assetId: item.assetId,
      assetType: item.assetType as "QUIZ" | "ASSIGNMENT",
      title: `${item.assetType} · ${item.scope === "NODE" ? item.nodeId : "Roadmap"}`,
      source: "Published roadmap",
    })),
    ...placements.filter((item) => item.active && item.events?.length && item.assetType !== "FLASHCARD").map((item): Target => {
      const last = item.events?.at(-1);
      return { logicalActivityId: item.logicalActivityId, eventId: last?.requestId ?? "", assetId: item.assetId,
        assetType: item.assetType as "QUIZ" | "ASSIGNMENT", title: `${item.assetType} · ${item.scope === "NODE" ? item.nodeId : "Roadmap"}`,
        source: "Class-only activity" };
    }),
  ].filter((item) => item.eventId);

  const submit = async () => {
    const target = targets.find((item) => `${item.source}:${item.logicalActivityId}` === targetId);
    if (!target || !studentId || !reason.trim()) return;
    setBusy(true); setError(""); setMessage("");
    try {
      await classroomService.requestRedo(classId, allocationId, {
        logicalActivityId: target.logicalActivityId, changeEventId: target.eventId, assetId: target.assetId,
        assetType: target.assetType, studentIds: [studentId], reason: reason.trim(),
      });
      setReason(""); setMessage("Đã ghi yêu cầu làm lại cho học sinh trong allocation này.");
      await reload();
    } catch (cause) { setError(classError(cause)); }
    finally { setBusy(false); }
  };

  return <section aria-label="Yêu cầu làm lại hoạt động" className="rounded-xl border border-ink-200 bg-white p-4">
    <h3 className="font-semibold">{audience === "teacher" ? "Yêu cầu làm lại" : "Bài cần làm lại"}</h3>
    <p className="mt-1 text-sm text-ink-600">{audience === "teacher" ? "Chỉ Quiz/Assignment và học sinh được chọn trong allocation này bị yêu cầu làm lại." : "Yêu cầu áp dụng cho lớp này; các bài đã nộp trước đó vẫn được giữ trong lịch sử."}</p>
    {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
    {message && <p role="status" className="mt-3 text-sm text-green-800">{message}</p>}
    {audience === "teacher" && <div className="mt-3 grid gap-3 sm:grid-cols-3">
      <label className="text-sm font-medium">Quiz/Assignment
        <select className="mt-1 w-full rounded-lg border border-ink-300 bg-white px-3 py-2" value={targetId} onChange={(event) => setTargetId(event.target.value)}>
          <option value="">Chọn hoạt động đã cập nhật</option>{targets.map((item) => <option key={`${item.source}:${item.logicalActivityId}`} value={`${item.source}:${item.logicalActivityId}`}>{item.source} · {item.title}</option>)}
        </select>
      </label>
      <label className="text-sm font-medium">Học sinh
        <select className="mt-1 w-full rounded-lg border border-ink-300 bg-white px-3 py-2" value={studentId} onChange={(event) => setStudentId(event.target.value)}>
          <option value="">Chọn học sinh</option>{(classroom?.students ?? []).map((student) => <option key={student.userId} value={student.userId}>{student.displayName || student.userId}</option>)}
        </select>
      </label>
      <label className="text-sm font-medium">Lý do
        <input className="mt-1 w-full rounded-lg border border-ink-300 px-3 py-2" value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} placeholder="Ví dụ: đáp án đã được sửa" />
      </label>
      <button type="button" onClick={() => void submit()} disabled={busy || !targetId || !studentId || !reason.trim()} className="w-fit rounded-lg bg-primary-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Đang lưu…" : "Gửi yêu cầu làm lại"}</button>
    </div>}
    {requirements.length === 0 ? <p className="mt-3 text-sm text-ink-600">Chưa có yêu cầu làm lại trong allocation này.</p> : <ul className="mt-3 divide-y divide-ink-100">{requirements.map((item) => <li key={item.id} className="py-3 text-sm">
      <p className="font-medium">{item.assetType} · {item.status === "PENDING" ? "Đã làm trước cập nhật · Cần làm lại" : "Đã làm lại sau cập nhật"}</p>
      <p className="mt-1 text-ink-600">{item.reason}</p>
      {audience === "teacher" && <p className="mt-1 text-xs text-ink-500">Học sinh {item.studentId} · thông báo {item.notificationStatus}</p>}
      <div className="mt-2 rounded-lg bg-ink-50 p-2" aria-label="Lịch sử các lượt của hoạt động">
        <p className="text-xs font-semibold text-ink-700">Các lượt của cùng hoạt động</p>
        {(history[`${item.logicalActivityId}:${item.studentId}`] ?? []).map((result) => <p key={result.resultId} className="mt-1 text-xs text-ink-600">
          {result.assetType} {result.round ? `· lượt ${result.round}` : ""} · {result.title || "Nội dung đã nộp"} · {result.status || "Đã lưu"}{result.score ? ` · điểm ${result.score}` : ""}{result.recordedAt ? ` · ${new Date(result.recordedAt).toLocaleString()}` : ""}
        </p>)}
        {!(history[item.logicalActivityId] ?? []).length && <p className="mt-1 text-xs text-ink-600">Chưa có kết quả gắn được với hoạt động này.</p>}
      </div>
    </li>)}</ul>}
  </section>;
}
