import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { resourceStudyService, type StudyEvidence } from '../../../../../service/resource-study.service';

type Props = { roadmapId: string; nodeId: string; allocationId?: string; sanitizedHtml: string };

export default function NodeContentStudy({ roadmapId, nodeId, allocationId, sanitizedHtml }: Props) {
  const target = useMemo(() => ({ roadmapId, nodeId, allocationId, resourceId: '__node_content__' }),
    [roadmapId, nodeId, allocationId]);
  const [evidence, setEvidence] = useState<StudyEvidence | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const scroll = useRef<HTMLDivElement>(null);
  const interacted = useRef(false);
  const saveRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    let active = true;
    let opened: string | null = null;
    void resourceStudyService.open(target).then((response) => {
      if (!response.result?.sessionId) throw new Error('Missing session');
      if (!active) { void resourceStudyService.close(target, response.result.sessionId); return; }
      opened = response.result.sessionId;
      setSessionId(opened);
      setEvidence(response.result);
      const offset = Number(response.result.lastReadPosition?.split(':')[2]);
      if (Number.isFinite(offset) && scroll.current) {
        requestAnimationFrame(() => { if (scroll.current) scroll.current.scrollTop =
          offset * Math.max(0, scroll.current.scrollHeight - scroll.current.clientHeight); });
      }
    }).catch(() => { if (active) toast.error('Không lưu được phiên đọc nội dung bài học.'); });
    return () => { active = false; if (opened) void resourceStudyService.close(target, opened); };
  }, [target]);

  const save = useCallback(async () => {
    if (!sessionId || !scroll.current || document.hidden) return;
    const view = scroll.current;
    const remaining = view.scrollHeight - view.clientHeight;
    const offset = remaining <= 1 ? 1 : Math.min(1, Math.max(0, view.scrollTop / remaining));
    const wasInteracted = interacted.current; interacted.current = false;
    try {
      const response = await resourceStudyService.position(target, sessionId, { page: 1, totalPages: 1, offset,
        visible: !document.hidden, focused: document.hasFocus(), interacted: wasInteracted });
      if (response.result) setEvidence(response.result);
      if (offset >= .98 && !response.result?.reachedEndAt) {
        const end = await resourceStudyService.reachedEnd(target, sessionId);
        if (end.result) setEvidence(end.result);
      }
    } catch { toast.error('Không lưu được vị trí đọc bài học.'); }
  }, [target, sessionId]);
  saveRef.current = save;

  useEffect(() => {
    if (!sessionId) return;
    const timer = window.setInterval(() => { void saveRef.current(); }, 5000);
    const flush = () => { void saveRef.current(); };
    document.addEventListener('visibilitychange', flush);
    window.addEventListener('pagehide', flush);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', flush);
      window.removeEventListener('pagehide', flush); flush(); };
  }, [sessionId]);

  const complete = async () => {
    if (!sessionId) return;
    setBusy(true);
    try {
      const result = await resourceStudyService.complete(target, sessionId);
      if (result.result) setEvidence(result.result);
    } catch { toast.error('Chưa đến cuối bài hoặc không lưu được hoàn thành.'); }
    finally { setBusy(false); }
  };

  return <div className="min-h-0 flex-1 flex flex-col">
    <div ref={scroll} onScroll={() => { interacted.current = true; }}
      onPointerMove={() => { interacted.current = true; }} onKeyDown={() => { interacted.current = true; }}
      className="tiptap-content mt-1 min-h-0 flex-1 overflow-y-auto rounded-xl border border-ink-200 bg-ink-50 p-4"
      dangerouslySetInnerHTML={{ __html: sanitizedHtml }} />
    <div className="mt-2 flex items-center gap-2">
      {evidence?.completedAt ? <span role="status" className="text-sm text-green-700">Đã hoàn thành bài đọc</span>
        : <button type="button" disabled={!evidence?.reachedEndAt || busy} onClick={() => void complete()}
            className="rounded-lg bg-primary-700 px-3 py-2 text-sm text-white disabled:opacity-50">Đánh dấu hoàn thành</button>}
      <button type="button" onClick={() => void save()} className="text-sm text-primary-700 underline">Lưu vị trí đọc</button>
    </div>
  </div>;
}
