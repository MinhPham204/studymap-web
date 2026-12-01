import { useId, useState } from "react";
import { IoChevronForward } from "react-icons/io5";
import type { RoadmapSource } from "../../../../types/dto/roadmap.dto";
import { getProgressPercent } from "../../utils/roadmap-progress";
import { getSourceKey, getSourceLabel, getSourceSchedule } from "../../utils/roadmap-source";
import ProgressRing from "./ProgressRing";

/** Rows shown before the rest is folded away, so cards of one list keep similar heights. */
const VISIBLE_SOURCES = 2;

/** One row per way of learning a roadmap; each row keeps its own progress, schedule and class context. */
export default function RoadmapSourceList({
  sources,
  roadmapName,
  color,
  onOpen,
}: {
  sources: RoadmapSource[];
  roadmapName: string;
  color: string;
  onOpen: (source: RoadmapSource) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const listId = useId();
  const hidden = sources.length - VISIBLE_SOURCES;
  const visible = expanded ? sources : sources.slice(0, VISIBLE_SOURCES);

  return (
    <div className="mt-3">
      <ul id={listId} aria-label={`Ways to learn ${roadmapName}`} className="flex flex-col gap-2">
        {visible.map((source) => {
          const label = getSourceLabel(source);
          const schedule = getSourceSchedule(source);
          const percent = getProgressPercent(source.progress);
          const details = (
            <>
              <span className="min-w-0 flex-1">
                <span className="block break-words text-xs font-semibold text-[var(--foreground)]">{label}</span>
                {schedule.text ? <span className="block text-xs text-[var(--foreground-muted)]">{schedule.text}</span> : null}
                {source.publishedAvailable === false && source.kind === "CLASS" ? (
                  <span className="block text-xs text-warning-600">Published unavailable</span>
                ) : null}
              </span>
              {percent !== null && source.progress ? (
                <span className="flex shrink-0 items-center gap-1.5 text-xs text-[var(--foreground-muted)]">
                  <ProgressRing percent={percent} color={color} />
                  {source.progress.done}/{source.progress.total}
                </span>
              ) : null}
            </>
          );
          return (
            <li key={getSourceKey(source)}>
              {schedule.started ? (
                <button
                  type="button"
                  onClick={() => onOpen(source)}
                  className="flex w-full items-center gap-3 rounded-xl border border-[var(--border)] px-3 py-2 text-left transition-colors hover:border-primary-500 hover:bg-[var(--surface-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
                >
                  {details}
                  <IoChevronForward aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--foreground-muted)]" />
                </button>
              ) : (
                <div className="flex w-full items-center gap-3 rounded-xl border border-dashed border-[var(--border)] px-3 py-2">
                  {details}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {hidden > 0 ? (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={() => setExpanded((value) => !value)}
          className="mt-2 rounded-lg px-1 text-xs font-semibold text-primary-700 underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
        >
          {expanded ? "Show less" : `+${hidden} more`}
        </button>
      ) : null}
    </div>
  );
}
