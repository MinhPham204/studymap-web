import { useEffect, useState, type ReactNode } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { allocationService } from "../classes/allocation.service";
import { classError, classroomService } from "../classes/class.service";
import { studyService } from "../classes/study.service";
import { AssignedRoadmapContext, type AssignedRoadmapContextValue } from "./assigned-roadmap";

export default function AssignedRoadmapBoundary({ children }: { children: ReactNode }) {
  const { id } = useParams();
  const [params] = useSearchParams();
  const classId = params.get("classId"); const allocationId = params.get("allocationId");
  const legacy = params.get("legacyAllocation") === "true";
  const requestKey = `${id}:${classId}:${allocationId}`;
  const [state, setState] = useState<{ key: string; value?: AssignedRoadmapContextValue; error?: string }>({ key: "" });
  useEffect(() => {
    if (!legacy) return;
    let active = true;
    async function load() {
      try {
        if (!classId || !allocationId) throw new Error("Liên kết giao học thiếu thông tin lớp hoặc lần giao.");
        const [allocation, classroom] = await Promise.all([allocationService.detail(classId, allocationId), classroomService.get(classId)]);
        if (allocation.roadmapId !== id) throw new Error("Roadmap không thuộc lần giao này.");
        if (!allocation.started && !classroom.owner) throw new Error(`Roadmap bắt đầu vào ${new Date(allocation.schedule.startsAt).toLocaleString()}.`);
        const [plan, progress, manualTracking] = await Promise.all([studyService.plan(allocation), classroom.owner ? Promise.resolve(null) : studyService.progress(allocation), classroom.owner ? Promise.resolve([]) : studyService.tracking(allocation)]);
        async function refresh() {
          const [updatedPlan, updatedProgress, updatedTracking] = await Promise.all([studyService.plan(allocation), classroom.owner ? Promise.resolve(null) : studyService.progress(allocation), classroom.owner ? Promise.resolve([]) : studyService.tracking(allocation)]);
          if (active) setState(previous => previous.value ? { key: requestKey, value: { ...previous.value, plan: updatedPlan, progress: updatedProgress, manualTracking: updatedTracking } } : previous);
        }
        if (active) setState({ key: requestKey, value: { allocation, owner: classroom.owner, className: classroom.name, plan, progress, manualTracking, refresh } });
      } catch (error) { if (active) setState({ key: requestKey, error: classError(error) }); }
    }
    void load(); return () => { active = false; };
  }, [id, classId, allocationId, requestKey, legacy]);
  if (!legacy) {
    if (!!classId !== !!allocationId) return <p role="alert">Liên kết giao học thiếu thông tin lớp hoặc lần giao.</p>;
    return children;
  }
  if (state.key !== requestKey || (!state.value && !state.error)) return <p role="status" className="p-8">Đang mở roadmap được giao…</p>;
  if (state.error) return <div className="p-8"><p role="alert">{state.error}</p><a href="/dashboard">Về tab Roadmap</a></div>;
  return <AssignedRoadmapContext.Provider value={state.value ?? null}>{children}</AssignedRoadmapContext.Provider>;
}
