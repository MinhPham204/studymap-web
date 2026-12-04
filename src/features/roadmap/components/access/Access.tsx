import { IoCloseSharp } from "react-icons/io5";
import { MdInsertLink } from "react-icons/md";
import { PiStudent, PiChalkboardTeacher } from "react-icons/pi";
import GroupContent from "./GroupContent";
import { useState } from "react";
import { toast } from "react-toastify";
import DirectionalTabPanel from "../../../../components/Transitions/DirectionalTabPanel";
import { RoadmapService } from "../../../../service/roadmap.service";
import { AccessStatusRoadmapEnum, type AccessStatusRoadmap } from "../../../../types/dto/roadmap.dto";

type RoleTab = "STUDENT" | "TEACHER";

function Access({
  roadmapId,
  setOpen,
  currentScope,
  onScopeUpdated,
}: {
  roadmapId: string;
  setOpen: (open: boolean) => void;
  currentScope?: AccessStatusRoadmap;
  onScopeUpdated?: (scope: AccessStatusRoadmap) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<RoleTab>("STUDENT");
  const [isUpdatingScope, setIsUpdatingScope] = useState(false);
  const isPublished = currentScope === AccessStatusRoadmapEnum.PUBLIC;

  const handleTogglePublish = async () => {
    const nextScope = isPublished
      ? AccessStatusRoadmapEnum.GROUP
      : AccessStatusRoadmapEnum.PUBLIC;

    try {
      setIsUpdatingScope(true);
      const response = await RoadmapService.updateRoadmapScope(roadmapId, nextScope);
      onScopeUpdated?.((response.result?.scope as AccessStatusRoadmap) ?? nextScope);
      toast.success(
        nextScope === AccessStatusRoadmapEnum.PUBLIC
          ? "Roadmap published to community."
          : "Roadmap removed from community.",
      );
    } catch (error) {
      console.error("Failed to update roadmap scope", error);
      toast.error("Could not update community visibility.");
    } finally {
      setIsUpdatingScope(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl p-6 flex flex-col w-[750px] max-h-[85vh] gap-5 shadow-2xl">
      {/* Header */}
      <div className="flex flex-row justify-between items-start">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-semibold text-ink-800">
              Sharing roadmap
            </h2>
          </div>
          <p className="text-ink-500 text-sm mt-1">
            Manage who can access this roadmap
          </p>
        </div>
        <button
          onClick={() => setOpen(false)}
          className="p-2 rounded-lg hover:bg-ink-100 transition-colors"
        >
          <IoCloseSharp className="w-5 h-5 text-ink-500" />
        </button>
      </div>

      <div className="rounded-xl border border-primary-100 bg-primary-50 p-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-ink-900">
              Community visibility
            </h3>
            <p className="mt-1 text-sm text-ink-600">
              {isPublished
                ? "This roadmap is public and visible in the community tab."
                : "Only invited members can see this roadmap right now."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleTogglePublish()}
            disabled={isUpdatingScope}
            className="rounded-xl border border-ink-900 px-4 py-2 text-sm font-medium text-ink-900 transition-colors hover:bg-ink-900 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isUpdatingScope
              ? "Saving..."
              : isPublished
                ? "Unpublish"
                : "Publish"}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-row gap-3">
        <button
          onClick={() => setActiveTab("STUDENT")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${
            activeTab === "STUDENT"
              ? "border-2 border-primary-500 bg-primary-50 text-primary-700"
              : "border border-ink-200 text-ink-500 hover:bg-ink-50"
          }`}
        >
          <PiStudent className="w-5 h-5" />
          <span>Students</span>
        </button>
        <button
          onClick={() => setActiveTab("TEACHER")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${
            activeTab === "TEACHER"
              ? "border-2 border-primary-500 bg-primary-50 text-primary-700"
              : "border border-ink-200 text-ink-500 hover:bg-ink-50"
          }`}
        >
          <PiChalkboardTeacher className="w-5 h-5" />
          <span>Teachers</span>
        </button>
      </div>

      {/* Content Area */}
      <div className="w-full flex-1 min-h-0 bg-ink-50 border border-ink-200 rounded-xl p-4">
        <DirectionalTabPanel activeIndex={activeTab === "STUDENT" ? 0 : 1}>
          <GroupContent roadmapId={roadmapId} roleFilter={activeTab} />
        </DirectionalTabPanel>
      </div>

      {/* Footer */}
      <div className="flex flex-row justify-between items-center pt-2">
        <button
          onClick={() => {
            const currentUrl = window.location.href;
            navigator.clipboard
              .writeText(currentUrl)
              .then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              })
              .catch((err) => {
                console.error("Failed to copy: ", err);
              });
          }}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-ink-200 text-ink-600 hover:bg-ink-50 transition-colors"
        >
          <MdInsertLink className="w-5 h-5" />
          <span
            className={`font-medium text-sm ${copied ? "text-green-600" : "text-ink-600"}`}
          >
            {copied ? "Copied!" : "Copy link"}
          </span>
        </button>
        <button
          onClick={() => setOpen(false)}
          className="px-6 py-2.5 border border-ink-900 text-ink-900 font-medium text-sm rounded-xl hover:bg-ink-900 hover:text-white transition-colors"
        >
          Done
        </button>
      </div>
    </div>
  );
}

export default Access;
