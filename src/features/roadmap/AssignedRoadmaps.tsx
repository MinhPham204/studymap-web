import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { allocationService, type AssignedRoadmap } from "../classes/allocation.service";
import { classError } from "../classes/class.service";
import { useAppSelector } from "../../store/hooks";
import RoadmapItem from "./components/roadmap-item/RoadmapItem";
import { assignedRoadmapUrl } from "./assigned-roadmap";

export default function AssignedRoadmaps({ search = "" }: { search?: string }) {
  const userId = useAppSelector(state => state.auth.user.profile?.id);
  const [items, setItems] = useState<AssignedRoadmap[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    let active = true; let request = 0; setItems([]); setError("");
    if (!userId) return;
    function load() {
      const currentRequest = ++request;
      setLoading(true);
      allocationService.assigned().then(rows => { if (active && currentRequest === request) { setItems(rows); setError(""); } })
        .catch(e => { if (active && currentRequest === request) { setItems([]); setError(classError(e)); } })
        .finally(() => { if (active && currentRequest === request) setLoading(false); });
    }
    load(); window.addEventListener("focus", load);
    return () => { active = false; window.removeEventListener("focus", load); };
  }, [userId]);
  const visible = items.filter(a => `${a.name} ${a.className}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
  return <div className="space-y-3 mb-5">
    {loading && <p role="status">Đang tải roadmap được giao…</p>}
    {error && <p role="alert">Không tải được roadmap được giao: {error}</p>}
    <div className="grid lg:grid-cols-3 md:grid-cols-2 gap-5">{visible.map(a => <div key={a.allocationId}>
      <p className="mb-2 text-sm font-medium">Lớp {a.className} · {a.started ? a.schedule.deadline ? `Hạn ${new Date(a.schedule.deadline).toLocaleString()}` : "Không có hạn" : `Bắt đầu ${new Date(a.schedule.startsAt).toLocaleString()}`}</p>
      <RoadmapItem variant="shared" roadmap={{ id: a.roadmapId, name: a.name, ownerId: "", nodes: [], edges: [], category: null, scope: "GROUP", totalStar: 0 }} onClick={() => navigate(assignedRoadmapUrl(a))} />
    </div>)}</div>
  </div>;
}
