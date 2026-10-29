import type { RoadmapResponse, RoadmapPublishedResponse } from "../../../types/dto/roadmap.dto";

type DraftStaleReviewDialogProps = {
  roadmap: RoadmapResponse;
  baselinePublishEventId?: string | null;
  currentPublishEventId: string;
  latestPublished?: RoadmapPublishedResponse;
  onLeave: () => void;
  onContinue: () => void;
};

export default function DraftStaleReviewDialog({
  roadmap,
  baselinePublishEventId,
  currentPublishEventId,
  latestPublished,
  onLeave,
  onContinue,
}: DraftStaleReviewDialogProps) {
  const draftNodeIds = new Set(roadmap.nodes.map((node) => node.nodeId));
  const publishedNodeIds = new Set((latestPublished?.nodes ?? []).map((node) => node.nodeId));
  const addedNodes = [...draftNodeIds].filter((nodeId) => !publishedNodeIds.has(nodeId)).length;
  const removedNodes = [...publishedNodeIds].filter((nodeId) => !draftNodeIds.has(nodeId)).length;
  const changedNodes = (latestPublished?.nodes ?? []).filter((publishedNode) => {
    const draftNode = roadmap.nodes.find((node) => node.nodeId === publishedNode.nodeId);
    return draftNode && (draftNode.label !== publishedNode.label || draftNode.content !== publishedNode.content);
  }).length;
  const addedEdges = roadmap.edges.filter((edge) => !latestPublished?.edges.some((item) => item.edgeId === edge.edgeId)).length;
  const removedEdges = (latestPublished?.edges ?? []).filter((edge) => !roadmap.edges.some((item) => item.edgeId === edge.edgeId)).length;

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-gray-950/50 p-4" role="presentation">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="draft-stale-title"
        aria-describedby="draft-stale-description"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            onLeave();
            return;
          }
          if (event.key === "Tab") {
            const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
            const first = buttons[0];
            const last = buttons[buttons.length - 1];
            if (event.shiftKey && document.activeElement === first) {
              event.preventDefault();
              last?.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault();
              first?.focus();
            }
          }
        }}
        className="w-full max-w-xl rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl"
      >
        <p className="text-sm font-semibold text-amber-800">Draft needs review</p>
        <h2 id="draft-stale-title" className="mt-1 text-xl font-bold text-gray-900">
          This Draft's Published baseline needs review
        </h2>
        <p id="draft-stale-description" className="mt-3 text-sm leading-6 text-gray-700">
          Baseline event {baselinePublishEventId ? baselinePublishEventId.slice(-6) : "unknown"} · current Published event {currentPublishEventId.slice(-6)}.
          The saved Draft will not be replaced. Review the differences before continuing.
        </p>
        {latestPublished ? (
          <ul className="mt-3 list-inside list-disc text-sm text-gray-700">
            <li>Title: Draft “{roadmap.name}” · Published “{latestPublished.name}”</li>
            <li>Nodes: {addedNodes} added · {removedNodes} removed · {changedNodes} content/title changed</li>
            <li>Connections: {addedEdges} added · {removedEdges} removed</li>
          </ul>
        ) : (
          <p role="alert" className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            The Published snapshot could not be loaded, so the differences cannot be verified. Reload the editor before continuing.
          </p>
        )}
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={onLeave}
            autoFocus={!latestPublished}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            Leave editor
          </button>
          <button
            type="button"
            onClick={onContinue}
            disabled={!latestPublished}
            autoFocus={Boolean(latestPublished)}
            className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Continue with saved Draft
          </button>
        </div>
      </section>
    </div>
  );
}
