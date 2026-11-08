import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { toast } from 'react-toastify';
import type { Resource } from '../../../../types/Node';
import { storageService } from '../../../../service/storage.service';
import { resourceStudyService, type StudyEvidence, type StudyTarget } from '../../../../service/resource-study.service';
import { getResourceHref } from '../nodes/resource-link';

GlobalWorkerOptions.workerSrc = workerUrl;

type Props = { target: StudyTarget; resource: Resource; onClose: () => void };

function savedPage(position: string | null, total: number) {
  const page = Number(position?.split(':')[0]);
  return Number.isInteger(page) && page >= 1 && page <= total ? page : 1;
}

export default function ResourceStudyReader({ target, resource, onClose }: Props) {
  const requestTarget = useMemo(() => ({ roadmapId: target.roadmapId, nodeId: target.nodeId,
    resourceId: target.resourceId, allocationId: target.allocationId }),
  [target.roadmapId, target.nodeId, target.resourceId, target.allocationId]);
  const [evidence, setEvidence] = useState<StudyEvidence | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const sessionRef = useRef<string | null>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const interaction = useRef(false);
  const resumeOffset = useRef<number | null>(null);
  const savePositionRef = useRef<() => Promise<void>>(async () => {});
  const kind = (resource.kind ?? '').toUpperCase();
  const isPdf = kind === 'PDF' && Boolean(resource.fileId);
  const href = getResourceHref(resource);

  useEffect(() => {
    let active = true;
    async function open() {
      try {
        let document: PDFDocumentProxy | null = null;
        if (isPdf && resource.fileId) {
          const file = await storageService.getBlobFromUrl(storageService.getAccessUrl(encodeURIComponent(resource.fileId)));
          document = await getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
          if (!active) return;
        }
        if (!isPdf) return;
        const result = await resourceStudyService.open(requestTarget);
        if (!active) { if (result.result?.sessionId) void resourceStudyService.close(requestTarget, result.result.sessionId); return; }
        if (!result.result?.sessionId) throw new Error('Không tạo được phiên học.');
        sessionRef.current = result.result.sessionId;
        setSessionId(sessionRef.current);
        setEvidence(result.result);
        if (document) {
          const rawOffset = Number(result.result.lastReadPosition?.split(':')[2]);
          resumeOffset.current = Number.isFinite(rawOffset) ? Math.min(1, Math.max(0, rawOffset)) : null;
          setPdf(document);
          setPage(savedPage(result.result.lastReadPosition, document.numPages));
        }
      } catch {
        if (active) setError('Không mở được tài liệu hoặc không có quyền truy cập.');
      }
    }
    void open();
    return () => { active = false; if (sessionRef.current) void resourceStudyService.close(requestTarget, sessionRef.current); };
  }, [requestTarget, isPdf, resource.fileId]);

  useEffect(() => {
    if (!pdf || !canvas.current) return;
    let cancelled = false;
    let render: ReturnType<Awaited<ReturnType<PDFDocumentProxy['getPage']>>['render']> | undefined;
    void pdf.getPage(page).then((pdfPage) => {
      if (cancelled || !canvas.current) return;
      const view = pdfPage.getViewport({ scale: 1.3 });
      const element = canvas.current;
      element.width = view.width;
      element.height = view.height;
      render = pdfPage.render({ canvas: element, canvasContext: element.getContext('2d')!, viewport: view });
      return render.promise.then(() => {
        if (cancelled || resumeOffset.current === null || !viewport.current) return;
        const view = viewport.current;
        view.scrollTop = resumeOffset.current * Math.max(0, view.scrollHeight - view.clientHeight);
        resumeOffset.current = null;
      });
    }).catch((reason) => { if (!cancelled && reason?.name !== 'RenderingCancelledException') setError('Không hiển thị được trang PDF.'); });
    return () => { cancelled = true; render?.cancel(); };
  }, [pdf, page]);

  const savePosition = useCallback(async () => {
    if (!sessionId || !pdf || !viewport.current || document.hidden) return;
    const view = viewport.current;
    const remaining = view.scrollHeight - view.clientHeight;
    const offset = remaining <= 1 ? 1 : Math.min(1, Math.max(0, view.scrollTop / remaining));
    const interacted = interaction.current;
    interaction.current = false;
    try {
      const result = await resourceStudyService.position(requestTarget, sessionId, {
        page, totalPages: pdf.numPages, offset,
        visible: !document.hidden, focused: document.hasFocus(), interacted,
      });
      if (result.result) setEvidence(result.result);
      if (page === pdf.numPages && offset >= 0.98 && !result.result?.reachedEndAt) {
        const end = await resourceStudyService.reachedEnd(requestTarget, sessionId);
        if (end.result) setEvidence(end.result);
      }
    } catch { toast.error('Không lưu được vị trí đọc. Vui lòng thử lại.'); }
  }, [pdf, page, sessionId, requestTarget]);
  savePositionRef.current = savePosition;

  useEffect(() => {
    if (!pdf || !sessionId) return;
    const timer = window.setInterval(() => { void savePositionRef.current(); }, 5000);
    const flush = () => { void savePositionRef.current(); };
    document.addEventListener('visibilitychange', flush);
    window.addEventListener('pagehide', flush);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', flush); window.removeEventListener('pagehide', flush); flush(); };
  }, [pdf, sessionId]);

  const nextPage = async (value: number) => {
    await savePosition();
    resumeOffset.current = null;
    setPage(value);
    if (viewport.current) viewport.current.scrollTop = 0;
    interaction.current = true;
  };
  const complete = async () => {
    if (!sessionId) return;
    setBusy(true);
    try {
      const result = await resourceStudyService.complete(requestTarget, sessionId);
      if (result.result) setEvidence(result.result);
    } catch { toast.error('Chưa đủ điều kiện hoặc không lưu được xác nhận hoàn thành.'); }
    finally { setBusy(false); }
  };

  const openManual = async () => {
    if (!href) return;
    if (!resource.fileId) window.open(href, '_blank', 'noopener,noreferrer');
    try {
      if (sessionRef.current) await resourceStudyService.close(requestTarget, sessionRef.current);
      const opened = await resourceStudyService.open(requestTarget);
      if (!opened.result?.sessionId) throw new Error('Không tạo được phiên học.');
      sessionRef.current = opened.result.sessionId;
      setSessionId(opened.result.sessionId);
      setEvidence(opened.result);
      if (resource.fileId) await storageService.downloadFile(resource.fileId, resource.title);
    } catch { setError('Không mở hoặc tải được tài liệu.'); }
  };

  return <section role="dialog" aria-modal="true" aria-label={`Đọc ${resource.title}`} className="flex max-h-[90vh] w-full max-w-5xl flex-col rounded-2xl bg-white p-5 shadow-xl">
    <header className="mb-3 flex items-center justify-between gap-4"><h2 className="text-lg font-bold">{resource.title}</h2><button type="button" onClick={onClose} aria-label="Đóng tài liệu">Đóng</button></header>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {isPdf && !pdf && !error && <p role="status">Đang tải PDF…</p>}
    {pdf && <><div ref={viewport} onScroll={() => { interaction.current = true; }} onPointerMove={() => { interaction.current = true; }} onKeyDown={() => { interaction.current = true; }} className="min-h-0 flex-1 overflow-y-auto border p-2" style={{ maxHeight: '65vh' }}><canvas ref={canvas} className="mx-auto max-w-full" /></div><div className="mt-2 flex items-center gap-3"><button type="button" disabled={page <= 1} onClick={() => void nextPage(page - 1)}>Trang trước</button><span>Trang {page}/{pdf.numPages}</span><button type="button" disabled={page >= pdf.numPages} onClick={() => void nextPage(page + 1)}>Trang sau</button><button type="button" onClick={() => void savePosition()}>Lưu vị trí</button></div></>}
    {!isPdf && href && <p><button type="button" onClick={() => void openManual()} className="text-primary-700 underline">{resource.fileId ? 'Tải tài liệu' : 'Mở liên kết'}</button></p>}
    {!isPdf && <p className="mt-2 text-sm">Hoàn thành do bạn tự xác nhận; ứng dụng không đo được nội dung đã đọc.</p>}
    {evidence?.completedAt ? <p role="status" className="mt-3 text-green-700">Đã hoàn thành · {evidence.completionEvidenceType === 'SELF_CONFIRMED' ? 'Tự xác nhận' : 'Đã đến cuối tài liệu và xác nhận'}</p>
      : <button type="button" disabled={!sessionId || busy || (isPdf && !evidence?.reachedEndAt)} onClick={() => void complete()} className="mt-4 self-start rounded-lg bg-primary-700 px-4 py-2 text-white disabled:opacity-50">Đánh dấu hoàn thành</button>}
  </section>;
}
