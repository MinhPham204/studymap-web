import { useEffect, useRef, useState } from "react";
import DOMPurify from "dompurify";
import type { Allocation } from "./allocation.service";
import { classError, classroomService, type ClassStudent } from "./class.service";
import { studyContext, studyService, type Evidence, type Progress, type StudyActivity, type StudyPlan } from "./study.service";
import useStudyHeartbeat from "./useStudyHeartbeat";
import TrackedMedia, { type Playback } from "./TrackedMedia";
import { useAssignedRoadmap } from "../roadmap/assigned-roadmap";

export function ResourceReader({ allocation, activity, onClose }: { allocation: Allocation; activity: StudyActivity; onClose: () => void }) {
  const assigned = useAssignedRoadmap();
  const [evidence, setEvidence] = useState<Evidence | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const playback = useRef<(() => Playback) | null>(null);
  const satisfied = useRef(false);
  const safeUrl = activity.url && /^https?:\/\//i.test(activity.url) ? activity.url : null;
  const node = allocation.nodes.find(n => n.nodeId === activity.nodeId);
  const pulse = useStudyHeartbeat(allocation, activity.key, !activity.url || !!safeUrl, next => {
    setEvidence(next);
    if (next.satisfied && !satisfied.current) {
      satisfied.current = true;
      void assigned?.refresh().catch(e => setError(classError(e)));
    }
  },
    () => playback.current?.() ?? { position: null, playing: false, playbackRate: 1 }, e => setError(classError(e)));
  return <section data-study-activity={studyContext(allocation, activity.key)} className="space-y-3 rounded-xl border border-blue-300 bg-white p-4">
    <h4 className="font-semibold">{activity.title}</h4>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {activity.kind === "VIDEO" ? <>
      {safeUrl ? <TrackedMedia url={safeUrl} playback={playback} onPulse={() => void pulse()} onError={setError} /> : <p>Nguồn video chưa được hỗ trợ.</p>}
      <p>Đã xem {Math.floor(evidence?.coveredSeconds ?? 0)}/{activity.durationSeconds} giây khác nhau. Cần ít nhất 2/3 để mở quiz liên quan.</p>
      {evidence?.satisfied && <p className="text-green-700">Đã đạt mốc video.</p>}
    </> : <>
      {activity.url ? safeUrl ? <><iframe title={activity.title} src={safeUrl} className="h-[55vh] w-full rounded border" sandbox="allow-scripts allow-downloads" /><a href={safeUrl} target="_blank" rel="noreferrer" className="text-blue-700 underline">Mở tài liệu trong tab khác</a><p className="text-sm">Nếu nguồn không cho nhúng, mở tab khác để đọc. Thời gian ở tab ẩn không được tính; quay lại phần đọc để xác nhận sau khi đủ thời gian hợp lệ.</p></> : <p>Liên kết tài liệu không hợp lệ.</p>
        : <div className="prose max-h-[55vh] max-w-none overflow-y-auto rounded border p-4" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(node?.content ?? "", { FORBID_TAGS: ["video", "iframe"] }) }} />}
      <p>Thời gian đọc hợp lệ: {Math.floor((evidence?.readingMillis ?? 0) / 1000)} giây. Mở tài liệu chưa được tính là hoàn thành.</p>
      <button disabled={busy || !!evidence?.satisfied || (evidence?.readingMillis ?? 0) < 30000} onClick={async () => {
        setBusy(true); setError("");
        try { setEvidence(await studyService.confirm(allocation, activity.key)); await assigned?.refresh(); } catch (e) { setError(classError(e)); } finally { setBusy(false); }
      }} className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50">{evidence?.satisfied ? "Đã xác nhận học xong" : "Tôi đã học xong tài liệu"}</button>
    </>}
    <button onClick={onClose} disabled={busy} className="ml-3 rounded border px-3 py-2">Đóng nội dung học</button>
  </section>;
}

function PlanEditor({ allocation, plan, busy, onSave }: { allocation: Allocation; plan: StudyPlan; busy: boolean; onSave: (p: StudyPlan) => Promise<void> }) {
  const [draft, setDraft] = useState(plan);
  function change(key: string, values: Partial<StudyActivity>) { setDraft(p => ({ ...p, activities: p.activities.map(a => a.key === key ? { ...a, ...values } : a) })); }
  return <form className="space-y-3 rounded border bg-slate-50 p-4" onSubmit={e => { e.preventDefault(); if (!busy) void onSave(draft); }}>
    <p>Chọn hoạt động bắt buộc ở cấp bài. Tài liệu tùy chọn không chặn tiến độ. Chọn bài học cho nội dung chưa gắn node để tính tiến độ.</p>
    {draft.activities.map(a => <fieldset key={a.key} disabled={busy} className="space-y-2 rounded border bg-white p-3">
      <legend>{a.title} ({a.kind})</legend>
      <label><input type="checkbox" checked={a.required} onChange={e => change(a.key, { required: e.target.checked })} /> Bắt buộc: {a.title}</label>
      {a.key.startsWith("RESOURCE:") && <label className="block">Loại nội dung: {a.title}<select required value={a.kind === "UNCLASSIFIED" ? "" : a.kind} onChange={e => change(a.key, { kind: e.target.value, durationSeconds: e.target.value === "VIDEO" ? a.durationSeconds : 0, quizIds: e.target.value === "VIDEO" ? draft.activities.filter(q => q.kind === "QUIZ" && q.nodeId === a.nodeId).map(q => q.key) : [] })} className="ml-3 rounded border p-2"><option value="">Chọn tài liệu hoặc video</option><option value="DOCUMENT">Tài liệu đọc</option><option value="VIDEO">Video</option></select></label>}
      {(a.kind === "ASSIGNMENT" || allocation.contents.some(c => `${c.kind}:${c.contentId}` === a.key && !c.nodeId?.trim())) && <label className="block">Bài học cho {a.title}<select value={a.nodeId ?? ""} required={a.required} onChange={e => change(a.key, { nodeId: e.target.value || null })} className="ml-3 rounded border p-2"><option value="">Chưa gắn node</option>{allocation.nodes.map(n => <option key={n.nodeId} value={n.nodeId}>{n.label}</option>)}</select></label>}
      {a.kind === "VIDEO" && <>
        <label className="block">Thời lượng video (giây)<input required type="number" min="0.001" step="any" value={a.durationSeconds || ""} onChange={e => change(a.key, { durationSeconds: Number(e.target.value) })} className="ml-3 rounded border p-2" /></label>
        <p className="text-sm">Chọn quiz chỉ được mở sau khi video đạt 2/3. Video gắn quiz bắt buộc cũng cần được đặt bắt buộc để không chặn tiến độ bằng một nội dung tùy chọn.</p>{draft.activities.filter(q => q.kind === "QUIZ").map(q => <label key={q.key} className="block"><input type="checkbox" checked={a.quizIds.includes(q.key)} onChange={e => change(a.key, { quizIds: e.target.checked ? [...a.quizIds, q.key] : a.quizIds.filter(k => k !== q.key) })} /> {q.title}</label>)}
      </>}
    </fieldset>)}
    <button disabled={busy} className="rounded bg-blue-600 px-4 py-2 text-white">Lưu yêu cầu học</button>
  </form>;
}

export default function StudyPanel({ allocation, owner }: { allocation: Allocation; owner: boolean }) {
  const [open, setOpen] = useState(false);
  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [students, setStudents] = useState<ClassStudent[]>([]);
  const [studentId, setStudentId] = useState("");
  const [reader, setReader] = useState<StudyActivity | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    if (!open) return;
    let active = true; setError(""); setBusy(true);
    Promise.all([studyService.plan(allocation), owner ? classroomService.get(allocation.classId) : Promise.resolve(null),
      owner && !studentId ? Promise.resolve(null) : studyService.progress(allocation, studentId || undefined)])
      .then(([p, c, progress]) => { if (active) { setPlan(p); setProgress(progress); if (c) setStudents(c.students ?? []); } })
      .catch(e => { if (active) setError(classError(e)); }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [open, allocation, owner, studentId, reload]);
  return <section className="space-y-3 rounded border border-emerald-200 bg-emerald-50/40 p-4">
    <button disabled={!owner && !allocation.started} onClick={() => setOpen(v => !v)} className="font-semibold text-emerald-900">{open ? "Ẩn yêu cầu & tiến độ" : "Yêu cầu & tiến độ học"}</button>
    {open && <>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <button disabled={busy} onClick={() => setReload(n => n + 1)} className="rounded border px-3 py-2">Tải lại tiến độ</button>
      {busy && <p role="status">Đang tải dữ kiện học…</p>}
      {plan && !plan.configured && <p>Giáo viên chưa cấu hình yêu cầu học. Chưa xác nhận node hoàn thành.</p>}
      {owner && plan && <>
        <button disabled={busy} onClick={() => setEditing(v => !v)} className="ml-3 rounded border px-3 py-2">Cấu hình hoạt động bắt buộc</button>
        {editing && <PlanEditor key={`${plan.id}-${plan.revision}`} allocation={allocation} plan={plan} busy={busy} onSave={async draft => {
          setBusy(true); setError(""); try { setPlan(await studyService.save(allocation, draft)); setEditing(false); setReload(n => n + 1); }
          catch (e) { setError(classError(e)); } finally { setBusy(false); }
        }} />}
        <label className="block">Xem tiến độ học sinh<select value={studentId} onChange={e => setStudentId(e.target.value)} className="ml-3 rounded border p-2"><option value="">Chọn học sinh</option>{students.map(s => <option key={s.userId} value={s.userId}>{s.displayName}</option>)}</select></label>
      </>}
      {progress && <>
        <p className="font-semibold">Hoàn thành {progress.completedNodes}/{progress.totalNodes} bài ({progress.percent.toFixed(1)}%) · Học chủ động {Math.floor(progress.activeMillis / 1000)} giây</p>
        {progress.totalNodes === 0 && <p>Roadmap chưa có bài học để tính tiến độ.</p>}
        {progress.nodes.map(n => <div key={n.nodeId} className="space-y-2 rounded border bg-white p-3">
          <h4 className="font-semibold">{n.label}: {n.status}</h4>
          {n.abandoned && <p className="text-amber-800">Bỏ dở từ 3 ngày.</p>}
          <p>Thời gian học chủ động: {Math.floor(n.activeMillis / 1000)} giây.</p>
          <ul>{n.activities.map(s => <li key={s.activity.key}>{s.activity.title}: {s.activity.required ? "Bắt buộc" : "Tùy chọn"} · {s.satisfied ? "Đã đạt" : s.rejected ? "Bị từ chối, cần làm lại" : "Chưa đạt"}{s.pendingGrading ? " · Chờ chấm" : ""}{s.score !== null ? ` · Điểm ${s.score}` : ""}</li>)}</ul>
        </div>)}
      </>}
      {!owner && plan?.configured && plan.activities.filter(a => a.kind === "DOCUMENT" || a.kind === "VIDEO").map(a => <button disabled={busy} key={a.key} onClick={() => setReader(a)} className="mr-3 rounded border px-3 py-2">{a.kind === "VIDEO" ? "Xem video" : "Đọc"}: {a.title}</button>)}
      {reader && <ResourceReader key={reader.key} allocation={allocation} activity={reader} onClose={() => { setReader(null); setReload(n => n + 1); }} />}
    </>}
  </section>;
}
