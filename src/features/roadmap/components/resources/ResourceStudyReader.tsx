import { useEffect, useMemo, useRef, useState } from 'react';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { toast } from 'react-toastify';
import type { Resource } from '../../../../types/Node';
import { storageService } from '../../../../service/storage.service';
import { resourceStudyService, type StudyEvidence, type StudyTarget } from '../../../../service/resource-study.service';
import { getResourceHref } from '../nodes/resource-link';

GlobalWorkerOptions.workerSrc = workerUrl;
type Props = { target: StudyTarget; resource: Resource; onClose: () => void; onEvidenceChange?: (evidence: StudyEvidence) => void; trackingEnabled?: boolean };
type PageProgress = { viewedZones: number; qualifiedMillis: number };

export default function ResourceStudyReader({ target, resource, onClose, onEvidenceChange, trackingEnabled = true }: Props) {
  const requestTarget = useMemo(() => ({ roadmapId: target.roadmapId, nodeId: target.nodeId,
    resourceId: target.resourceId, allocationId: target.allocationId }),
  [target.roadmapId, target.nodeId, target.resourceId, target.allocationId]);
  const [evidence, setEvidence] = useState<StudyEvidence | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [rendered, setRendered] = useState(new Set<number>());
  const [ratios, setRatios] = useState<Record<number, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [pageSidebarOpen, setPageSidebarOpen] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [displayTick, setDisplayTick] = useState(0);
  const [isSyncingUI, setIsSyncingUI] = useState(false);
  const [syncError, setSyncError] = useState(false);
  const [evidenceLoading, setEvidenceLoading] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [confirmationError, setConfirmationError] = useState<string | null>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const canvases = useRef(new Map<number, HTMLCanvasElement>());
  const readyPages = useRef(new Set<number>());
  const nodes = useRef(new Map<number, HTMLDivElement>());
  const visiblePages = useRef(new Set<number>());
  const pageObserverSupported = useRef(false);
  const progress = useRef<Record<string, PageProgress>>({});
  const confirmedProgress = useRef<Record<string, PageProgress>>({});
  const dirty = useRef(new Set<number>());
  const dwell = useRef(new Map<string, number>());
  const lastTick = useRef(0);
  const activePageRef = useRef<number | null>(null);
  const lastQualifiedAt = useRef(0);
  const syncing = useRef(false);
  const kind = (resource.kind ?? '').toUpperCase();
  const isPdf = kind === 'PDF' && Boolean(resource.fileId);
  const href = getResourceHref(resource);
  const sessionRef = useRef<string | null>(null);

  useEffect(() => {
    if (evidence) onEvidenceChange?.(evidence);
  }, [evidence, onEvidenceChange]);

  useEffect(() => {
    let active = true;
    async function open() {
      try {
        if (!isPdf || !resource.fileId) return;
        const file = await storageService.getBlobFromUrl(storageService.getAccessUrl(encodeURIComponent(resource.fileId)));
        const documentPdf = await getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
        if (!active) return;
        if (trackingEnabled) {
          const result = await resourceStudyService.open(requestTarget);
          if (!result.result?.sessionId) throw new Error('No study session.');
          if (!active) { void resourceStudyService.close(requestTarget, result.result.sessionId); return; }
          sessionRef.current = result.result.sessionId;
          setSessionId(result.result.sessionId);
          setEvidence(result.result);
          progress.current = Object.fromEntries(Object.entries(result.result.pdfPages ?? {}).map(([k, v]) => [k, { ...v }]));
          confirmedProgress.current = Object.fromEntries(Object.entries(result.result.pdfPages ?? {}).map(([k, v]) => [k, { ...v }]));
        } else {
          setEvidenceLoading(true);
          try {
            const result = await resourceStudyService.evidence(requestTarget);
            if (!result.result) throw new Error('Completion status unavailable.');
            if (!active) return;
            setEvidence(result.result);
          } catch {
            if (active) setConfirmationError('Could not load completion status. Reopen the PDF to try again.');
          } finally {
            if (active) setEvidenceLoading(false);
          }
        }
        setPdf(documentPdf);
        setPage(1);
        setRendered(new Set([1, Math.min(2, documentPdf.numPages)]));
      } catch { if (active) setError('Unable to open this PDF or access was denied.'); }
    }
    void open();
    return () => { active = false; };
  }, [isPdf, resource.fileId, requestTarget, trackingEnabled]);

  useEffect(() => () => { if (sessionRef.current) void resourceStudyService.close(requestTarget, sessionRef.current); }, [requestTarget]);

  useEffect(() => {
    if (!trackingEnabled || !pdf || !viewport.current) return;
    const observedPages = visiblePages.current;
    observedPages.clear();
    if (typeof IntersectionObserver !== 'function') {
      pageObserverSupported.current = false;
      nodes.current.forEach((_node, number) => observedPages.add(number));
      return;
    }
    pageObserverSupported.current = true;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const number = Number((entry.target as HTMLElement).dataset.pdfPage);
        if (!number) return;
        if (entry.isIntersecting) observedPages.add(number);
        else observedPages.delete(number);
      });
    }, { root: viewport.current, threshold: 0 });
    nodes.current.forEach((node) => observer.observe(node));
    return () => { observer.disconnect(); observedPages.clear(); };
  }, [pdf, trackingEnabled]);

  useEffect(() => {
    if (!pdf) return;
    let cancelled = false;
    const tasks: Array<ReturnType<Awaited<ReturnType<PDFDocumentProxy['getPage']>>['render']>> = [];
    void Promise.all([...rendered].map(async (number) => {
      const canvas = canvases.current.get(number);
      if (!canvas) return;
      const pdfPage = await pdf.getPage(number);
      if (cancelled) return;
      const natural = pdfPage.getViewport({ scale: 1 });
      setRatios((old) => old[number] ? old : { ...old, [number]: natural.height / natural.width });
      const availableWidth = viewport.current?.clientWidth ? Math.max(320, viewport.current.clientWidth - 48) : 960;
      const baseWidth = Math.min(1120, availableWidth);
      const targetWidth = Math.round(baseWidth * zoom);
      const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
      const view = pdfPage.getViewport({ scale: (targetWidth / natural.width) * dpr });
      canvas.width = Math.floor(view.width); canvas.height = Math.floor(view.height);
      const task = pdfPage.render({ canvas, canvasContext: canvas.getContext('2d')!, viewport: view });
      tasks.push(task); await task.promise;
      if (!cancelled) readyPages.current.add(number);
    })).catch((reason) => { if (!cancelled && reason?.name !== 'RenderingCancelledException') setError('Unable to render this PDF page.'); });
    return () => { cancelled = true; tasks.forEach((task) => task.cancel()); };
  }, [pdf, rendered, zoom]);

  useEffect(() => {
    if (!trackingEnabled || !pdf || !sessionId) return;
    let live = true;
    let lastDisplayUpdate = 0;
    const track = window.setInterval(() => {
      const now = Date.now(); const dt = lastTick.current ? Math.min(250, now - lastTick.current) : 0; lastTick.current = now;
      const view = viewport.current;
      if (!live || !view || document.visibilityState !== 'visible' || !document.hasFocus()) return;
      const bounds = view.getBoundingClientRect();
      const candidates = pageObserverSupported.current ? [...visiblePages.current].map((number) => [number, nodes.current.get(number)] as const)
        : [...nodes.current.entries()];
      let pageMeasured = false;
      for (const [number, candidate] of candidates) {
        const node = candidate;
        if (!node) continue;
        if (!readyPages.current.has(number)) continue;
        const rect = node.getBoundingClientRect();
        const top = Math.max(bounds.top, rect.top), bottom = Math.min(bounds.bottom, rect.bottom);
        if (bottom <= top || rect.height <= 0) continue;
        pageMeasured = true;
        activePageRef.current = number;
        lastQualifiedAt.current = now;
        const key = String(number), item = progress.current[key] ??= { viewedZones: 0, qualifiedMillis: 0 };
        const previousTime = item.qualifiedMillis, previousZones = item.viewedZones;
        item.qualifiedMillis = Math.min(5000, item.qualifiedMillis + dt);
        const first = Math.max(0, Math.floor((top - rect.top) / rect.height * 10));
        const last = Math.min(9, Math.floor((bottom - rect.top - 1) / rect.height * 10));
        for (let zone = first; zone <= last; zone += 1) {
          const zoneKey = `${number}:${zone}`, elapsed = (dwell.current.get(zoneKey) ?? 0) + dt;
          if (elapsed >= 500) { item.viewedZones |= 1 << zone; dwell.current.delete(zoneKey); }
          else dwell.current.set(zoneKey, elapsed);
        }
        if (item.qualifiedMillis !== previousTime || item.viewedZones !== previousZones) dirty.current.add(number);
      }
      if (pageMeasured && now - lastDisplayUpdate >= 1000) {
        lastDisplayUpdate = now;
        setDisplayTick((value) => value + 1);
      }
    }, 100);
    const sync = async () => {
      if (!live || !dirty.current.size || syncing.current) return;
      syncing.current = true;
      setIsSyncingUI(true);
      const pages = [...dirty.current].map((n) => ({ page: n, ...progress.current[String(n)] }));
      try {
        const result = await resourceStudyService.position(requestTarget, sessionId, {
          pageCount: pdf.numPages, pages, visible: document.visibilityState === 'visible', focused: document.hasFocus(),
        });
        if (!result.result) throw new Error('PDF evidence response was empty.');
        setEvidence(result.result);
        confirmedProgress.current = Object.fromEntries(Object.entries(result.result.pdfPages ?? {}).map(([key, value]) => [key, { ...value }]));
        for (const [key, value] of Object.entries(result.result.pdfPages ?? {})) {
          const local = progress.current[key] ?? { viewedZones: 0, qualifiedMillis: 0 };
          progress.current[key] = { viewedZones: local.viewedZones | value.viewedZones,
            qualifiedMillis: Math.max(local.qualifiedMillis, value.qualifiedMillis) };
        }
        let unconfirmedSnapshot = false;
        pages.forEach((item) => {
          const server = result.result?.pdfPages?.[String(item.page)];
          const local = progress.current[String(item.page)];
          const acknowledged = server && (server.viewedZones & item.viewedZones) === item.viewedZones
            && server.qualifiedMillis >= item.qualifiedMillis;
          if (acknowledged && local?.viewedZones === item.viewedZones && local?.qualifiedMillis === item.qualifiedMillis) dirty.current.delete(item.page);
          else unconfirmedSnapshot = true;
        });
        setSyncError(unconfirmedSnapshot);
      } catch { setSyncError(true); /* Retry the retained cumulative snapshot on the next heartbeat. */ }
      finally { syncing.current = false; setIsSyncingUI(false); }
    };
    const heartbeat = window.setInterval(() => { void sync(); }, 15000);
    const reset = () => { lastTick.current = 0; setDisplayTick((value) => value + 1); };
    const flush = () => { void sync(); };
    document.addEventListener('visibilitychange', reset); window.addEventListener('blur', reset); window.addEventListener('focus', reset);
    window.addEventListener('online', flush); window.addEventListener('pagehide', flush);
    return () => { void sync(); live = false; clearInterval(track); clearInterval(heartbeat); document.removeEventListener('visibilitychange', reset);
      window.removeEventListener('blur', reset); window.removeEventListener('focus', reset); window.removeEventListener('online', flush); window.removeEventListener('pagehide', flush); };
  }, [pdf, sessionId, requestTarget, trackingEnabled]);

  const navigate = (value: number) => {
    if (!pdf) return;
    const targetPage = Math.min(pdf.numPages, Math.max(1, value)); setPage(targetPage);
    setRendered(new Set(Array.from({ length: Math.min(pdf.numPages, targetPage + 2) - Math.max(1, targetPage - 2) + 1 },
      (_, index) => Math.max(1, targetPage - 2) + index)));
    nodes.current.get(targetPage)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const navigateToRegion = (targetPage: number, zone: number) => {
    if (!pdf || !viewport.current) return;
    const pageNumber = Math.min(pdf.numPages, Math.max(1, targetPage));
    const first = Math.max(1, pageNumber - 2), last = Math.min(pdf.numPages, pageNumber + 2);
    setPage(pageNumber);
    setRendered(new Set(Array.from({ length: last - first + 1 }, (_, index) => first + index)));
    const pageNode = nodes.current.get(pageNumber);
    if (!pageNode) return;
    const pageRect = pageNode.getBoundingClientRect(), viewportRect = viewport.current.getBoundingClientRect();
    viewport.current.scrollTop += pageRect.top + pageRect.height * (zone / 10) - viewportRect.top;
  };
  const openManual = async () => {
    if (!href) return;
    if (!trackingEnabled) {
      if (resource.fileId) await storageService.downloadFile(resource.fileId, resource.title);
      else window.open(href, '_blank', 'noopener,noreferrer');
      return;
    }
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
  const validPages = evidence?.validPdfPages ?? 0;
  const progressPercent = evidence?.completedAt ? 100 : pdf ? Math.floor(validPages / pdf.numPages * 100) : 0;
  const bitCount = (mask: number) => { let count = 0; for (let bits = mask; bits; bits &= bits - 1) count += 1; return count; };
  const isValid = (progressValue?: PageProgress) => Boolean(progressValue && progressValue.qualifiedMillis >= 5000 && bitCount(progressValue.viewedZones) >= 9);
  const pageProgress = (number: number) => {
    const local = progress.current[String(number)] ?? { viewedZones: 0, qualifiedMillis: 0 };
    const confirmed = confirmedProgress.current[String(number)] ?? { viewedZones: 0, qualifiedMillis: 0 };
    return { local, confirmed, confirmedValid: isValid(confirmed), localValid: isValid(local),
      remainingMillis: Math.max(0, 5000 - local.qualifiedMillis), remainingZones: Math.max(0, 9 - bitCount(local.viewedZones)) };
  };
  const unreadPage = (from: number) => {
    if (!pdf) return null;
    for (let offset = 0; offset < pdf.numPages; offset += 1) {
      const number = ((from - 1 + offset) % pdf.numPages) + 1;
      const state = pageProgress(number);
      if (!state.confirmedValid && !state.localValid) return number;
    }
    return null;
  };
  const firstMissingRegion = (number: number) => {
    const state = pageProgress(number);
    for (let zone = 0; zone < 10; zone += 1) {
      const mask = 1 << zone;
      if (!(state.local.viewedZones & mask) && !(state.confirmed.viewedZones & mask)) return zone;
    }
    return null;
  };
  const navigateToUnreadPage = (from: number) => {
    const targetPage = unreadPage(from);
    if (targetPage == null) return;
    const region = firstMissingRegion(targetPage);
    if (region == null) navigate(targetPage);
    else navigateToRegion(targetPage, region);
  };
  const confirmPdfComplete = async () => {
    if (evidenceLoading || !evidence || isConfirming || evidence.completedAt) return;
    setIsConfirming(true);
    setConfirmationError(null);
    try {
      const result = await resourceStudyService.confirmComplete(requestTarget);
      if (!result.result?.completedAt) throw new Error('Completion confirmation was not accepted.');
      onEvidenceChange?.(result.result);
      setEvidence(result.result);
    } catch {
      setConfirmationError('Could not save completion. Please try again.');
    } finally {
      setIsConfirming(false);
    }
  };
  const visiblePageStart = pdf ? Math.max(1, Math.min(pdf.numPages - Math.min(41, pdf.numPages) + 1, page - 20)) : 1;
  const currentPageProgress = pageProgress(page);
  const readerFocused = document.visibilityState === 'visible' && document.hasFocus();
  const activeZone = readerFocused ? Array.from({ length: 10 }, (_, zone) => zone).find((zone) =>
    !(currentPageProgress.local.viewedZones & (1 << zone)) && (dwell.current.get(`${page}:${zone}`) ?? 0) > 0) : undefined;

  const basePageWidth = Math.min(1120, Math.max(320, (viewport.current?.clientWidth ? viewport.current.clientWidth - 48 : 960)));
  const renderedPageWidth = Math.round(basePageWidth * zoom);

  return <section
    role="dialog"
    aria-modal="true"
    aria-label={`Read ${resource.title}`}
    className={isFullscreen
      ? 'fixed inset-0 z-[1000] flex h-screen w-screen flex-col overflow-hidden bg-[var(--surface)] text-[var(--foreground)]'
      : 'flex h-[92vh] w-full max-w-7xl flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] shadow-2xl'}
  >
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3 sm:px-5">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
          <FileText className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-base font-bold text-[var(--foreground)] sm:text-lg">{resource.title}</h2>
            {pdf && <span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-0.5 text-xs font-medium text-[var(--foreground-muted)]">{pdf.numPages} pages</span>}
            {isPdf && evidence?.completedAt && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Completed
              </span>
            )}
          </div>
          {pdf && !trackingEnabled && (
            <p className="mt-0.5 truncate text-xs text-[var(--foreground-muted)]">
              {evidence?.completedAt ? 'Your completion was saved.' : 'Select Complete when you finish reading.'}
            </p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
        {pdf && (
          <>
            <button
              type="button"
              aria-expanded={pageSidebarOpen}
              onClick={() => setPageSidebarOpen((open) => !open)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            >
              {pageSidebarOpen ? <PanelLeftClose className="h-4 w-4" aria-hidden="true" /> : <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />}
              <span>{pageSidebarOpen ? 'Hide pages' : 'Show pages'}</span>
            </button>

            <div className="flex items-center rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]/60 p-0.5">
              <button
                type="button"
                aria-label="Zoom out"
                title="Zoom out"
                disabled={zoom <= 0.6}
                onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
                className="rounded-md p-1.5 text-[var(--foreground-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--foreground)] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
              >
                <ZoomOut className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Reset zoom"
                title="Reset zoom to 100%"
                onClick={() => setZoom(1)}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold tabular-nums text-[var(--foreground)] transition-colors hover:bg-[var(--surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
              >
                <span>{Math.round(zoom * 100)}%</span>
                {zoom !== 1 && <RotateCcw className="h-3 w-3 text-[var(--foreground-muted)]" aria-hidden="true" />}
              </button>
              <button
                type="button"
                aria-label="Zoom in"
                title="Zoom in"
                disabled={zoom >= 2}
                onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
                className="rounded-md p-1.5 text-[var(--foreground-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--foreground)] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
              >
                <ZoomIn className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {!trackingEnabled && href && (
              <button
                type="button"
                aria-label={resource.fileId ? 'Download PDF' : 'Open PDF in new tab'}
                title={resource.fileId ? 'Download PDF' : 'Open in new tab'}
                onClick={() => void openManual()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
              >
                {resource.fileId ? <Download className="h-4 w-4" aria-hidden="true" /> : <ExternalLink className="h-4 w-4" aria-hidden="true" />}
                <span className="hidden sm:inline">{resource.fileId ? 'Download' : 'Open'}</span>
              </button>
            )}

            <button
              type="button"
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              onClick={() => setIsFullscreen((value) => !value)}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1.5 text-[var(--foreground-muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" aria-hidden="true" /> : <Maximize2 className="h-4 w-4" aria-hidden="true" />}
            </button>
          </>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label="Close resource"
          title="Close"
          className="inline-flex items-center justify-center rounded-lg p-1.5 text-[var(--foreground-muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </header>

    {error && (
      <div role="alert" className="m-4 flex items-start gap-3 rounded-xl border border-danger-200 bg-danger-50 p-4 text-sm text-danger-700">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div>
          <p className="font-medium">{error}</p>
          {isPdf && <button type="button" className="mt-1.5 font-semibold underline hover:no-underline" onClick={() => window.location.reload()}>Reload PDF</button>}
        </div>
      </div>
    )}

    {isPdf && !pdf && !error && (
      <div role="status" className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-sm text-[var(--foreground-muted)]">
        <span className="h-7 w-7 animate-spin rounded-full border-2 border-primary-200 border-t-primary-600" />
        <span>Loading PDF…</span>
      </div>
    )}

    {pdf && <>
      {trackingEnabled && (
        <div className="shrink-0 border-b border-[var(--border)] bg-[var(--surface-muted)]/50 px-4 py-2 sm:px-5">
          <div className="flex justify-between text-xs font-medium text-[var(--foreground-muted)]">
            <span>{validPages} of {pdf.numPages} pages confirmed</span>
            <span className="tabular-nums">{progressPercent}%</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink-200/70" role="progressbar" aria-label="PDF completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progressPercent}>
            <div className="h-full bg-primary-600 transition-[width] duration-200 motion-reduce:transition-none" style={{ width: `${progressPercent}%` }} />
          </div>
          {syncError && <p role="status" className="mt-1.5 text-xs text-warning-700">Progress is waiting to sync. Your reading position remains available.</p>}
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {pageSidebarOpen && (
          <aside aria-label="PDF page outline" className="w-52 shrink-0 overflow-y-auto border-r border-[var(--border)] bg-[var(--surface)] p-2.5 max-sm:w-36">
            {trackingEnabled && !evidence?.completedAt && (
              <div className="mb-2.5 flex flex-wrap gap-1.5">
                <button type="button" className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)]/60 px-2 py-1 text-xs font-medium hover:bg-[var(--surface-muted)]" onClick={() => navigateToUnreadPage(1)}>First unread</button>
                <button type="button" className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)]/60 px-2 py-1 text-xs font-medium hover:bg-[var(--surface-muted)]" onClick={() => navigateToUnreadPage(page % pdf.numPages + 1)}>Next unread</button>
              </div>
            )}
            {trackingEnabled && !evidence?.completedAt && !unreadPage(1) && (
              <p role="status" className="mb-2 text-xs text-primary-700">Remaining page progress is waiting for server confirmation.</p>
            )}
            <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--foreground-muted)]">
              {trackingEnabled ? 'Pages near current location' : 'Go to page'}
            </p>
            {Array.from({ length: Math.min(41, pdf.numPages) }, (_, index) => visiblePageStart + index).map((number) => {
              const state = trackingEnabled ? pageProgress(number) : null;
              const activelyReading = readerFocused && number === page && Date.now() - lastQualifiedAt.current < 1500 && activePageRef.current === number;
              const status = state ? state.confirmedValid ? 'Completed' : state.localValid ? 'Syncing' : activelyReading ? 'Reading' : state.local.qualifiedMillis || state.local.viewedZones ? 'Paused' : 'Unread' : null;
              return (
                <button
                  key={number}
                  type="button"
                  aria-current={number === page ? 'page' : undefined}
                  onClick={() => navigate(number)}
                  className={`mb-1 flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${number === page ? 'bg-primary-50 font-semibold text-primary-800 ring-1 ring-primary-200' : 'text-[var(--foreground)] hover:bg-[var(--surface-muted)]'}`}
                >
                  <span>Page {number}</span>
                  {status && <span>{status === 'Completed' ? '✓' : status === 'Syncing' ? '↻' : status === 'Reading' ? '●' : status === 'Paused' ? '◐' : '○'} <span className="sr-only">{status}</span></span>}
                </button>
              );
            })}
          </aside>
        )}

        <div className="flex min-w-0 flex-1 flex-col bg-[var(--surface-muted)]">
          {trackingEnabled && (
            <div data-display-tick={displayTick} className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)]/90 px-4 py-1.5 text-xs">
              <span className="font-medium">Page {page} · {currentPageProgress.confirmedValid ? 'Completed' : currentPageProgress.localValid ? 'Syncing' : readerFocused && Date.now() - lastQualifiedAt.current < 1500 && activePageRef.current === page ? 'Reading' : currentPageProgress.local.qualifiedMillis || currentPageProgress.local.viewedZones ? 'Paused' : 'Unread'}</span>
              <span className="text-[var(--foreground-muted)]">{currentPageProgress.remainingMillis ? `${Math.ceil(currentPageProgress.remainingMillis / 1000)}s page time left` : 'Page time met'} · {activeZone == null ? `${currentPageProgress.remainingZones} more regions needed` : `Region ${activeZone + 1}: ${Math.ceil((500 - (dwell.current.get(`${page}:${activeZone}`) ?? 0)) / 100) / 10}s to confirm`}</span>
              <span role="status" className="text-[var(--foreground-muted)]">{isSyncingUI ? 'Syncing progress…' : syncError ? 'Sync pending' : 'Progress synced'}</span>
            </div>
          )}

          <div
            ref={viewport}
            onScroll={() => {
              const frame = viewport.current?.getBoundingClientRect(); if (!frame) return;
              const candidates = pageObserverSupported.current ? [...visiblePages.current].map((number) => [number, nodes.current.get(number)] as const)
                : [...nodes.current.entries()];
              for (const [n, node] of candidates) if (node && node.getBoundingClientRect().bottom > frame.top + 20) {
                if (n !== page) {
                  setPage(n);
                  const first = Math.max(1, n - 2), last = Math.min(pdf.numPages, n + 2);
                  setRendered(new Set(Array.from({ length: last - first + 1 }, (_, index) => first + index)));
                }
                break;
              }
            }}
            className="min-h-0 flex-1 overflow-auto px-4 py-5 sm:px-8"
          >
            {Array.from({ length: pdf.numPages }, (_, i) => i + 1).map((n) => (
              <div
                key={n}
                className="relative mx-auto mb-5 last:mb-0"
                style={{ width: zoom <= 1 ? `min(100%, ${renderedPageWidth}px)` : `${renderedPageWidth}px` }}
              >
                <div
                  ref={(el) => { if (el) nodes.current.set(n, el); else nodes.current.delete(n); }}
                  data-pdf-page={n}
                  className="overflow-hidden rounded-sm bg-white shadow-md ring-1 ring-black/10"
                  style={{ width: trackingEnabled ? 'calc(100% - 20px)' : '100%', aspectRatio: `1 / ${ratios[n] ?? 1.414}` }}
                >
                  {rendered.has(n) && (
                    <canvas
                      ref={(el) => { if (el) canvases.current.set(n, el); else { canvases.current.delete(n); readyPages.current.delete(n); } }}
                      className="block h-auto w-full"
                    />
                  )}
                </div>
                {trackingEnabled && n === page && (
                  <div aria-label={`Page ${n} reading regions`} className="absolute bottom-0 right-0 top-0 flex w-4 flex-col overflow-hidden rounded border border-ink-300 bg-ink-100">
                    {Array.from({ length: 10 }, (_, zone) => {
                      const state = pageProgress(n), mask = 1 << zone;
                      const confirmed = (state.confirmed.viewedZones & mask) !== 0;
                      const local = (state.local.viewedZones & mask) !== 0;
                      const reading = n === page && activeZone === zone;
                      const paused = !reading && (dwell.current.get(`${n}:${zone}`) ?? 0) > 0;
                      const status = confirmed ? 'completed' : local ? 'syncing' : reading ? 'reading' : paused ? 'paused' : 'unread';
                      return <button key={zone} type="button" onClick={() => navigateToRegion(n, zone)} title={`Page ${n}, region ${zone + 1}: ${status}`} aria-label={`Region ${zone + 1}: ${status}`} className={`min-h-0 flex-1 border-b border-white/70 focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600 ${confirmed ? 'bg-success-600' : local ? 'bg-primary-400' : reading ? 'bg-primary-200' : paused ? 'bg-warning-200' : 'bg-ink-200'}`} />;
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 sm:px-5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => navigate(page - 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>Previous page</span>
            </button>
            <span className="rounded-md bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-semibold tabular-nums text-[var(--foreground)]">
              Page {page}/{pdf.numPages}
            </span>
            <button
              type="button"
              disabled={page >= pdf.numPages}
              onClick={() => navigate(page + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            >
              <span>Next page</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
            {trackingEnabled && !evidence?.completedAt && (
              <button
                type="button"
                disabled={!unreadPage(page % pdf.numPages + 1)}
                onClick={() => navigateToUnreadPage(page % pdf.numPages + 1)}
                className="rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--surface-muted)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next unread
              </button>
            )}
            {trackingEnabled && (
              <span className="text-xs font-medium text-[var(--foreground-muted)]">Learning progress: {progressPercent}%</span>
            )}

            {!trackingEnabled && (
              <div className="ml-auto flex flex-wrap items-center gap-3">
                <div className="text-right">
                  {confirmationError ? (
                    <p role="alert" className="text-xs font-medium text-danger-700">{confirmationError}</p>
                  ) : (
                    <p className="hidden text-xs text-[var(--foreground-muted)] sm:block">
                      {evidenceLoading ? 'Loading completion status…' : evidence?.completedAt ? 'PDF completed' : 'Ready to finish?'}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void confirmPdfComplete()}
                  disabled={evidenceLoading || !evidence || isConfirming || Boolean(evidence.completedAt)}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-ink-200 disabled:text-ink-600 disabled:shadow-none"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>{isConfirming ? 'Saving…' : evidence?.completedAt ? 'Completed' : 'Complete'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </>}

    {!isPdf && (
      <div className="p-5">
        {href && <p><button type="button" onClick={() => void openManual()} className="text-primary-700 underline">{resource.fileId ? 'Tải tài liệu' : 'Mở liên kết'}</button></p>}
        {trackingEnabled && <p className="mt-2 text-sm">Hoàn thành do bạn tự xác nhận; ứng dụng không đo được nội dung đã đọc.</p>}
        {trackingEnabled && (evidence?.completedAt
          ? <p role="status" className="mt-3 text-green-700">Đã hoàn thành · {evidence.completionEvidenceType === 'SELF_CONFIRMED' ? 'Tự xác nhận' : 'Đã đến cuối tài liệu và xác nhận'}</p>
          : <button type="button" disabled={!sessionId} onClick={async () => { if (!sessionId) return; try { const result = await resourceStudyService.complete(requestTarget, sessionId); if (result.result) setEvidence(result.result); } catch { toast.error('Chưa đủ điều kiện hoặc không lưu được xác nhận hoàn thành.'); } }} className="mt-4 self-start rounded-lg bg-primary-700 px-4 py-2 text-white disabled:opacity-50">Đánh dấu hoàn thành</button>)}
      </div>
    )}

    {isPdf && evidence?.completedAt && <p role="status" className="sr-only">Completed</p>}
  </section>;
}
