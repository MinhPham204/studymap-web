import { useEffect, useRef, useState } from "react";
import { knowledgeCheckApi } from "./knowledge-check-api";
import { KnowledgeCheckClientError } from "./knowledge-check-draft";
import { ensureNodePersisted } from "./knowledge-check-sync";

interface Props { roadmapId: string; nodeId: string; contextKey: string; nodeContent?: string }
export default function KnowledgeCheckNodeEntry(props: Props) {
  return <QuickEntry key={`${props.contextKey}:${props.roadmapId}:${props.nodeId}`} {...props} />;
}
function QuickEntry({ roadmapId, nodeId, nodeContent }: Props) {
  const [state, setState] = useState("loading");
  const [retry, setRetry] = useState(0);
  const content = useRef(nodeContent); content.current = nodeContent;
  useEffect(() => {
    let alive = true;
    setState("loading");
    void knowledgeCheckApi.source(roadmapId, nodeId).then(source => ensureNodePersisted(source, content.current))
      .then(() => { if (alive) setState("ready"); })
      .catch((failure: unknown) => {
        if (alive) setState(failure instanceof KnowledgeCheckClientError && failure.code === "FORBIDDEN" ? "forbidden" : "error");
      });
    return () => { alive = false; };
  }, [roadmapId, nodeId, retry, nodeContent]);
  if (state === "forbidden") return null;
  if (state === "loading") return <p role="status">Đang kiểm tra nguồn học liệu…</p>;
  if (state === "error") return <div><p role="alert">Chưa mở được Learning materials. Lưu bài học, chờ đồng bộ rồi thử lại.</p><button type="button" onClick={() => setRetry(v => v + 1)}>Thử tải lại nguồn</button></div>;
  return <a className="inline-block rounded-lg border border-[var(--border)] px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-[var(--primary)]"
    href={`/materials?${new URLSearchParams({ roadmapId, nodeId })}`} target="_blank" rel="noopener noreferrer">Mở Learning materials / Tạo bằng AI ↗</a>;
}
