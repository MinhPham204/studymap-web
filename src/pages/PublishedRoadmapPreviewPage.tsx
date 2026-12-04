import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { HiOutlineDocumentText } from "react-icons/hi2";
import MainHeader from "../components/Header/MainHeader";
import { LoadingState } from "../components/Spinner/Spinner";
import RoadmapViewer from "../features/roadmap/RoadmapViewer";
import LearningKitPanel from "../features/roadmap/components/resources/LearningKitPanel";
import { convertToEdges, convertToTopics } from "../features/roadmap/utils/convert-data";
import { useIsRoadmapOwner } from "../features/roadmap/hooks/useIsRoadmapOwner";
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
  const [showLearningKit, setShowLearningKit] = useState(false);
  const [focusRequest, setFocusRequest] = useState<{ nodeId: string; nonce: number } | null>(null);
  const [autoOpenRequest, setAutoOpenRequest] = useState<{ nodeId: string; nonce: number } | null>(null);
  const [owner, setOwner] = useState<{ roadmapId: string; ownerId?: string | null }>();
  const isOwner = useIsRoadmapOwner(owner?.roadmapId === id ? owner.ownerId : undefined);
  const publishedActivityCount = published?.attachments?.length ?? 0;
  const roadmapActivityCount = published?.attachments?.filter((attachment) => attachment.scope === "ROADMAP").length ?? 0;
  const nodeResourceCount = published?.nodes?.reduce((total, node) => total + (node.resources?.length ?? 0), 0) ?? 0;

  useEffect(() => {
    let active = true;
    void RoadmapService.getCurrentPublishedRoadmap(id).then(({ result }) => {
      if (!active || !result) return;
      setPublished(result);
      setNodes(convertToTopics(result.nodes ?? []));
      setEdges(convertToEdges(result.edges ?? []));
    }).catch(() => {
      if (active) setError("Unable to load the current Published roadmap. Check your access or publish the roadmap first.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  // The Published snapshot carries no owner; the Draft does. A failed lookup keeps owner controls hidden.
  useEffect(() => {
    let active = true;
    void RoadmapService.getRoadmapDraft(id).then(({ result }) => {
      if (active) setOwner({ roadmapId: id, ownerId: result?.ownerId });
    }).catch(() => undefined);
    return () => { active = false; };
  }, [id]);

  return (
    <main className="flex h-screen min-h-0 flex-col overflow-hidden bg-ink-50 text-ink-900">
      <MainHeader variant="compact" />
      {showLearningKit && published && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-2 sm:p-5" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setShowLearningKit(false);
        }}>
          <LearningKitPanel
            roadmapId={id}
            roadmapName={published.name}
            isTeacher
            canManagePublished={isOwner}
            publishedSnapshot={published}
            onClose={() => setShowLearningKit(false)}
            onNavigateToNode={(nodeId) => {
              const request = { nodeId, nonce: Date.now() };
              setShowLearningKit(false);
              setFocusRequest(request);
              setAutoOpenRequest(request);
            }}
          />
        </div>
      )}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-ink-200 bg-white px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="text-xl font-bold">
            {published?.name ?? "Published Roadmap Preview"}
          </h1>
          <span className="inline-flex items-center rounded-full border border-primary-200 bg-primary-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-primary-700">
            Published Preview
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to={`/roadmap/edt/${encodeURIComponent(id)}`}
            className="rounded-lg border border-primary-300 px-4 py-2 text-sm font-semibold text-primary-800 transition-colors hover:border-primary-600 hover:bg-primary-700 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
          >
            Back to Editor
          </Link>
        </div>
      </header>
      {loading ? (
        <div className="flex min-h-0 flex-1 items-center justify-center">
          <LoadingState fullScreen={false} label="Loading published roadmap…" />
        </div>
      ) : error ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-6">
          <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
            {error}
          </p>
        </div>
      ) : (
        <>
          <section aria-label="Published roadmap overview" className="shrink-0 border-b border-ink-200 bg-white px-4 py-3 sm:px-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-ink-800">Currently published version</p>
                  {published && <button type="button" onClick={() => setShowLearningKit(true)} className="inline-flex items-center gap-2 rounded-lg border border-primary-200 bg-primary-50 px-3 py-1.5 text-sm font-semibold text-primary-800 shadow-sm transition-colors hover:border-primary-300 hover:bg-primary-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"><HiOutlineDocumentText className="h-4 w-4" />Learning Kit</button>}
                </div>
                <p className="mt-1 text-xs text-ink-500">Changes in Draft won&apos;t appear until published. Learning Kit organizes activities at roadmap level and by node.</p>
                <p className="mt-1 text-xs font-medium text-ink-600">{publishedActivityCount} published activities · {roadmapActivityCount} at roadmap level · {nodeResourceCount} node resources</p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <span className="rounded-full border border-ink-200 bg-ink-50 px-3 py-1.5 text-xs font-semibold text-ink-600">Learner progress is hidden in preview</span>
              </div>
            </div>
          </section>
          <div className="min-h-0 flex-1">
            <RoadmapViewer
              nodes={nodes}
              edges={edges}
              roadmapId={id}
              publishedSnapshot={published}
              focusRequest={focusRequest}
              autoOpenRequest={autoOpenRequest}
              readOnly
              contentReadOnly
              historyReadOnly
              publishedPreview
              heightClassName="h-full"
            />
          </div>
        </>
      )}
    </main>
  );
}
