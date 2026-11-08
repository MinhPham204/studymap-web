import { IoFolder, IoTime } from "react-icons/io5";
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
}: {
  roadmap: RoadmapResponse;
  owner?: UserEmailResponse | null;
  variant?: "owned" | "shared";
  onClick?: (roadmap: RoadmapResponse) => void;
}) {
  const navigate = useNavigate();
  const handleClickRoadmap = (item: RoadmapResponse) => () => {
    if (onClick) {
      onClick(item);
      return;
    }

    const query = item.classId && item.allocationId
      ? `?${new URLSearchParams({ classId: item.classId, allocationId: item.allocationId })}`
      : "";
    navigate(`/roadmap/${encodeURIComponent(item.id)}${query}`);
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
      role="button"
      tabIndex={0}
      className={`group relative bg-white p-6 rounded-2xl cursor-pointer shadow-md ${borderHover} 
      transition-all duration-300 hover:shadow-xl hover:shadow-black/20 hover:-translate-y-1`}
      onClick={handleClickRoadmap(roadmap)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          handleClickRoadmap(roadmap)();
        }
      }}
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
                {roadmap.allocationId ? "Assigned" : "Shared"}
              </span>
            )}
          </div>
        </div>

        {/* Title */}
        <h3 className="text-black text-lg font-bold mb-3 line-clamp-2 group-hover:text-[#0369a1] transition-colors">
          {roadmap.name}
        </h3>
        {roadmap.className && <p className="text-ink-500 text-sm mb-3">Class: {roadmap.className}</p>}
        {roadmap.publishedAvailable === false && <p className="text-warning-600 text-sm mb-3" role="status">Published unavailable</p>}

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
