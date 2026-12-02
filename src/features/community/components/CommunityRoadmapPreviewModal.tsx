import type { Edge, Node } from "@xyflow/react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MyLearningService } from "../../../service/my-learning.service";
import { useAppSelector } from "../../../store/hooks";
import { IoCloseSharp, IoEyeOutline, IoFolderOpenOutline } from "react-icons/io5";
import { LuSparkles } from "react-icons/lu";
import RoadmapViewer from "../../roadmap/RoadmapViewer";
import type { RoadmapResponse } from "../../../types/dto/roadmap.dto";
import type { UserEmailResponse } from "../../../types/dto/user.dto";

function CommunityRoadmapPreviewModal({
  roadmap,
  owner,
  nodes,
  edges,
  onClose,
}: {
  roadmap: RoadmapResponse;
  owner?: UserEmailResponse | null;
  nodes: Node[];
  edges: Edge[];
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const userRole = useAppSelector(state => state.auth.user.profile?.role);
  const canLearn = userRole === "STUDENT" || userRole === "TEACHER";
  const canClone = userRole === "TEACHER" && (roadmap.permission === "OWNER" || roadmap.permission === "EDIT");
  const [started, setStarted] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [learningError, setLearningError] = useState("");
  useEffect(() => {
    let active = true;
    setStarted(null);
    setLearningError("");
    if (!canLearn) { setStarted(false); return () => { active = false; }; }
    MyLearningService.hasStartedRoadmap(roadmap.id).then(response => {
      if (!active) return;
      if (typeof response.result !== "boolean") throw new Error("Missing learning status");
      setStarted(response.result);
    }).catch(() => { if (active) setLearningError("Could not load learning status. Please reopen the preview."); });
    return () => { active = false; };
  }, [canLearn, roadmap.id]);
  const startLearning = async () => {
    if (busy || started === null) return;
    setBusy(true);
    setLearningError("");
    try {
      const response = await MyLearningService.startRoadmap(roadmap.id);
      if (response.result !== true) throw new Error("Start failed");
      navigate(`/roadmap/${encodeURIComponent(roadmap.id)}`);
    } catch {
      setLearningError("Could not start learning. Please try again.");
    } finally { setBusy(false); }
  };
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[260] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Community preview for ${roadmap.name}`}
      onClick={onClose}
    >
      <div
        className="relative flex h-[min(92vh,920px)] w-full max-w-7xl overflow-hidden rounded-[28px] border border-white/60 bg-[linear-gradient(180deg,#f8fbff_0%,#eef6ff_100%)] shadow-[0_28px_90px_rgba(15,23,42,0.24)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex w-full flex-col lg:grid lg:grid-cols-[340px_minmax(0,1fr)]">
          <aside className="border-b border-sky-100 bg-white/88 p-6 backdrop-blur lg:border-b-0 lg:border-r">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-sky-700">
                  <IoEyeOutline className="h-3.5 w-3.5" />
                  Live Preview
                </div>
                <h2 className="mt-4 text-2xl font-bold leading-tight text-slate-900">
                  {roadmap.name}
                </h2>
                <p className="mt-3 text-sm leading-6 text-slate-600">
                  {roadmap.description || "Open nodes to inspect the public learning flow and read each content block in preview mode."}
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="rounded-2xl border border-slate-200 bg-white p-2.5 text-slate-500 transition-colors hover:border-slate-300 hover:text-slate-900 focus:ring-2 focus:ring-sky-400"
                aria-label="Close roadmap preview"
              >
                <IoCloseSharp className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-6 space-y-3">
              <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                  Category
                </p>
                <div className="mt-2 flex items-center gap-2 text-sm font-medium text-slate-800">
                  <IoFolderOpenOutline className="h-4 w-4 text-sky-600" />
                  <span>{roadmap.category?.name ?? "Uncategorized"}</span>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                  Published by
                </p>
                <div className="mt-2 flex items-center gap-3">
                  <img
                    src={owner?.avatar || "/images/avatar.jpg"}
                    alt={owner?.name || "Roadmap owner"}
                    className="h-10 w-10 rounded-full border border-slate-200 object-cover"
                    onError={(event) => {
                      (event.target as HTMLImageElement).src = "/images/avatar.jpg";
                    }}
                  />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {owner?.name || "Community author"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {owner?.email || "Shared publicly on StudyMap"}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 rounded-[24px] border border-sky-100 bg-[linear-gradient(135deg,#e0f2fe_0%,#f8fbff_100%)] p-4">
              <div className="flex items-start gap-3">
                <div className="rounded-2xl bg-white p-2 text-sky-600 shadow-sm">
                  <LuSparkles className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Preview-only canvas
                  </p>
                  <p className="mt-1 text-sm leading-6 text-slate-600">
                    Visitors can zoom, pan, and open node content. Learning progress,
                    quizzes, comments, AI, and teacher/student actions are hidden here.
                  </p>
                </div>
              </div>
            </div>
            {canLearn && <button type="button" onClick={() => void startLearning()} disabled={busy || started === null}
              className="mt-5 w-full rounded-xl bg-primary-700 px-4 py-3 font-semibold text-white disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600">
              {busy ? "Opening…" : started === null ? "Loading learning status…" : started ? "Continue Learning" : "Start Learning"}
            </button>}
            {canClone && <button type="button" onClick={() => { onClose(); navigate(`/roadmap/${encodeURIComponent(roadmap.id)}?clone=published`); }}
              className="mt-2 w-full rounded-xl border border-primary-200 bg-white px-4 py-2.5 font-semibold text-primary-800 hover:bg-primary-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600">
              Clone Roadmap
            </button>}
            {learningError && <p role="alert" className="mt-2 text-sm text-danger-700">{learningError}</p>}
          </aside>

          <main className="min-h-0 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.14),transparent_28%),linear-gradient(180deg,#f8fbff_0%,#eff6ff_100%)] p-3 md:p-4">
            <div className="h-full overflow-hidden rounded-[24px] border border-white/70 bg-white/78 shadow-inner backdrop-blur">
              <RoadmapViewer
                nodes={nodes}
                edges={edges}
                readOnly
                heightClassName="h-full"
              />
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

export default CommunityRoadmapPreviewModal;
