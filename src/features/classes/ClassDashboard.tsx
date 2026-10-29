import { useEffect, useState } from "react";
import { classError, classroomService, type Classroom } from "./class.service";
import { dashboardService, type ClassReport } from "./dashboard.service";

const score = (n: number | null) => n === null ? "Chưa có điểm" : n.toFixed(1);
function Report({ report }: { report: ClassReport }) {
  return <div className="space-y-4">
    <h3 className="text-lg font-semibold">{report.className} · {report.scope === "CLASS" ? "Toàn lớp" : "Cá nhân"}</h3>
    <p className="text-sm text-slate-600">Phạm vi {report.window} · Chụp lúc {new Date(report.generatedAt).toLocaleString()} · {report.rosterSize} học sinh trong phạm vi</p>
    <div className="grid gap-3 sm:grid-cols-2"><p className="rounded border bg-white p-3">Tiến độ trung bình: <strong>{report.averageProgress.toFixed(1)}%</strong><br /><span className="text-sm">Mẫu số tiến độ: {report.progressDenominator} học sinh</span></p>
      <p className="rounded border bg-white p-3">Điểm quiz: <strong>{score(report.averageQuizScore)}</strong><br /><span className="text-sm">HIGHEST · {report.quizContributors} người đã nộp có điểm; không tính chưa nộp là 0</span></p></div>
    <details><summary className="cursor-pointer">Lần giao và phiên bản được tính ({report.sources.length})</summary><ul>{report.sources.map(s => <li key={s.allocationId} className="break-all text-sm">{s.allocationId} · roadmap {s.roadmapId} · version {s.versionId}{s.groupId ? ` · nhóm ${s.groupId}` : " · cả lớp"}</li>)}</ul></details>
    <div className="overflow-x-auto"><table className="w-full border-collapse text-left text-sm"><thead><tr>{["Học sinh", "Tiến độ", "Điểm quiz", "Học chủ động", "Hoạt động gần nhất"].map(h => <th key={h} className="border-b p-2">{h}</th>)}</tr></thead><tbody>{report.students.map(s => <tr key={s.studentId}>
      <td className="border-b p-2">{s.displayName}{s.inactive && <p className="text-amber-800">Ngừng hoạt động ≥7 ngày</p>}</td>
      <td className="border-b p-2">{s.completedNodes}/{s.totalNodes} bài · {s.progressPercent.toFixed(1)}%</td><td className="border-b p-2">{score(s.averageQuizScore)}</td>
      <td className="border-b p-2">{Math.floor(s.activeMillis / 1000)} giây</td><td className="border-b p-2">{s.lastActiveAt ? new Date(s.lastActiveAt).toLocaleString() : "Chưa ghi nhận"}</td>
    </tr>)}</tbody></table></div>
    {report.students.map(s => <details key={s.studentId} className="rounded border bg-white p-3"><summary className="cursor-pointer">Bài còn thiếu và thời gian: {s.displayName}</summary>
      {s.allocations.map(a => <section key={a.allocationId} className="space-y-2 py-2"><p className="break-all text-xs">Lần giao {a.allocationId} · version {a.versionId}</p>
        {!a.configured && <p>Chưa cấu hình yêu cầu học.</p>}
        {a.nodes.map(n => <div key={n.nodeId} className="border-l-2 pl-3"><p>{n.label}: {n.status} · {Math.floor(n.activeMillis / 1000)} giây{n.abandoned ? " · Bỏ dở ≥3 ngày" : ""}</p>
          <ul>{n.activities.map(activity => <li key={activity.activity.key} className="text-sm">{activity.activity.title}: {activity.satisfied ? "Đã đạt" : activity.rejected ? "Cần làm lại" : "Chưa đạt"}{activity.pendingGrading ? " · Chờ chấm" : ""}{activity.score !== null ? ` · Điểm ${activity.score}` : ""}{activity.activity.required ? " · Bắt buộc" : " · Tùy chọn"}</li>)}</ul>
        </div>)}
      </section>)}
    </details>)}
    {report.assessments.length > 0 && <section className="space-y-2"><h4 className="font-semibold">Điểm theo hoạt động</h4><p className="text-sm">Assignment giữ thang điểm riêng; bài chờ chấm không bị coi là điểm 0.</p>
      {report.assessments.map(s => <p key={`${s.allocationId}:${s.activityKey}`} className="rounded border bg-white p-3">{s.title} ({s.kind}): {score(s.averageScore)} · Đã nộp {s.submittedStudents} · Có điểm {s.scoredStudents} · Chờ chấm {s.pendingStudents}<br /><span className="break-all text-xs">{s.allocationId} · {s.versionId}</span></p>)}
    </section>}
    {report.questions.length > 0 && <section><h4 className="font-semibold">Câu hỏi sai nhiều</h4><p className="text-sm">Mẫu: mọi đáp án đã chấm của các lượt đã nộp, tách theo allocation/version; không tính câu tùy chọn bỏ trống là đáp án sai.</p>
      <ul>{[...report.questions].sort((a, b) => b.incorrectCount - a.incorrectCount).map(q => <li key={`${q.allocationId}:${q.questionId}`} className="py-2">{q.questionText}: {q.incorrectCount}/{q.answeredCount} đáp án sai <span className="break-all text-xs">· {q.allocationId} · {q.versionId}</span></li>)}</ul>
    </section>}
  </div>;
}

export default function ClassDashboard({ classId, owner }: { classId: string; owner: boolean }) {
  const [open, setOpen] = useState(false);
  const [report, setReport] = useState<ClassReport | null>(null);
  const [comparison, setComparison] = useState<{ left: ClassReport; right: ClassReport } | null>(null);
  const [other, setOther] = useState("");
  const [classes, setClasses] = useState<Classroom[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    if (!open) return;
    let active = true; setBusy(true); setError("");
    Promise.all([dashboardService.report(classId), owner ? classroomService.list() : Promise.resolve([])])
      .then(([r, c]) => { if (active) { setReport(r); setClasses(c.filter(c => c.owner && c.classId !== classId)); setComparison(null); } })
      .catch(e => { if (active) setError(classError(e)); }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [open, classId, owner, reload]);
  async function run(work: () => Promise<void>) { if (busy) return; setBusy(true); setError(""); try { await work(); } catch (e) { setError(classError(e)); } finally { setBusy(false); } }
  return <section id="class-dashboard" className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-5">
    <button onClick={() => setOpen(v => !v)} className="text-xl font-semibold">{open ? "Ẩn dashboard học tập" : "Dashboard học tập"}</button>
    {open && <>
      {error && <p role="alert" className="rounded bg-red-50 p-3 text-red-700">{error}</p>}
      {busy && <p role="status">Đang tải báo cáo…</p>}
      <div className="flex flex-wrap gap-3"><button disabled={busy} onClick={() => setReload(n => n + 1)} className="rounded border bg-white px-3 py-2">Tải lại dashboard</button>
        {owner && <button disabled={busy || !report} onClick={() => void run(() => dashboardService.export(classId))} className="rounded border bg-white px-3 py-2">Xuất CSV</button>}
      </div>
      {owner && <div className="flex flex-wrap items-center gap-3"><label>Lớp so sánh<select aria-label="Lớp so sánh" disabled={busy} value={other} onChange={e => { setOther(e.target.value); setComparison(null); }} className="ml-3 rounded border p-2"><option value="">Chọn lớp của bạn</option>{classes.map(c => <option key={c.classId} value={c.classId}>{c.name}</option>)}</select></label>
        <button disabled={busy || !other} onClick={() => void run(async () => setComparison(await dashboardService.compare(classId, other)))} className="rounded border bg-white px-3 py-2">So sánh hai lớp</button></div>}
      {comparison ? <><p>Hai lớp giữ riêng lần giao, phiên bản và tập học sinh; không quy đổi ngầm nội dung hoặc thang điểm.</p><div className="grid gap-6 xl:grid-cols-2"><Report report={comparison.left} /><Report report={comparison.right} /></div></> : report && <Report report={report} />}
    </>}
  </section>;
}
