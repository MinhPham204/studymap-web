import { HiCheck, HiLockClosed, HiOutlineBookmark, HiOutlineClock, HiOutlineArrowPath } from "react-icons/hi2";
import heroImage from "../../assets/home/hero-studymap.jpg";

/*
 * Illustrative product previews for the Home page, built from theme tokens.
 * Content is sample UI, not live data.
 */

type NodeState = "done" | "current" | "upcoming";

const roadmapNodes: { label: string; state: NodeState }[] = [
  { label: "Arrays", state: "done" },
  { label: "Linked lists", state: "done" },
  { label: "Stacks & queues", state: "current" },
  { label: "Trees", state: "upcoming" },
  { label: "Graphs", state: "upcoming" },
];

const quizOptions = [
  { key: "A", label: "enqueue()" },
  { key: "B", label: "pop()", selected: true },
  { key: "C", label: "shift()" },
  { key: "D", label: "peek()" },
];

function WindowBar({ title, badge }: { title: string; badge?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <span aria-hidden="true" className="flex shrink-0 gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-ink-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-ink-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-ink-300" />
        </span>
        <span className="truncate text-sm font-semibold text-[var(--foreground)]">{title}</span>
      </div>
      {badge && (
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] px-2.5 py-0.5 text-xs font-semibold text-[var(--foreground)]">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-success-500" />
          {badge}
        </span>
      )}
    </div>
  );
}

function RoadmapNode({ label, state, last }: { label: string; state: NodeState; last: boolean }) {
  return (
    <li className="relative flex items-center gap-3 pb-4 last:pb-0">
      {!last && (
        <span
          aria-hidden="true"
          className={`absolute left-[13px] top-7 h-[calc(100%-1.25rem)] w-0.5 ${state === "done" ? "bg-primary-300" : "bg-[var(--border)]"}`}
        />
      )}
      <span
        className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${
          state === "done"
            ? "border-primary-600 bg-primary-600 text-white"
            : state === "current"
              ? "border-primary-600 bg-[var(--surface)] text-primary-700 ring-4 ring-primary-100"
              : "border-[var(--border-strong)] bg-[var(--surface)] text-ink-400"
        }`}
      >
        {state === "done" ? (
          <HiCheck className="h-4 w-4" />
        ) : state === "current" ? (
          <span className="h-2 w-2 rounded-full bg-primary-600" />
        ) : (
          <HiLockClosed className="h-3 w-3" />
        )}
      </span>
      <span className="min-w-0">
        <span
          className={`block truncate text-sm ${
            state === "upcoming" ? "text-[var(--foreground-muted)]" : "font-semibold text-[var(--foreground)]"
          }`}
        >
          {label}
        </span>
        <span className="block text-xs text-[var(--foreground-muted)]">
          {state === "done" ? "Completed" : state === "current" ? "In progress" : "Up next"}
        </span>
      </span>
    </li>
  );
}

/** Hero stage: a large illustration with floating roadmap, knowledge check and class progress panels. */
export function HeroShowcase() {
  const panel = "rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] shadow-xl shadow-ink-900/10 lg:absolute";
  const float = "lg:motion-safe:[animation:float_6s_ease-in-out_infinite]";

  return (
    <div className="relative mx-auto w-full max-w-5xl lg:pb-24">
      <img
        src={heroImage}
        alt="A teacher and students following a learning path with milestones toward a flag"
        width={1600}
        height={800}
        fetchPriority="high"
        className="aspect-[3/2] w-full rounded-2xl border border-[var(--border)] object-cover object-center shadow-2xl shadow-ink-900/10 sm:aspect-[2/1] lg:mx-auto lg:w-[88%]"
      />

      <div
        role="img"
        aria-label="Preview of a StudyMap roadmap, a teacher-reviewed knowledge check and class progress"
        className="mt-4 grid items-start gap-4 sm:grid-cols-2 lg:mt-0 lg:block"
      >
        <div className={`${panel} ${float} overflow-hidden lg:left-0 lg:top-10 lg:w-60`}>
          <WindowBar title="Week 3 roadmap" />
          <ol className="p-4">
            {roadmapNodes.map((node, index) => (
              <RoadmapNode key={node.label} {...node} last={index === roadmapNodes.length - 1} />
            ))}
          </ol>
        </div>

        <div className={`${panel} ${float} p-4 lg:bottom-0 lg:right-0 lg:w-72 lg:[animation-delay:1.5s]`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-primary-700">Knowledge check</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-primary-50 px-2 py-0.5 text-[11px] font-semibold text-primary-800">
              <HiCheck className="h-3 w-3" aria-hidden="true" />
              Teacher reviewed
            </span>
          </div>
          <p className="mt-3 text-sm font-semibold leading-snug text-[var(--foreground)]">
            Which operation removes the most recently added item from a stack?
          </p>
          <ul className="mt-3 flex flex-col gap-2">
            {quizOptions.map((option) => (
              <li
                key={option.key}
                className={`flex items-center gap-2.5 rounded-lg border px-3 py-1.5 text-sm ${
                  option.selected
                    ? "border-primary-600 bg-primary-50 font-semibold text-primary-800"
                    : "border-[var(--border)] text-[var(--foreground-muted)]"
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                    option.selected ? "bg-primary-600 text-white" : "bg-[var(--surface-muted)] text-[var(--foreground-muted)]"
                  }`}
                >
                  {option.key}
                </span>
                <span className="text-[13px]">{option.label}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className={`${panel} p-4 sm:col-span-2 lg:bottom-4 lg:left-[27%] lg:w-64`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[var(--foreground)]">Class 10A1</span>
            <span className="inline-flex items-center gap-1 text-xs text-[var(--foreground-muted)]">
              <HiOutlineClock className="h-3.5 w-3.5" aria-hidden="true" />
              Due Friday
            </span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--surface-muted)]">
            <div className="h-full w-3/4 rounded-full bg-primary-600" />
          </div>
          <p className="mt-2 text-xs text-[var(--foreground-muted)]">18 of 24 students on track</p>
        </div>
      </div>
    </div>
  );
}

const reviewRows = [
  { text: "What is the time complexity of push() on an array-backed stack?", status: "Approved" },
  { text: "Which structure follows First-In, First-Out order?", status: "Approved" },
  { text: "Explain when a circular queue is preferable to a linear one.", status: "Needs edit" },
  { text: "Identify the base case in a recursive tree traversal.", status: "Draft" },
] as const;

const statusDot: Record<(typeof reviewRows)[number]["status"], string> = {
  Approved: "bg-success-500",
  "Needs edit": "bg-warning-500",
  Draft: "bg-ink-400",
};

/** Teacher tab preview: reviewing AI-generated questions before publishing. */
export function TeacherReviewMock() {
  return (
    <div
      role="img"
      aria-label="Preview of a teacher reviewing AI-generated questions before publishing"
      className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xl shadow-ink-900/5"
    >
      <WindowBar title="AI questions · Stacks & queues" />
      <ul className="divide-y divide-[var(--border)]">
        {reviewRows.map((row) => (
          <li key={row.text} className="flex items-start justify-between gap-3 px-4 py-3">
            <span className="text-sm leading-snug text-[var(--foreground)]">{row.text}</span>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] px-2.5 py-0.5 text-xs font-semibold text-[var(--foreground)]">
              <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${statusDot[row.status]}`} />
              {row.status}
            </span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3">
        <span className="text-xs text-[var(--foreground-muted)]">2 approved · 1 needs edit · 1 draft</span>
        <span className="rounded-lg bg-accent-500 px-3 py-1.5 text-xs font-semibold text-white">Publish approved</span>
      </div>
    </div>
  );
}

const learningRows = [
  { icon: HiOutlineArrowPath, kicker: "Continue", title: "Stacks & queues", meta: "Data Structures", progress: 60 },
  { icon: HiOutlineClock, kicker: "Due Friday", title: "Knowledge check · Week 3", meta: "Class 10A1" },
  { icon: HiOutlineArrowPath, kicker: "Needs review", title: "Linked lists", meta: "Marked for review" },
  { icon: HiOutlineBookmark, kicker: "Bookmarked", title: "Big-O cheat sheet", meta: "Saved resource" },
];

/** Student tab preview: the My Learning space. */
export function StudentLearningMock() {
  return (
    <div
      role="img"
      aria-label="Preview of a student's My Learning space with progress, deadlines and saved items"
      className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xl shadow-ink-900/5"
    >
      <WindowBar title="My Learning" />
      <ul className="divide-y divide-[var(--border)]">
        {learningRows.map((row) => (
          <li key={row.title} className="flex items-center gap-3 px-4 py-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-700">
              <row.icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold uppercase tracking-wide text-primary-700">{row.kicker}</span>
              <span className="block truncate text-sm font-semibold text-[var(--foreground)]">{row.title}</span>
              <span className="block text-xs text-[var(--foreground-muted)]">{row.meta}</span>
            </span>
            {row.progress !== undefined && (
              <span className="flex w-20 shrink-0 flex-col items-end gap-1">
                <span className="text-xs font-semibold text-[var(--foreground)]">{row.progress}%</span>
                <span className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                  <span className="block h-full rounded-full bg-primary-600" style={{ width: `${row.progress}%` }} />
                </span>
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
