import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { LoadingState } from "../components/Spinner/Spinner";
import RoadmapViewer from "../features/roadmap/RoadmapViewer";
import { convertToEdges, convertToTopics } from "../features/roadmap/utils/convert-data";
import { RoadmapService } from "../service/roadmap.service";
import type { RoadmapPublishedResponse } from "../types/dto/roadmap.dto";
import type { Edge, Node } from "@xyflow/react";

export default function PublishedRoadmapPreviewPage() {
  const { id = "" } = useParams();
  const [published, setPublished] = useState<RoadmapPublishedResponse>();
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void RoadmapService.getCurrentPublishedRoadmap(id).then(({ result }) => {
      if (!active || !result) return;
      setPublished(result);
      setNodes(convertToTopics(result.nodes ?? []));
      setEdges(convertToEdges(result.edges ?? []));
    }).catch(() => {
      if (active) setError("Không tải được Published hiện hành. Hãy kiểm tra quyền truy cập hoặc Publish roadmap trước.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  return <main className="flex min-h-screen flex-col bg-ink-50 text-ink-900">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-200 bg-white px-4 py-3 sm:px-6">
      <div><p className="text-xs font-semibold uppercase tracking-wide text-primary-700">Bản đang Published</p><h1 className="text-xl font-bold">{published?.name ?? "Xem trước Published"}</h1></div>
      <Link to={`/roadmap/edt/${encodeURIComponent(id)}`} className="rounded-lg border border-primary-300 px-4 py-2 text-sm font-semibold text-primary-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600">Quay lại Editor</Link>
    </header>
    {loading ? <LoadingState fullScreen={false} label="Đang tải Published…" /> : error ? <p role="alert" className="m-6 rounded-lg bg-red-50 p-4 text-sm text-red-700">{error}</p> : <>
      <section className="border-b border-ink-200 bg-white px-4 py-3 text-sm text-ink-700 sm:px-6">
        <p>Đây là nội dung hiện học sinh nhận được. Các thay đổi chưa Publish trong Draft không xuất hiện ở đây.</p>
        <p className="mt-1 text-xs text-ink-500">Tài nguyên gắn liền: {published?.attachments?.length ?? 0}</p>
      </section>
      <div className="min-h-0 flex-1"><RoadmapViewer nodes={nodes} edges={edges} readOnly contentReadOnly historyReadOnly heightClassName="h-[calc(100vh-130px)]" /></div>
    </>}
  </main>;
}
