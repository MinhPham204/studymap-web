import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Dialog from "@mui/material/Dialog";
import ClassModalTransition from "./ClassModalTransition";
import { Trophy } from "lucide-react";
import { classError, classroomService, type ClassLeaderboardEntry } from "./class.service";

export default function ClassLeaderboardCard({ classId, isOwner }: { classId: string; isOwner: boolean }) {
  const [leaderboardRows, setLeaderboardRows] = useState<ClassLeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardError, setLeaderboardError] = useState("");
  const [leaderboardExpanded, setLeaderboardExpanded] = useState(false);
  const [leaderboardAttempt, setLeaderboardAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLeaderboardLoading(true);
    setLeaderboardError("");
    classroomService.leaderboard(classId)
      .then(rows => { if (active) setLeaderboardRows(rows ?? []); })
      .catch(reason => { if (active) setLeaderboardError(classError(reason)); })
      .finally(() => { if (active) setLeaderboardLoading(false); });
    return () => { active = false; };
  }, [classId, leaderboardAttempt]);

  const rankedStudents = leaderboardRows
    .filter(row => !row.provisional && row.rank !== null)
    .sort((a, b) => a.rank! - b.rank!);
  const displayedLeaderboard = rankedStudents.slice(0, 5);
  const viewLabel = isOwner ? "Teacher view" : "Student view";

  return (
    <>
      <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold"><Trophy size={18} className="text-amber-600" aria-hidden="true"/>Class leaderboard</h2>
            <p className="mt-1 text-sm text-[var(--foreground-muted)]">Combined class score from progress, graded quizzes, graded assignments and on-time work.</p>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--foreground-muted)]">
              <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-sky-500" aria-hidden="true"/>Progress 40%</span>
              <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-violet-500" aria-hidden="true"/>Quiz 30%</span>
              <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-emerald-500" aria-hidden="true"/>Assignment 20%</span>
              <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-amber-500" aria-hidden="true"/>On-time 10%</span>
            </div>
          </div>
          <span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-semibold">{viewLabel}</span>
        </div>
        {leaderboardLoading ? <p role="status" className="mt-4 text-sm text-[var(--foreground-muted)]">Calculating class ranking…</p>
          : leaderboardError ? <p role="alert" className="mt-4 text-sm">{leaderboardError} <button type="button" onClick={() => setLeaderboardAttempt(value => value + 1)} className="font-semibold text-[var(--accent)] underline">Retry</button></p>
          : !rankedStudents.length ? <p role="status" className="mt-4 rounded-xl bg-[var(--surface-muted)] p-4 text-sm text-[var(--foreground-muted)]">Not enough comparable graded data for an official ranking yet. Students with incomplete components are kept provisional.</p>
          : <ol className="mt-4 space-y-2.5">{displayedLeaderboard.map(row => {
              const initials = row.displayName.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() ?? "").join("") || "?";
              const progressContribution = Math.max(0, Math.min(40, (row.learningProgress ?? 0) * 0.4));
              const quizContribution = Math.max(0, Math.min(30, (row.quizPerformance ?? 0) * 0.3));
              const assignmentContribution = Math.max(0, Math.min(20, (row.assignmentPerformance ?? 0) * 0.2));
              const onTimeContribution = Math.max(0, Math.min(10, (row.onTimeCompletion ?? 0) * 0.1));
              const rankBadgeClass = row.rank === 1
                ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40"
                : row.rank === 2
                  ? "bg-slate-500/15 text-slate-700 dark:text-slate-200 border-slate-400/40"
                  : row.rank === 3
                    ? "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/40"
                    : "bg-[var(--surface)] text-[var(--foreground-muted)] border-[var(--border)]";
              return (
                <li key={row.studentId} className={`rounded-xl border px-4 py-3 transition hover:border-[var(--accent)]/40 ${row.rank === 1 ? "border-amber-500/35 bg-amber-500/[0.04]" : "border-[var(--border)] bg-[var(--surface-muted)]/45"}`}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className={`inline-flex h-7 min-w-7 shrink-0 items-center justify-center rounded-lg border px-1.5 text-xs font-bold tabular-nums ${rankBadgeClass}`}>#{row.rank ?? "—"}</span>
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--accent)]/12 text-xs font-bold text-[var(--accent)]" aria-hidden="true">{initials}</span>
                      <div className="min-w-0">
                        {isOwner ? (
                          <Link to={`?section=students&studentId=${encodeURIComponent(row.studentId)}`} className="block truncate text-sm font-semibold hover:text-[var(--accent)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{row.displayName}</Link>
                        ) : (
                          <span className="block truncate text-sm font-semibold">{row.displayName}</span>
                        )}
                        {row.provisional && <p className="text-xs text-amber-700 dark:text-amber-400">Provisional · awaiting comparable results</p>}
                      </div>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <span className="text-base font-extrabold">{row.score === null ? "—" : row.score.toFixed(2)}</span>
                      {row.score !== null && <span className="ml-1 text-xs font-medium text-[var(--foreground-muted)]">/ 100</span>}
                    </div>
                  </div>
                  <div className="mt-2.5 flex h-2 w-full overflow-hidden rounded-full bg-[var(--border)]/70" role="img" aria-label={`Score breakdown for ${row.displayName}`}>
                    <div style={{ width: `${progressContribution}%` }} className="bg-sky-500 transition-[width]" title={`Progress: ${row.learningProgress === null ? "—" : `${row.learningProgress.toFixed(0)}%`}`} />
                    <div style={{ width: `${quizContribution}%` }} className="bg-violet-500 transition-[width]" title={`Quiz: ${row.quizPerformance === null ? "—" : `${row.quizPerformance.toFixed(0)}%`}`} />
                    <div style={{ width: `${assignmentContribution}%` }} className="bg-emerald-500 transition-[width]" title={`Assignment: ${row.assignmentPerformance === null ? "—" : `${row.assignmentPerformance.toFixed(0)}%`}`} />
                    <div style={{ width: `${onTimeContribution}%` }} className="bg-amber-500 transition-[width]" title={`On-time: ${row.onTimeCompletion === null ? "—" : `${row.onTimeCompletion.toFixed(0)}%`}`} />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--foreground-muted)] tabular-nums">
                    <span>Progress {row.learningProgress === null ? "—" : `${row.learningProgress.toFixed(0)}%`}</span>
                    <span>· Quiz {row.quizPerformance === null ? "—" : `${row.quizPerformance.toFixed(0)}%`}</span>
                    <span>· Assign {row.assignmentPerformance === null ? "—" : `${row.assignmentPerformance.toFixed(0)}%`}</span>
                    <span>· On-time {row.onTimeCompletion === null ? "—" : `${row.onTimeCompletion.toFixed(0)}%`}</span>
                  </div>
                </li>
              );
            })}</ol>}
        {!leaderboardLoading && !leaderboardError && leaderboardRows.length > 5 && <button type="button" onClick={() => setLeaderboardExpanded(true)} className="mt-3 rounded-lg px-3 py-2 text-sm font-semibold text-[var(--accent)] hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]">View full leaderboard</button>}
      </article>
      <Dialog open={leaderboardExpanded} onClose={() => setLeaderboardExpanded(false)} fullWidth maxWidth="lg" aria-labelledby="full-leaderboard-title" slots={{ transition: ClassModalTransition }} slotProps={{ paper: { sx: { borderRadius: 4, background: "var(--surface)", color: "var(--foreground)", fontFamily: "inherit" } } }}>
        <div className="space-y-4 p-5 sm:p-7">
          <header>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--foreground-muted)]">{viewLabel} · combined class ranking</p>
            <h2 id="full-leaderboard-title" className="mt-1 text-2xl font-bold">Class leaderboard</h2>
            <p className="mt-2 text-sm text-[var(--foreground-muted)]">40% learning progress · 30% best graded quiz · 20% current graded assignment · 10% on-time work. Provisional students have no official rank.</p>
          </header>
          <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-[var(--surface-muted)] text-xs text-[var(--foreground-muted)]">
                <tr><th className="p-3">Rank</th><th className="p-3">Student</th><th className="p-3">Combined</th><th className="p-3">Progress</th><th className="p-3">Quiz</th><th className="p-3">Assignment</th><th className="p-3">On time</th></tr>
              </thead>
              <tbody>
                {[...leaderboardRows].sort((a, b) => a.provisional === b.provisional ? (a.rank ?? Number.MAX_SAFE_INTEGER) - (b.rank ?? Number.MAX_SAFE_INTEGER) : a.provisional ? 1 : -1).map(row => (
                  <tr key={row.studentId} className="border-t border-[var(--border)]">
                    <td className="p-3 font-bold">{row.rank ?? "—"}</td>
                    <td className="p-3">
                      {isOwner ? (
                        <Link onClick={() => setLeaderboardExpanded(false)} to={`?section=students&studentId=${encodeURIComponent(row.studentId)}`} className="font-semibold text-[var(--accent)] hover:underline">{row.displayName}</Link>
                      ) : (
                        <span className="font-semibold">{row.displayName}</span>
                      )}
                      {row.provisional && <span className="ml-2 text-xs text-amber-700">Provisional</span>}
                    </td>
                    <td className="p-3 font-bold">{row.score === null ? "—" : `${row.score.toFixed(2)} / 100`}</td>
                    <td className="p-3">{row.learningProgress === null ? "—" : `${row.learningProgress.toFixed(2)}%`}</td>
                    <td className="p-3">{row.quizPerformance === null ? "—" : `${row.quizPerformance.toFixed(2)}%`}</td>
                    <td className="p-3">{row.assignmentPerformance === null ? "—" : `${row.assignmentPerformance.toFixed(2)}%`}</td>
                    <td className="p-3">{row.onTimeCompletion === null ? "—" : `${row.onTimeCompletion.toFixed(2)}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex justify-end">
            <button type="button" onClick={() => setLeaderboardExpanded(false)} className="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-semibold hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]">Close</button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
