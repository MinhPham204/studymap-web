import { useId, useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import type { ClassStudent } from "./class.service";
import ClassMemberAvatar from "./ClassMemberAvatar";

export default function ClassStudentRoster({ students, profiles, count, owner, busy, onRemove, onSelect }: {
  students: ClassStudent[]; profiles?: Record<string, { avatarUrl?: string | null }>; count: number; owner: boolean; busy: boolean; onRemove: (student: ClassStudent) => void; onSelect?: (student: ClassStudent) => void;
}) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const searchId = useId();
  const filtered = students.filter(student => (student.displayName + " " + student.userId).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const pages = Math.max(1, Math.ceil(filtered.length / 10));
  const current = Math.min(page, pages - 1);
  const rows = filtered.slice(current * 10, current * 10 + 10);
  const pageNumbers = Array.from({ length: Math.min(pages, 5) }, (_, index) => Math.max(0, Math.min(current - 2, pages - 5)) + index);
  const control = "rounded-lg border border-[var(--border)] p-2 text-sm font-semibold hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:opacity-40";
  function joined(value: string) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Join date unavailable" : "Joined " + date.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
  }
  return <section aria-labelledby="students-title" className="min-w-0 space-y-4">
    <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="students-title" className="text-xl font-bold">Students ({count})</h2><span className="text-xs text-[var(--foreground-muted)]">All registered learners</span></div>
      <div className="relative"><label htmlFor={searchId} className="sr-only">Search students</label><Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3 top-3 text-[var(--foreground-muted)]"/>
        <input id={searchId} type="search" value={query} onChange={event => { setQuery(event.target.value); setPage(0); }} placeholder="Search by name or ID…" className="w-full rounded-xl bg-[var(--surface-muted)] py-3 pr-3 pl-10 text-sm focus-visible:outline-2 focus-visible:outline-[var(--accent)]"/>
      </div>
    </div>
    <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
      <table className="w-full table-fixed text-left text-sm">
        <thead className="bg-[var(--surface-muted)] text-xs text-[var(--foreground-muted)]"><tr><th scope="col" className="p-4">Student</th><th scope="col" className="hidden w-[38%] p-4 sm:table-cell">Enrolled</th>{owner && <th scope="col" className="w-24 p-4 text-right">Action</th>}</tr></thead>
        <tbody>{rows.map(student => <tr key={student.userId} className="border-t border-[var(--border)] hover:bg-[var(--surface-muted)]/50">
          <td className="p-4"><div className="flex items-center gap-3"><ClassMemberAvatar name={student.displayName} src={profiles?.[student.userId]?.avatarUrl}/><div className="min-w-0"><button type="button" onClick={() => onSelect?.(student)} className="wrap-anywhere text-left font-semibold text-[var(--accent)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{student.displayName}</button><p className="mt-1 break-all font-mono text-[11px] text-[var(--foreground-muted)]">ID: •••{student.userId.slice(-3)}</p><p className="mt-1 text-xs text-[var(--foreground-muted)] sm:hidden">{joined(student.joinedAt)}</p></div></div></td>
          <td className="hidden p-4 text-xs text-[var(--foreground-muted)] sm:table-cell">{joined(student.joinedAt)}</td>
          {owner && <td className="p-3 text-right">{onSelect && <button type="button" onClick={() => onSelect(student)} className="mr-2 rounded-lg px-2 py-2 text-sm font-semibold text-[var(--accent)] hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]">Progress</button>}<button type="button" disabled={busy} aria-label={"Remove " + student.displayName} onClick={() => onRemove(student)} className="rounded-lg px-2 py-2 text-sm font-medium text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-600 disabled:opacity-50 dark:text-red-300 dark:hover:bg-red-950">Remove</button></td>}
        </tr>)}</tbody>
      </table>
      {!rows.length && <div role="status" className="space-y-2 p-6 text-center text-sm text-[var(--foreground-muted)]"><p>{students.length ? "No students match your search." : "No students have joined yet."}</p>{query && <button type="button" onClick={() => { setQuery(""); setPage(0); }} className="font-semibold text-[var(--accent)] underline">Clear search</button>}</div>}
      {filtered.length > 0 && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] bg-[var(--surface-muted)]/40 p-4">
        <p role="status" className="text-xs text-[var(--foreground-muted)]">Showing {current * 10 + 1}–{current * 10 + rows.length} of {filtered.length} students</p>
        {pages > 1 && <nav aria-label="Student pages" className="flex flex-wrap items-center gap-1">
          <button type="button" aria-label="Previous student page" disabled={current === 0} onClick={() => setPage(current - 1)} className={control}><ChevronLeft size={15} aria-hidden="true"/></button>
          {pageNumbers.map(number => <button type="button" key={number} aria-label={"Student page " + (number + 1)} aria-current={number === current ? "page" : undefined} onClick={() => setPage(number)} className={control + (number === current ? " bg-[var(--accent)] text-[var(--accent-fg)]" : "")}>{number + 1}</button>)}
          <button type="button" aria-label="Next student page" disabled={current === pages - 1} onClick={() => setPage(current + 1)} className={control}><ChevronRight size={15} aria-hidden="true"/></button>
        </nav>}
      </div>}
    </div>
  </section>;
}
