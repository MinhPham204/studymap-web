import { FiCopy } from "react-icons/fi";
import type { RoadmapResponse } from "../../../../types/dto/roadmap.dto";
import type { UserEmailResponse } from "../../../../types/dto/user.dto";
import { useNavigate } from "react-router-dom";
import React, { useMemo } from "react";
import StarDisplay from "../../../../components/StarButton/StarDisplay";
import RoadmapPreview from "./RoadmapPreview";
import { countPreviewResources, getRoadmapPreviewGraph } from "../../utils/roadmap-preview";
import { getCategoryColor } from "../../utils/roadmap-category-color";
import { formatUpdatedAgo, getProgressPercent } from "../../utils/roadmap-progress";

/** Small ring showing completed share; decorative, the percentage is also written as text. */
function ProgressRing({ percent, color }: { percent: number; color: string }) {
  const radius = 8;
  const circumference = 2 * Math.PI * radius;
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" className="shrink-0 -rotate-90">
      <circle cx="10" cy="10" r={radius} fill="none" strokeWidth="2.5" className="stroke-ink-200" />
      <circle
        cx="10"
        cy="10"
        r={radius}
        fill="none"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - percent / 100)}
        stroke={color}
      />
    </svg>
  );
}

function RoadmapItem({
  roadmap,
  owner,
  variant = "owned",
  featured = false,
  onClick,
  onDuplicate,
}: {
  roadmap: RoadmapResponse;
  owner?: UserEmailResponse | null;
  variant?: "owned" | "shared";
  /** Wider layout used for the highlighted card of a list. */
  featured?: boolean;
  onClick?: (roadmap: RoadmapResponse) => void;
  onDuplicate?: (roadmap: RoadmapResponse) => void;
}) {
  const navigate = useNavigate();
  const handleClickRoadmap = (item: RoadmapResponse) => () => {
    if (onClick) {
      onClick(item);
      return;
    }

    navigate(variant === "owned" ? `/roadmap/edt/${item.id}` : `/roadmap/${item.id}`);
  };

  const graph = useMemo(() => getRoadmapPreviewGraph(roadmap), [roadmap]);
  const topicCount = Array.isArray(roadmap.nodes)
    ? roadmap.nodes.length
    : Array.isArray(roadmap.preview?.nodes)
      ? roadmap.preview.nodes.length
      : null;
  const categoryColor = useMemo(() => getCategoryColor(roadmap.category), [roadmap.category]);
  const resourceCount = countPreviewResources(graph);
  const progressPercent = getProgressPercent(roadmap.progress);
  const updatedText = formatUpdatedAgo(roadmap.updatedAt);
  const categoryName = roadmap.category?.name ?? "Uncategorized";
  const ownerName = owner?.name?.trim();

  return (
    <article
      className={`group relative flex overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] transition-colors hover:border-primary-500 has-[:focus-visible]:border-primary-500 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary-500/30 ${
        featured ? "flex-col md:flex-row" : "flex-col"
      }`}
    >
      <div
        className={`relative aspect-video shrink-0 overflow-hidden border-[var(--border)] ${
          featured ? "border-b md:w-3/5 md:border-b-0 md:border-r" : "border-b"
        }`}
      >
        <RoadmapPreview graph={graph} name={roadmap.name} color={categoryColor} fallbackLabel={categoryName} />
        <span
          aria-hidden="true"
          data-testid="category-strip"
          className="absolute inset-x-0 bottom-0 h-[3px]"
          style={{ backgroundColor: categoryColor.node }}
        />
      </div>

      <div className={`flex min-w-0 flex-1 flex-col p-5 ${featured ? "md:p-8" : ""}`}>
        <p
          data-testid="category-label"
          className="text-[11px] font-bold uppercase tracking-[0.08em]"
          style={{ color: categoryColor.text }}
        >
          {categoryName}
        </p>

        <h3
          className={`mt-1.5 font-bold leading-snug text-[var(--foreground)] ${
            featured ? "text-2xl" : "text-lg"
          }`}
        >
          <button
            type="button"
            onClick={handleClickRoadmap(roadmap)}
            className="text-left after:absolute after:inset-0 after:content-[''] focus:outline-none"
          >
            <span className={`break-words ${featured ? "line-clamp-3" : "line-clamp-2"}`}>
              {roadmap.name}
            </span>
          </button>
        </h3>

        {roadmap.description ? (
          <p
            className={`mt-2 text-sm text-[var(--foreground-muted)] ${
              featured ? "line-clamp-4" : "line-clamp-2"
            }`}
          >
            {roadmap.description}
          </p>
        ) : null}

        {progressPercent !== null && roadmap.progress ? (
          <p className="mt-3 flex items-center gap-2 text-xs font-semibold text-[var(--foreground)]">
            <ProgressRing percent={progressPercent} color={categoryColor.node} />
            <span>{progressPercent}%</span>
            <span className="font-normal text-[var(--foreground-muted)]">
              {roadmap.progress.done}/{roadmap.progress.total}
            </span>
          </p>
        ) : null}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-4">
          <p className="flex min-w-0 items-center gap-2 text-xs text-[var(--foreground-muted)]">
            {ownerName ? (
              <>
                <img
                  src={owner?.avatar || "/images/avatar.jpg"}
                  alt=""
                  className="h-5 w-5 shrink-0 rounded-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = "/images/avatar.jpg";
                  }}
                />
                <span className="truncate font-semibold text-[var(--foreground)]">{ownerName}</span>
              </>
            ) : null}
            {topicCount !== null ? (
              <span className="shrink-0">
                {ownerName ? "· " : ""}
                {topicCount} {topicCount === 1 ? "topic" : "topics"}
              </span>
            ) : null}
            {resourceCount > 0 ? (
              <span className="shrink-0">
                {ownerName || topicCount !== null ? "· " : ""}
                {resourceCount} {resourceCount === 1 ? "resource" : "resources"}
              </span>
            ) : null}
            {updatedText ? (
              <span className="shrink-0">
                {ownerName || topicCount !== null ? "· " : ""}
                {updatedText}
              </span>
            ) : null}
          </p>

          <div className="flex items-center gap-3">
            <StarDisplay
              size="sm"
              showCount
              totalStar={roadmap.totalStar ?? 0}
              isStarred={roadmap.starred ?? false}
            />
            {variant === "owned" && onDuplicate ? (
              <button
                type="button"
                aria-label={`Duplicate ${roadmap.name}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onDuplicate(roadmap);
                }}
                className="relative z-10 inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--foreground)] transition-colors hover:border-primary-500 hover:text-accent-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
              >
                <FiCopy className="h-3.5 w-3.5" />
                Duplicate
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}

export default React.memo(RoadmapItem);
