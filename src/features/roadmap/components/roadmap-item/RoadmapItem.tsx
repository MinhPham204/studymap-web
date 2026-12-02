import { IoCloudDoneOutline } from "react-icons/io5";
import type { RoadmapResponse } from "../../../../types/dto/roadmap.dto";
import type { UserEmailResponse } from "../../../../types/dto/user.dto";
import { useNavigate } from "react-router-dom";
import React, { useMemo } from "react";
import StarDisplay from "../../../../components/StarButton/StarDisplay";
import RoadmapPreview from "./RoadmapPreview";
import { countPreviewResources, getRoadmapPreviewGraph } from "../../utils/roadmap-preview";
import { getCategoryColor } from "../../utils/roadmap-category-color";
import { formatUpdatedAgo, getProgressPercent } from "../../utils/roadmap-progress";
import { getRoadmapPath, getSourceLabel, getSourceSchedule } from "../../utils/roadmap-source";
import ProgressRing from "./ProgressRing";
import RoadmapSourceList from "./RoadmapSourceList";

function RoadmapItem({
  roadmap,
  owner,
  variant = "owned",
  featured = false,
  onClick,
}: {
  roadmap: RoadmapResponse;
  owner?: UserEmailResponse | null;
  variant?: "owned" | "shared";
  /** Wider layout used for the highlighted card of a list. */
  featured?: boolean;
  onClick?: (roadmap: RoadmapResponse) => void;
}) {
  const navigate = useNavigate();
  const handleClickRoadmap = (item: RoadmapResponse) => () => {
    if (onClick) {
      onClick(item);
      return;
    }

    navigate(getRoadmapPath(item.id, single ?? item));
  };

  const sources = variant === "shared" ? roadmap.sources ?? [] : [];
  // Several sources: the learner picks a row. One source: the whole card opens it, as before.
  const grouped = sources.length > 1;
  const single = sources.length === 1 ? sources[0] : null;
  const singleSchedule = single ? getSourceSchedule(single) : null;
  const locked = singleSchedule?.started === false && !onClick;
  const classLabel = single
    ? single.kind === "CLASS" ? getSourceLabel(single) : null
    : !grouped && roadmap.allocationId ? roadmap.className || "Assigned roadmap" : null;
  const accessLabel = single
    ? single.kind === "CLASS" ? "Assigned" : "Shared directly"
    : roadmap.allocationId ? "Assigned" : "Shared";
  const publishedUnavailable = !grouped && (single ? single.publishedAvailable : roadmap.publishedAvailable) === false
    && single?.kind !== "DIRECT";
  const cardProgress = grouped ? null : single ? single.progress : roadmap.progress;

  const graph = useMemo(() => getRoadmapPreviewGraph(roadmap), [roadmap]);
  // Lists that send no nodes (class assignments) still send them in the preview.
  const topicCount = roadmap.nodes?.length
    ? roadmap.nodes.length
    : Array.isArray(roadmap.preview?.nodes)
      ? roadmap.preview.nodes.length
      : Array.isArray(roadmap.nodes)
        ? 0
        : null;
  const categoryColor = useMemo(() => getCategoryColor(roadmap.category), [roadmap.category]);
  const resourceCount = countPreviewResources(graph);
  const progressPercent = getProgressPercent(cardProgress);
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
        {classLabel && <p className="mb-2 text-xs font-semibold text-[var(--foreground-muted)]">
          Class · {classLabel}
        </p>}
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
          {grouped || locked ? (
            <span className={`break-words ${featured ? "line-clamp-3" : "line-clamp-2"}`}>
              {roadmap.name}
            </span>
          ) : (
            <button
              type="button"
              onClick={handleClickRoadmap(roadmap)}
              className="text-left after:absolute after:inset-0 after:content-[''] focus:outline-none"
            >
              <span className={`break-words ${featured ? "line-clamp-3" : "line-clamp-2"}`}>
                {roadmap.name}
              </span>
            </button>
          )}
        </h3>

        {variant === "shared" && !grouped && <span className="mt-2 text-xs text-[var(--foreground-muted)]">{accessLabel}</span>}
        {singleSchedule?.text ? <p className="mt-1 text-xs font-semibold text-[var(--foreground-muted)]">{singleSchedule.text}</p> : null}
        {publishedUnavailable && <p role="status">Published unavailable</p>}
        {roadmap.description ? (
          <p
            className={`mt-2 text-sm text-[var(--foreground-muted)] ${
              featured ? "line-clamp-4" : "line-clamp-2"
            }`}
          >
            {roadmap.description}
          </p>
        ) : null}

        {progressPercent !== null && cardProgress ? (
          <p className="mt-3 flex items-center gap-2 text-xs font-semibold text-[var(--foreground)]">
            <ProgressRing percent={progressPercent} color={categoryColor.node} />
            <span>{progressPercent}%</span>
            <span className="font-normal text-[var(--foreground-muted)]">
              {cardProgress.done}/{cardProgress.total}
            </span>
          </p>
        ) : null}

        {grouped ? (
          <RoadmapSourceList
            sources={sources}
            roadmapName={roadmap.name}
            color={categoryColor.node}
            onOpen={(source) => (onClick ? onClick(roadmap) : navigate(getRoadmapPath(roadmap.id, source)))}
          />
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
            {variant === "owned" ? (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                  roadmap.hasPublished
                    ? "border-success-500/30 bg-success-500/10 text-success-600"
                    : "border-warning-500/35 bg-warning-500/10 text-warning-600"
                }`}
                aria-label={`Roadmap status: ${roadmap.hasPublished ? "Published" : "Draft"}`}
              >
                {roadmap.hasPublished ? <IoCloudDoneOutline aria-hidden="true" className="h-3.5 w-3.5" /> : <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />}
                {roadmap.hasPublished ? "Published" : "Draft"}
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}

export default React.memo(RoadmapItem);
