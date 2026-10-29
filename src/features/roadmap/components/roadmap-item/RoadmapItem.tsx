import { IoFolder, IoTime } from "react-icons/io5";
import { FiCopy } from "react-icons/fi";
import type { RoadmapResponse } from "../../../../types/dto/roadmap.dto";
import type { UserEmailResponse } from "../../../../types/dto/user.dto";
import { useNavigate } from "react-router-dom";
import React from "react";
import StarDisplay from "../../../../components/StarButton/StarDisplay";

function RoadmapItem({
  roadmap,
  owner,
  variant = "owned",
  onClick,
  onDuplicate,
}: {
  roadmap: RoadmapResponse;
  owner?: UserEmailResponse | null;
  variant?: "owned" | "shared";
  onClick?: (roadmap: RoadmapResponse) => void;
  onDuplicate?: (roadmap: RoadmapResponse) => void;
}) {
  const navigate = useNavigate();
  const handleClickRoadmap = (item: RoadmapResponse) => () => {
    if (onClick) {
      onClick(item);
      return;
    }

    navigate(`/roadmap/${item.id}`);
  };

  const gradientColors =
    variant === "owned" ? "bg-primary-500/20" : "bg-sky-500/18";

  const accentColor = variant === "owned" ? "text-primary-400" : "text-sky-500";
  const borderHover =
    variant === "owned"
      ? "hover:border-primary-500/50"
      : "hover:border-sky-500/40";

  return (
    <div
      className={`group relative bg-white p-6 rounded-2xl cursor-pointer shadow-md ${borderHover} 
      transition-all duration-300 hover:shadow-xl hover:shadow-black/20 hover:-translate-y-1`}
      onClick={handleClickRoadmap(roadmap)}
    >
      {/* Color overlay */}
      <div
        className={`absolute inset-0 ${gradientColors} rounded-2xl opacity-70 
            group-hover:opacity-100 transition-opacity`}
      ></div>

      <div className="relative">
        {/* Category Badge */}
        <div className="flex items-center justify-between mb-3">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-white ${accentColor}`}
          >
            <IoFolder className="w-3 h-3" />
            {roadmap.category?.name ?? "Uncategorized"}
          </span>

          <div className="flex flex-row gap-4">
            <StarDisplay size="sm" showCount totalStar={roadmap.totalStar ?? 0} isStarred={roadmap.starred ?? false} />

            {variant === "shared" && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-sky-500/15 text-sky-600">
                Shared
              </span>
            )}
          </div>
        </div>

        {/* Title */}
        <h3 className="text-black text-lg font-bold mb-3 line-clamp-2 group-hover:text-[#0369a1] transition-colors">
          {roadmap.name}
        </h3>

        {/* Description placeholder */}
        {roadmap.description && (
          <p className="text-ink-500 text-sm mb-4 line-clamp-2">
            {roadmap.description}
          </p>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between pt-4 border-t border-ink-800/50">
          <div className="flex items-center gap-2">
            <img
              src={owner?.avatar || "/images/avatar.jpg"}
              className="rounded-full w-7 h-7 border-2 border-ink-700"
              alt={owner?.name ?? "Owner"}
              onError={(e) => { (e.target as HTMLImageElement).src = "/images/avatar.jpg"; }}
            />
            <div>
              <p className="text-black text-sm font-medium">
                {owner?.name ?? owner?.name}
              </p>
              <p className="text-ink-500 text-xs">
                {variant === "owned" ? "Owner" : "Shared by"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {variant === "owned" && onDuplicate && (
              <button
                type="button"
                aria-label={`Duplicate ${roadmap.name}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onDuplicate(roadmap);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-primary-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-primary-800 transition-colors hover:bg-primary-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
              >
                <FiCopy className="h-3.5 w-3.5" />
                Duplicate
              </button>
            )}
            <div className="flex items-center gap-1.5 text-ink-500 text-xs">
              <IoTime className="w-3.5 h-3.5" />
              <span>Updated recently</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default React.memo(RoadmapItem);
