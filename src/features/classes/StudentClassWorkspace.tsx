import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, ArrowRight, BookOpen, CalendarClock, Check, ClipboardList, Clock3, ExternalLink, RefreshCw } from "lucide-react";
import {
  classError, classroomService, type ActivityResultHistoryItem, type AllocationActivity,
  type ClassProgress, type ClassRoadmapAllocation, type StudentLeaderboardMode, type StudentLeaderboardResult,
} from "./class.service";
import ClassLeaderboardCard from "./ClassLeaderboardCard";

type Section = "overview" | "deadlines" | "submissions" | "leaderboard";
type Row = { allocation: ClassRoadmapAllocation; item: AllocationActivity; history: ActivityResultHistoryItem[] };

function assignmentUrl(classId: string, allocation: ClassRoadmapAllocation) {
  return `/assignments/student?classId=${encodeURIComponent(classId)}&roadmapId=${encodeURIComponent(allocation.roadmapId)}&allocationId=${encodeURIComponent(allocation.allocationId)}`;
}

function dueDate(value?: string | null) {
  if (!value) return "No deadline";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function isSubmitted(row: Row) {
  return row.history.some(result => result.status !== "IN_PROGRESS");
}
function hasSubmissionHistory(row: Row) { return row.item.assetType !== "FLASHCARD"; }

function isLate(row: Row, result?: ActivityResultHistoryItem) {
  const dueAt = row.item.effectiveDeadlineAt;
  return Boolean(dueAt && result?.recordedAt && new Date(result.recordedAt).getTime() > new Date(dueAt).getTime());
}

function ResultPill({ row }: { row: Row }) {
  if (!hasSubmissionHistory(row)) return <span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-semibold text-[var(--foreground-muted)]">Theo dõi trong lộ trình</span>;
  if (!row.history.length) return <span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-semibold text-[var(--foreground-muted)]">Chưa nộp</span>;
  const latest = row.history[row.history.length - 1];
  const late = isLate(row, latest);
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${late ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-900"}`}>
    {late ? "Đã nộp muộn" : "Đã nộp"}{row.history.length > 1 ? ` · ${row.history.length} lượt` : ""}
  </span>;
}

function useRows(classId: string, enabled: boolean) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setRows([]); setLoading(true); setError("");
    async function load() {
      try {
        const allocations = await classroomService.allocations(classId);
        const allocationRows = await Promise.all(allocations.map(async allocation => {
          const items = await classroomService.learningItems(classId, allocation.allocationId);
          return Promise.all(items.map(async item => {
            const history = item.assetType === "FLASHCARD" ? [] : await classroomService.activityResultHistory(
              classId, allocation.allocationId, item.logicalActivityId, "student");
            return { allocation, item, history } satisfies Row;
          }));
        }));
        if (active) setRows(allocationRows.flat());
      } catch (cause) { if (active) setError(classError(cause)); }
      finally { if (active) setLoading(false); }
    }
    void load();
    return () => { active = false; };
  }, [classId, enabled, attempt]);
  return { rows, loading, error, retry: () => setAttempt(value => value + 1) };
}

function RowLink({ row, classId }: { row: Row; classId: string }) {
  if (row.item.assetType === "ASSIGNMENT") return <Link to={assignmentUrl(classId, row.allocation)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent)] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">Mở bài nộp <ArrowRight size={15} aria-hidden="true" /></Link>;
  if (row.item.assetType === "QUIZ") {
    const params = new URLSearchParams({ allocationId: row.allocation.allocationId, logicalActivityId: row.item.logicalActivityId });
    return <Link to={`/quizzes/${encodeURIComponent(row.item.assetId)}/attempt?${params.toString()}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent)] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">Làm quiz <ArrowRight size={15} aria-hidden="true" /></Link>;
  }
  return <Link to={`/roadmap/${encodeURIComponent(row.allocation.roadmapId)}?classId=${encodeURIComponent(classId)}&allocationId=${encodeURIComponent(row.allocation.allocationId)}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent)] hover:underline">Tiếp tục học <ArrowRight size={15} aria-hidden="true" /></Link>;
}

function Empty({ children }: { children: string }) { return <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-10 text-center text-sm text-[var(--foreground-muted)]">{children}</div>; }

export default function StudentClassWorkspace({ classId, section, progress, progressLoading, progressError, retryProgress }: {
  classId: string; section: Section; progress: ClassProgress | null; progressLoading: boolean; progressError: string; retryProgress: () => void;
}) {
  const { rows, loading, error, retry } = useRows(classId, section !== "leaderboard");
  const [leaderboardMode, setLeaderboardMode] = useState<StudentLeaderboardMode>("PROGRESS");
  const [leaderboard, setLeaderboard] = useState<StudentLeaderboardResult | null>(null);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardError, setLeaderboardError] = useState("");
  const [leaderboardAttempt, setLeaderboardAttempt] = useState(0);
  useEffect(() => {
    if (section !== "leaderboard") return;
    let active = true;
    setLeaderboard(null); setLeaderboardError(""); setLeaderboardLoading(true);
    classroomService.studentLeaderboard(classId, leaderboardMode).then(value => { if (active) setLeaderboard(value); })
      .catch(cause => { if (active) setLeaderboardError(classError(cause)); })
      .finally(() => { if (active) setLeaderboardLoading(false); });
    return () => { active = false; };
  }, [classId, section, leaderboardMode, leaderboardAttempt]);
  const now = Date.now();
  const assignments = useMemo(() => rows.filter(row => row.item.assetType === "ASSIGNMENT"), [rows]);
  const deadlines = useMemo(() => rows.filter(row => row.item.effectiveDeadlineAt).sort((a, b) =>
    new Date(a.item.effectiveDeadlineAt!).getTime() - new Date(b.item.effectiveDeadlineAt!).getTime()), [rows]);
  const upcoming = deadlines.filter(row => new Date(row.item.effectiveDeadlineAt!).getTime() >= now && !isSubmitted(row));
  const overdue = deadlines.filter(row => hasSubmissionHistory(row) && new Date(row.item.effectiveDeadlineAt!).getTime() < now && !isSubmitted(row));
  const submitted = assignments.flatMap(row => row.history.map((result, index) => ({ row, result, index })))
    .sort((a, b) => new Date(b.result.recordedAt || 0).getTime() - new Date(a.result.recordedAt || 0).getTime());
  const requiredAssignments = assignments.filter(row => row.item.required);
  const outstanding = requiredAssignments.filter(row => !isSubmitted(row));
  const nextDeadline = upcoming[0];

  if (section === "leaderboard") {
    const modes: Array<{ id: StudentLeaderboardMode; label: string; description: string }> = [
      { id: "PROGRESS", label: "Tiến độ", description: "Tỉ lệ chủ đề đã hoàn thành" },
      { id: "PERFORMANCE", label: "Kết quả", description: "Điểm các bài bắt buộc đã được chấm" },
      { id: "ON_TIME", label: "Đúng hạn", description: "Bài bắt buộc đã đến hạn được nộp đúng hạn" },
    ];
    const currentMode = modes.find(item => item.id === leaderboardMode)!;
    return <section className="space-y-5">
      <div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--accent)]">So sánh trong lớp</p><h2 className="mt-1 text-2xl font-bold tracking-tight">Bảng thi đua</h2><p className="mt-1 max-w-3xl text-sm text-[var(--foreground-muted)]">Chỉ hiển thị thứ hạng và số liệu tổng hợp của bạn. Không hiển thị tên, điểm hoặc tiến độ riêng của học sinh khác.</p></div>
      <div role="group" aria-label="Chọn cách xếp hạng" className="grid gap-2 sm:grid-cols-3">{modes.map(item => <button key={item.id} type="button" aria-pressed={leaderboardMode === item.id} onClick={() => setLeaderboardMode(item.id)} className={`rounded-2xl border p-4 text-left transition focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${leaderboardMode === item.id ? "border-[var(--accent)] bg-[var(--accent)]/5" : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"}`}><span className="block font-bold">{item.label}</span><span className="mt-1 block text-xs text-[var(--foreground-muted)]">{item.description}</span></button>)}</div>
      {leaderboardLoading ? <p role="status" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--foreground-muted)]">Đang tính thứ hạng…</p>
        : leaderboardError ? <p role="alert" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">{leaderboardError} <button type="button" onClick={() => setLeaderboardAttempt(value => value + 1)} className="font-semibold text-[var(--accent)] underline">Thử lại</button></p>
        : leaderboard && leaderboard.state === "RANKED" ? <article className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm sm:p-9"><div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center"><div><p className="text-sm font-semibold text-[var(--foreground-muted)]">{currentMode.description}</p><p className="mt-2 text-5xl font-bold tracking-tight">{leaderboard.value?.toLocaleString(undefined, { maximumFractionDigits: 2 })}<span className="ml-1 text-2xl">%</span></p><p className="mt-2 text-sm text-[var(--foreground-muted)]">{leaderboard.completed} / {leaderboard.total} {leaderboardMode === "PROGRESS" ? "chủ đề" : "bài"}</p></div><div className="rounded-2xl bg-[var(--accent)]/8 px-8 py-6 text-center"><p className="text-xs font-bold uppercase tracking-widest text-[var(--foreground-muted)]">Thứ hạng</p><p className="mt-1 text-4xl font-bold text-[var(--accent)]">#{leaderboard.rank}</p><p className="mt-1 text-sm text-[var(--foreground-muted)]">trong {leaderboard.participants} bạn cùng phạm vi</p></div></div><p className="mt-6 border-t border-[var(--border)] pt-4 text-xs text-[var(--foreground-muted)]">{leaderboard.participants > 1 ? "Thứ hạng đồng hạng khi số liệu bằng nhau." : "Chưa có bạn học khác trong cùng phạm vi hoạt động để so sánh."}</p></article>
        : <Empty>{leaderboard?.state === "PROVISIONAL" ? "Kết quả của bạn đang chờ đủ dữ liệu đã chấm để có thứ hạng chính thức." : leaderboard?.state === "NO_DUE_WORK" ? "Chưa có bài bắt buộc nào đến hạn để so sánh tính đúng hạn." : leaderboard?.state === "NO_ELIGIBLE_WORK" ? "Lớp chưa có bài quiz hoặc assignment bắt buộc phù hợp với cách xếp hạng này." : "Chưa có dữ liệu xếp hạng trong phạm vi học chung của bạn."}</Empty>}
    </section>;
  }

  if (section === "overview") return <div className="space-y-6">
    <section className="grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
      <article className="relative overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-16 size-56 rounded-full bg-[var(--accent)]/5 blur-2xl" />
        <div className="relative flex items-start gap-4"><span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[var(--accent)]/10 text-[var(--accent)]"><Activity size={21} /></span>
          <div><h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-[var(--foreground-muted)]">Tiến độ của bạn</h2>
            {progressLoading ? <p role="status" className="mt-3 text-sm text-[var(--foreground-muted)]">Đang tải tiến độ…</p>
              : progressError ? <p role="alert" className="mt-3 text-sm">Không tải được tiến độ. <button type="button" onClick={retryProgress} className="font-semibold text-[var(--accent)] underline">Thử lại</button></p>
              : progress?.status === "UNAVAILABLE" ? <p className="mt-3 text-sm text-[var(--foreground-muted)]">Dữ liệu tiến độ hiện chưa khả dụng.</p>
              : progress ? <><p className="mt-2 text-4xl font-bold tracking-tight">{progress.total ? Math.round(progress.completed / progress.total * 100) : 0}<span className="text-2xl">%</span></p><p className="mt-1 text-sm text-[var(--foreground-muted)]">{progress.completed} / {progress.total} chủ đề đã hoàn thành</p>
                <div className="mt-4 h-2.5 w-full max-w-md overflow-hidden rounded-full bg-[var(--surface-muted)]" role="progressbar" aria-label="Tiến độ chủ đề" aria-valuenow={progress.completed} aria-valuemin={0} aria-valuemax={Math.max(progress.total, 1)}><div className="h-full rounded-full bg-[var(--accent)] transition-[width]" style={{ width: `${progress.total ? Math.min(100, progress.completed / progress.total * 100) : 0}%` }} /></div></>
                : <p className="mt-3 text-sm text-[var(--foreground-muted)]">Chưa có dữ liệu học tập cho lớp này.</p>}
          </div>
        </div>
        <Link to="?section=roadmaps" className="relative mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[var(--accent)] hover:underline">Tiếp tục lộ trình <ArrowRight size={16} /></Link>
      </article>
      <article className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm sm:p-7">
        <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-amber-100 text-amber-800"><CalendarClock size={19} /></span><div><p className="text-sm font-semibold text-[var(--foreground-muted)]">Deadline gần nhất</p><h2 className="mt-0.5 text-lg font-bold">{nextDeadline?.item.title || "Bạn đang đúng tiến độ"}</h2></div></div>
        {nextDeadline ? <><p className="mt-4 text-sm text-[var(--foreground-muted)]">Hạn {dueDate(nextDeadline.item.effectiveDeadlineAt)}</p><RowLink row={nextDeadline} classId={classId} /></> : <p className="mt-4 text-sm text-[var(--foreground-muted)]">Không có bài chưa nộp sắp đến hạn.</p>}
        <Link to="?section=deadlines" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[var(--accent)] hover:underline">Xem tất cả deadline <ArrowRight size={15} /></Link>
      </article>
    </section>
    <section className="grid gap-4 md:grid-cols-3">
      <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"><p className="text-sm text-[var(--foreground-muted)]">Bài bắt buộc cần nộp</p><p className="mt-2 text-3xl font-bold">{loading ? "—" : outstanding.length}</p><p className="mt-1 text-xs text-[var(--foreground-muted)]">Trên {requiredAssignments.length} assignment bắt buộc</p></article>
      <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"><p className="text-sm text-[var(--foreground-muted)]">Đã quá hạn, chưa nộp</p><p className="mt-2 text-3xl font-bold">{loading ? "—" : overdue.length}</p><p className="mt-1 text-xs text-[var(--foreground-muted)]">Bạn vẫn có thể tiếp tục nộp</p></article>
      <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"><p className="text-sm text-[var(--foreground-muted)]">Lượt nộp đã ghi nhận</p><p className="mt-2 text-3xl font-bold">{loading ? "—" : submitted.length}</p><Link to="?section=submissions" className="mt-1 inline-flex text-xs font-semibold text-[var(--accent)] hover:underline">Xem bài đã nộp</Link></article>
    </section>
    <ClassLeaderboardCard classId={classId} isOwner={false} />
    {error ? <p role="alert" className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm">{error} <button type="button" onClick={retry} className="font-semibold text-[var(--accent)] underline">Thử tải lại</button></p> : loading ? <p role="status" className="text-sm text-[var(--foreground-muted)]">Đang tổng hợp bài học và deadline…</p> : null}
  </div>;

  if (loading) return <p role="status" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--foreground-muted)]">Đang tải dữ liệu lớp…</p>;
  if (error) return <p role="alert" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm">{error} <button type="button" onClick={retry} className="ml-2 inline-flex items-center gap-1 font-semibold text-[var(--accent)] underline"><RefreshCw size={14} /> Thử lại</button></p>;

  if (section === "deadlines") return <section className="space-y-5">
    <div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--accent)]">Kế hoạch học</p><h2 className="mt-1 text-2xl font-bold tracking-tight">Deadline của lớp</h2><p className="mt-1 text-sm text-[var(--foreground-muted)]">Deadline là mốc nhắc nhở. Bạn vẫn có thể học và nộp bài sau hạn; trạng thái muộn dựa trên thời điểm hệ thống ghi nhận.</p></div>
    <div className="grid gap-4 sm:grid-cols-3"><div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"><span className="text-sm text-[var(--foreground-muted)]">Sắp tới</span><p className="mt-1 text-2xl font-bold">{upcoming.length}</p></div><div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"><span className="text-sm text-[var(--foreground-muted)]">Quá hạn chưa nộp</span><p className="mt-1 text-2xl font-bold">{overdue.length}</p></div><div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"><span className="text-sm text-[var(--foreground-muted)]">Đã có bài nộp</span><p className="mt-1 text-2xl font-bold">{assignments.filter(isSubmitted).length}</p></div></div>
    {!deadlines.length ? <Empty>Lớp chưa có deadline được thiết lập.</Empty> : <div className="space-y-3">{deadlines.map((row, index) => <article key={`${row.allocation.allocationId}:${row.item.logicalActivityId}:${index}`} className="flex flex-col gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:flex-row sm:items-center">
      <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${isSubmitted(row) ? "bg-emerald-100 text-emerald-800" : hasSubmissionHistory(row) && new Date(row.item.effectiveDeadlineAt!).getTime() < now ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-800"}`}>{isSubmitted(row) ? <Check size={19} /> : <Clock3 size={19} />}</span>
      <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-bold">{row.item.title}</h3><span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-medium text-[var(--foreground-muted)]">{row.item.assetType === "ASSIGNMENT" ? "Assignment" : row.item.assetType === "QUIZ" ? "Quiz" : "Flashcard"}</span>{row.item.required && <span className="rounded-full bg-[var(--accent)]/10 px-2.5 py-1 text-xs font-semibold text-[var(--accent)]">Bắt buộc</span>}</div><p className="mt-1 text-sm text-[var(--foreground-muted)]">Hạn {dueDate(row.item.effectiveDeadlineAt)}{row.history.length ? ` · ${row.history.length} lượt ghi nhận` : ""}</p></div>
      <div className="flex shrink-0 flex-wrap items-center gap-3"><ResultPill row={row} /><RowLink row={row} classId={classId} /></div>
    </article>)}</div>}
  </section>;

  return <section className="space-y-5">
    <div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--accent)]">Lịch sử cá nhân</p><h2 className="mt-1 text-2xl font-bold tracking-tight">Bài đã nộp</h2><p className="mt-1 text-sm text-[var(--foreground-muted)]">Mỗi lượt nộp được giữ riêng. Mở bài assignment để xem nội dung, tệp và phản hồi đầy đủ.</p></div>
    <div className="flex flex-wrap gap-3 text-sm"><span className="inline-flex items-center gap-2 rounded-xl bg-[var(--surface)] px-4 py-3"><ClipboardList size={17} className="text-[var(--accent)]" />{submitted.length} lượt nộp</span><span className="inline-flex items-center gap-2 rounded-xl bg-[var(--surface)] px-4 py-3"><Clock3 size={17} className="text-[var(--accent)]" />{submitted.filter(item => isLate(item.row, item.result)).length} lượt muộn</span><span className="inline-flex items-center gap-2 rounded-xl bg-[var(--surface)] px-4 py-3"><BookOpen size={17} className="text-[var(--accent)]" />{outstanding.length} bài bắt buộc còn thiếu</span></div>
    {!submitted.length ? <Empty>Bạn chưa có bài nộp nào trong lớp này. Các bài bắt buộc chưa nộp vẫn hiện trong Deadline.</Empty> : <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]"><ul className="divide-y divide-[var(--border)]">{submitted.map(({ row, result, index }) => <li key={`${result.resultId}:${index}`} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--accent)]/10 text-[var(--accent)]">{row.item.assetType === "QUIZ" ? <Activity size={18} /> : <ClipboardList size={18} />}</span><div className="min-w-0 flex-1"><h3 className="truncate font-bold">{row.item.title}</h3><p className="mt-1 text-sm text-[var(--foreground-muted)]">{row.item.assetType === "QUIZ" ? "Quiz" : "Assignment"} · {result.recordedAt ? dueDate(result.recordedAt) : "Thời điểm chưa có"}{result.round ? ` · Lượt ${result.round}` : ""}{result.score ? ` · Điểm ${result.score}` : ""}</p></div><ResultPill row={row} /><Link to={assignmentUrl(classId, row.allocation)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent)] hover:underline">Xem bài đã nộp <ExternalLink size={14} /></Link></li>)}</ul></div>}
  </section>;
}
