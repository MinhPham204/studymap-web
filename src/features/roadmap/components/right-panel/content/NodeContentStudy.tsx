import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { resourceStudyService, type StudyEvidence } from '../../../../../service/resource-study.service';
import { mapReadingManifest, textFingerprint, visibleFractions, type ReadingManifestDiagnostic, type ReadingUnit } from './node-content-reading';

type Props = {
  roadmapId: string;
  nodeId: string;
  allocationId?: string;
  sourceHtml: string;
  learningScope: string;
  sanitizedHtml: string;
  registerExitHandler?: (handler: (() => Promise<boolean>) | null) => void;
};

type Snapshot = Parameters<typeof resourceStudyService.position>[2];

function developmentDiagnostic(event: string, details: Record<string, unknown>) {
  if (import.meta.env.DEV) console.debug(`[NodeContentStudy] ${event}`, details);
}

function responseError(error: unknown) {
  const response = (error as { response?: { status?: number; data?: { message?: string; code?: string | number } } })?.response;
  return { status: response?.status, code: response?.data?.code, message: `${response?.data?.message ?? ''} ${response?.data?.code ?? ''}`.toLowerCase() };
}

function hasCoveringModal(container: HTMLElement) {
  const root = container.getBoundingClientRect();
  const overlays = document.querySelectorAll('[role="dialog"],[aria-modal="true"],[aria-label="Learning Resources panel"],[aria-label="Learning Activity panel"]');
  return Array.from(overlays).some((overlay) => {
    if (!(overlay instanceof HTMLElement) || overlay.getAttribute('aria-hidden') === 'true') return false;
    // The workspace dialog contains the reader; it is not an overlay covering it.
    if (overlay.contains(container)) return false;
    const style = window.getComputedStyle(overlay);
    const box = overlay.getBoundingClientRect();
    return style.display !== 'none' && style.visibility !== 'hidden' && box.width > 0 && box.height > 0
      && box.left < root.right && box.right > root.left && box.top < root.bottom && box.bottom > root.top;
  });
}

function visibleToFocusedReader(container: HTMLElement) {
  return document.visibilityState === 'visible' && document.hasFocus() && container.isConnected
    && container.clientWidth > 0 && container.clientHeight > 0 && !hasCoveringModal(container);
}

function getLocation(units: ReadingUnit[], container: HTMLElement) {
  const root = container.getBoundingClientRect();
  const visible = units.find((unit) => unit.getRects().some((rect) => rect.bottom > root.top && rect.top < root.bottom));
  const rect = visible?.getRects().find((item) => item.bottom > root.top && item.top < root.bottom);
  return {
    blockIndex: visible?.block.blockIndex ?? null,
    blockOffset: rect ? Math.max(0, Math.min(1, (root.top - rect.top) / Math.max(1, rect.height))) : null,
    scrollOffset: container.scrollHeight <= container.clientHeight ? 0
      : Math.max(0, Math.min(1, container.scrollTop / (container.scrollHeight - container.clientHeight))),
  };
}

export default function NodeContentStudy({ roadmapId, nodeId, allocationId, sourceHtml, learningScope, sanitizedHtml, registerExitHandler }: Props) {
  const reduceMotion = useReducedMotion();
  const target = useMemo(() => ({ roadmapId, nodeId, allocationId, resourceId: '__node_content__' }),
    [roadmapId, nodeId, allocationId]);
  const [evidence, setEvidence] = useState<StudyEvidence | null>(null);
  const [syncState, setSyncState] = useState<'loading' | 'ready' | 'syncing' | 'paused' | 'error' | 'revision' | 'completed'>('loading');
  const [closeChoice, setCloseChoice] = useState(false);
  const [reloadAvailable, setReloadAvailable] = useState(false);
  const [readingUnits, setReadingUnits] = useState<ReadingUnit[]>([]);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [expandedSection, setExpandedSection] = useState<string | null>(null);
  const [sectionOffset, setSectionOffset] = useState<Record<string, number>>({});
  const [sectionListOffset, setSectionListOffset] = useState(0);
  const [activeBlockIndex, setActiveBlockIndex] = useState<number | null>(null);
  const [countdownSecond, setCountdownSecond] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const exitResolve = useRef<((allowExit: boolean) => void) | null>(null);
  const retryCloseAction = useRef<(() => Promise<void>) | null>(null);
  const activeSession = useRef<string | null>(null);
  const localSessionMillis = useRef<Map<number, number>>(new Map());
  const acknowledgedSessionMillis = useRef<Map<number, number>>(new Map());
  const userInteracted = useRef(false);
  const restoringRef = useRef(false);
  const exitedRef = useRef(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const navigationUntilRef = useRef(0);

  useEffect(() => {
    let frontendSourceRevision: string | null = null;
    let sanitizedHtmlSha256: string | null = null;
    const diagnostic = (event: string, details: Record<string, unknown>) => developmentDiagnostic(event, {
      roadmapId, nodeId, learningScope, learningMode: true, contentSource: 'PUBLISHED',
      frontendSourceRevision, sanitizedHtmlSha256, ...details,
    });
    diagnostic('tracker-initialization', { result: 'STARTED' });
    let active = true;
    let trackingStopped = false;
    let restoring = false;
    let sessionId: string | null = null;
    let units: ReadingUnit[] = [];
    let observer: IntersectionObserver | null = null;
    let timer = 0;
    let heartbeat = 0;
    let offlineSince: number | null = navigator.onLine ? null : Date.now();
    let sequence = 0;
    let dirty = false;
    let flushRequested = false;
    let pending: Snapshot | null = null;
    let inFlight: Promise<boolean> | null = null;
    let lastTick = Date.now();
    let nearThresholdFlushed = false;
    let revisionId: string | null = null;
    let serverEvidence: StudyEvidence | null = null;
    let openInFlight = false;
    let openRetryAt = 0;
    let openRetryCount = 0;
    let openAttempt: { eventId: string; blockIndex: number } | null = null;
    let lastEligibilityReason = '';
    const reportEligibility = (reason: string, details: Record<string, unknown> = {}) => {
      if (reason === lastEligibilityReason) return;
      lastEligibilityReason = reason;
      diagnostic('session-eligibility', { reason, ...details });
    };
    const intersectingUnits = new Set<ReadingUnit>();
    const intersectionSince = new Map<ReadingUnit, number>();
    let unitsByTarget = new Map<Element, ReadingUnit[]>();
    const startDwell = new Map<number, number>();
    const imageBands = new Map<number, number[]>();
    localSessionMillis.current = new Map();
    acknowledgedSessionMillis.current = new Map();
    activeSession.current = null;
    userInteracted.current = false;
    restoringRef.current = false;
    exitedRef.current = false;
    navigationUntilRef.current = 0;
    setEvidence(null);
    setSyncState('loading');
    setCloseChoice(false);
    setReloadAvailable(false);
    setReadingUnits([]);
    setActiveBlockIndex(null);
    setCountdownSecond(null);
    setSectionOffset({});
    setSectionListOffset(0);

    const closeSession = async () => {
      const current = sessionId;
      if (!current) return;
      sessionId = null;
      activeSession.current = null;
      try { await resourceStudyService.close(target, current); } catch { /* accepted progress is already durable */ }
    };
    const stop = () => {
      trackingStopped = true;
      if (timer) window.clearInterval(timer);
      if (heartbeat) window.clearInterval(heartbeat);
      observer?.disconnect();
      timer = 0;
      heartbeat = 0;
    };
    const markCompleted = (updated: StudyEvidence) => {
      if (!updated.completedAt) return false;
      setEvidence(updated);
      setProgressPercent(100);
      setSyncState('completed');
      stop();
      void closeSession();
      return true;
    };
    const compareRevision = async () => {
      const latest = await resourceStudyService.evidence(target);
      if (latest.result && revisionId && latest.result.contentRevision !== revisionId) {
        trackingStopped = true;
        setEvidence(latest.result);
        setSyncState('revision');
        setReloadAvailable(true);
        stop();
        return true;
      }
      if (latest.result?.completedAt) return markCompleted(latest.result);
      return false;
    };

    const sendPending = async (): Promise<boolean> => {
      if (!sessionId) return false;
      if (!navigator.onLine) { setSyncState('paused'); return false; }
      if (!pending || !scrollRef.current) return true;
      const payload = pending;
      setSyncState('syncing');
      const delays = [2_000, 5_000, 10_000];
      for (let attempt = 0; attempt <= delays.length; attempt++) {
        try {
          const response = await resourceStudyService.position(target, sessionId, payload);
          if (!active) return false;
          if (response.result) {
            serverEvidence = response.result;
            setEvidence(response.result);
            payload.contentBlocks?.forEach((block) => acknowledgedSessionMillis.current.set(
              block.blockIndex, block.sessionQualifiedMillis,
            ));
            updateProgress();
            if (markCompleted(response.result)) return true;
          }
          if (pending === payload) pending = null;
          setSyncState('ready');
          return true;
        } catch (error) {
          const failure = responseError(error);
          diagnostic('activity-attempt-failed', {
            attempt: attempt + 1, status: failure.status ?? null, code: failure.code ?? null,
          });
          if (failure.status === 400 || failure.status === 403) {
            try {
              if (await compareRevision()) return false;
            } catch { /* access/network feedback is handled below */ }
            if (failure.message.includes('session') || failure.message.includes('expired')) {
              sessionId = null;
              activeSession.current = null;
              pending = null;
              dirty = false;
              sequence = 0;
              nearThresholdFlushed = false;
              localSessionMillis.current = new Map();
              acknowledgedSessionMillis.current = new Map();
              imageBands.clear();
              startDwell.clear();
              setSyncState('ready');
              return false;
            }
            trackingStopped = true;
            setSyncState('error');
            stop();
            return false;
          }
          if (attempt === delays.length) {
            setSyncState(navigator.onLine ? 'error' : 'paused');
            return false;
          }
          await new Promise<void>((resolve) => window.setTimeout(resolve, delays[attempt]));
        }
      }
      return false;
    };

    const flush = async (): Promise<boolean> => {
      if (inFlight) { flushRequested = true; return inFlight; }
      if (!sessionId) return false;
      if (!pending && dirty) {
        const container = scrollRef.current;
        if (!container) return false;
        sequence += 1;
        pending = {
          eventId: crypto.randomUUID(), visible: document.visibilityState === 'visible', focused: document.hasFocus(), sequence,
          contentRevision: revisionId ?? undefined,
          contentBlocks: [...localSessionMillis.current.entries()].map(([blockIndex, sessionQualifiedMillis]) => ({ blockIndex, sessionQualifiedMillis })),
          contentLocation: getLocation(units, container),
        };
        dirty = false;
      }
      if (!pending) return true;
      const work = sendPending();
      inFlight = work;
      const result = await work;
      inFlight = null;
      if (result && flushRequested && dirty && !trackingStopped) {
        flushRequested = false;
        return flush();
      }
      flushRequested = false;
      return result;
    };

    const startSession = async (blockIndex: number) => {
      if (sessionId) { reportEligibility('SESSION_ALREADY_OPEN'); return; }
      if (trackingStopped) { reportEligibility('TRACKING_STOPPED'); return; }
      if (openInFlight) { reportEligibility('SESSION_OPEN_IN_FLIGHT'); return; }
      if (!revisionId) { reportEligibility('REVISION_NOT_LOADED'); return; }
      if (!active) { reportEligibility('TRACKER_EFFECT_INACTIVE'); return; }
      if (Date.now() < openRetryAt) { reportEligibility('SESSION_OPEN_RETRY_BACKOFF'); return; }
      openAttempt ??= { eventId: crypto.randomUUID(), blockIndex };
      openInFlight = true;
      reportEligibility('SESSION_OPEN_REQUESTED', { blockIndex });
      diagnostic('session-open-attempt', { startEvidencePresent: true, blockIndex });
      setSyncState('syncing');
      try {
        const response = await resourceStudyService.open(target, openAttempt.eventId, {
          contentRevision: revisionId, blockIndex: openAttempt.blockIndex, visible: true, focused: true,
        });
        openInFlight = false;
        openRetryAt = 0;
        openRetryCount = 0;
        openAttempt = null;
        if (!active) {
          if (response.result?.sessionId) void resourceStudyService.close(target, response.result.sessionId);
          return;
        }
        diagnostic('session-open-response', {
          accepted: Boolean(response.result?.sessionId), completed: Boolean(response.result?.completedAt),
        });
        if (response.result) { serverEvidence = response.result; setEvidence(response.result); }
        if (response.result?.completedAt) { markCompleted(response.result); return; }
        if (!response.result?.sessionId) { trackingStopped = false; setSyncState('ready'); return; }
        sessionId = response.result.sessionId;
        activeSession.current = sessionId;
        localSessionMillis.current = new Map();
        acknowledgedSessionMillis.current = new Map();
        startDwell.clear();
        updateProgress();
        lastTick = Date.now();
        trackingStopped = false;
        setSyncState('ready');
      } catch (error) {
        openInFlight = false;
        const failure = responseError(error);
        diagnostic('session-open-failed', {
          status: failure.status ?? null, code: failure.code ?? null,
          retryCount: openRetryCount,
        });
        if (failure.status === 400 || failure.status === 403) {
          try { if (await compareRevision()) return; } catch { /* keep the content visible */ }
          trackingStopped = true;
          setSyncState('error');
          stop();
          return;
        }
        const retryDelays = [2_000, 5_000, 10_000];
        if (openRetryCount < retryDelays.length) {
          openRetryAt = Date.now() + retryDelays[openRetryCount++];
          setSyncState(navigator.onLine ? 'syncing' : 'paused');
        } else {
          openAttempt = null;
          openRetryAt = 0;
          openRetryCount = 0;
          startDwell.clear();
          setSyncState(navigator.onLine ? 'error' : 'paused');
        }
      }
    };

    const updateProgress = () => {
      const blocks = serverEvidence?.contentManifest ?? [];
      const aggregate = serverEvidence?.contentBlockMillis ?? {};
      const total = serverEvidence?.contentTotalWeightMillis ?? 0;
      let completed = 0;
      for (const block of blocks) {
        const local = Math.max(0, (localSessionMillis.current.get(block.blockIndex) ?? 0)
          - (acknowledgedSessionMillis.current.get(block.blockIndex) ?? 0));
        if (Math.min(block.requiredMillis, (aggregate[String(block.blockIndex)] ?? 0) + local) >= block.requiredMillis) {
          completed += block.requiredMillis;
        }
      }
      const percent = total > 0 ? Math.min(99, Math.floor((completed / total / 0.9) * 100)) : 0;
      setProgressPercent((current) => current === percent ? current : percent);
      if (sessionId && !nearThresholdFlushed && total > 0 && completed * 100 >= total * 90) {
        nearThresholdFlushed = true;
        void flush();
      }
    };

    const blockComplete = (unit: ReadingUnit) => {
      const blockIndex = unit.block.blockIndex;
      const aggregate = serverEvidence?.contentBlockMillis?.[String(blockIndex)] ?? 0;
      const local = Math.max(0, (localSessionMillis.current.get(blockIndex) ?? 0)
        - (acknowledgedSessionMillis.current.get(blockIndex) ?? 0));
      return Math.min(unit.block.requiredMillis, aggregate + local) >= unit.block.requiredMillis;
    };

    const sample = () => {
      if (trackingStopped) { reportEligibility('TRACKING_STOPPED'); return; }
      if (restoring) { reportEligibility('RESTORE_IN_PROGRESS'); return; }
      if (!scrollRef.current) { reportEligibility('READER_CONTAINER_UNAVAILABLE'); return; }
      const now = Date.now();
      if (now < navigationUntilRef.current) { lastTick = now; return; }
      const previousTick = lastTick;
      const delta = now - previousTick;
      lastTick = now;
      if (delta <= 0 || delta > 1_000) return; // do not count browser-suspended timer gaps
      if (!navigator.onLine) {
        offlineSince ??= now;
        if (now - offlineSince >= 30_000) { setSyncState('paused'); return; }
      } else offlineSince = null;
      const container = scrollRef.current;
      const focused = visibleToFocusedReader(container);
      let started = false;
      let readyCount = 0;
      const intersectingCount = intersectingUnits.size;
      let qualifyingCount = 0;
      let countdownBlock: ReadingUnit | null = null;
      for (const unit of intersectingUnits) {
        if (blockComplete(unit)) continue;
        if (!focused) {
          startDwell.delete(unit.block.blockIndex);
          continue;
        }
        const intersectedAt = intersectionSince.get(unit) ?? previousTick;
        const unitDelta = Math.max(0, Math.min(delta, now - Math.max(previousTick, intersectedAt)));
        if (unitDelta === 0) continue;
        const ready = unit.ready();
        if (!ready) {
          startDwell.delete(unit.block.blockIndex);
          continue;
        }
        const fractions = visibleFractions(unit, container);
        if (ready) readyCount++;
        // IO limits geometry work; live geometry rechecks 70% to reject stale intersection entries.
        const observed = focused && fractions.some((ratio) => ratio >= 0.7);
        if (observed) qualifyingCount++;
        if (observed && !countdownBlock) countdownBlock = unit;
        if (!sessionId) {
          if (observed) {
            const dwell = (startDwell.get(unit.block.blockIndex) ?? 0) + unitDelta;
            startDwell.set(unit.block.blockIndex, dwell);
            if (dwell >= 1_000 && !started) { started = true; void startSession(unit.block.blockIndex); }
          } else startDwell.delete(unit.block.blockIndex);
          continue;
        }
        if (!observed) continue;
        if (unit.image && fractions.length === 4) {
          const bands = imageBands.get(unit.block.blockIndex) ?? [0, 0, 0, 0];
          fractions.forEach((fraction, index) => { if (fraction >= 0.7) bands[index] = Math.min(1_250, bands[index] + unitDelta); });
          imageBands.set(unit.block.blockIndex, bands);
          const qualified = Math.min(unit.block.requiredMillis, Math.min(...bands) * 4);
          const prior = localSessionMillis.current.get(unit.block.blockIndex) ?? 0;
          if (qualified > prior) {
            localSessionMillis.current.set(unit.block.blockIndex, qualified); dirty = true;
            if (qualified >= unit.block.requiredMillis && prior < unit.block.requiredMillis) updateProgress();
          }
        } else {
          const current = localSessionMillis.current.get(unit.block.blockIndex) ?? 0;
          if (current < unit.block.requiredMillis) {
            const qualified = Math.min(unit.block.requiredMillis, current + unitDelta);
            localSessionMillis.current.set(unit.block.blockIndex, qualified);
            dirty = true;
            if (qualified >= unit.block.requiredMillis) updateProgress();
          }
        }
      }
      if (sessionId && countdownBlock) {
        const blockIndex = countdownBlock.block.blockIndex;
        const aggregate = serverEvidence?.contentBlockMillis?.[String(blockIndex)] ?? 0;
        const local = Math.max(0, (localSessionMillis.current.get(blockIndex) ?? 0)
          - (acknowledgedSessionMillis.current.get(blockIndex) ?? 0));
        const seconds = Math.ceil(Math.max(0, countdownBlock.block.requiredMillis - aggregate - local) / 1000);
        setActiveBlockIndex((current) => current === blockIndex ? current : blockIndex);
        setCountdownSecond((current) => current === seconds ? current : seconds);
      } else {
        setActiveBlockIndex((current) => current == null ? current : null);
        setCountdownSecond((current) => current == null ? current : null);
      }
      if (!sessionId && !started) {
        if (document.visibilityState !== 'visible') reportEligibility('DOCUMENT_HIDDEN');
        else if (!document.hasFocus()) reportEligibility('WINDOW_UNFOCUSED');
        else if (hasCoveringModal(container)) reportEligibility('COVERED_BY_MODAL');
        else if (intersectingCount === 0) reportEligibility('NO_INTERSECTING_TARGET', { unitCount: units.length });
        else if (readyCount === 0) reportEligibility('NO_READY_BLOCK', { readyCount, intersectingCount });
        else if (qualifyingCount === 0) reportEligibility('NO_BLOCK_AT_70_PERCENT', { readyCount, intersectingCount });
        else reportEligibility('VALID_READ_DWELL_PENDING', { qualifyingCount });
      } else if (started) {
        lastEligibilityReason = '';
      }
    };

    const closeWithinLimit = async (): Promise<boolean> => {
      if (!sessionId) return true;
      if (!dirty && !pending && !inFlight) { await closeSession(); return true; }
      const result = await Promise.race([
        flush(), new Promise<boolean>((resolve) => window.setTimeout(() => resolve(false), 3_000)),
      ]);
      if (result && !dirty && !pending) { await closeSession(); return true; }
      setCloseChoice(true);
      return false;
    };

    const exitHandler = async () => {
      if (exitedRef.current) return true;
      return new Promise<boolean>((resolve) => {
        exitResolve.current = resolve;
        void closeWithinLimit().then((allow) => {
          if (allow) {
            exitedRef.current = true;
            exitResolve.current = null;
            resolve(true);
          }
        });
      });
    };
    retryCloseAction.current = async () => {
      setCloseChoice(false);
      const result = await flush();
      if (result && !dirty && !pending) {
        await closeSession();
        exitedRef.current = true;
        exitResolve.current?.(true);
        exitResolve.current = null;
      } else setCloseChoice(true);
    };
    registerExitHandler?.(exitHandler);

    const onVisibility = () => { if (document.visibilityState !== 'visible') void flush(); };
    const onBlur = () => { void flush(); };
    const onPageHide = () => { void flush(); };
    const onOffline = () => { offlineSince = Date.now(); setSyncState('paused'); };
    const onOnline = async () => {
      offlineSince = null;
      try {
        const latest = await resourceStudyService.evidence(target);
        if (!active) return;
        if (latest.result && revisionId && latest.result.contentRevision !== revisionId) {
          setEvidence(latest.result); setSyncState('revision'); setReloadAvailable(true); stop(); return;
        }
        if (latest.result?.completedAt) { markCompleted(latest.result); return; }
        if (latest.result) setEvidence(latest.result);
        if (sessionId && pending) void flush();
        else setSyncState('ready');
      } catch { setSyncState('paused'); }
    };

    void resourceStudyService.evidence(target).then(async (response) => {
      if (!active) return;
      if (!response.result) {
        diagnostic('tracker-initialization', { result: 'BLOCKED', reason: 'EVIDENCE_RESULT_EMPTY' });
        return;
      }
      const currentEvidence = response.result;
      setEvidence(currentEvidence);
      try {
        [frontendSourceRevision, sanitizedHtmlSha256] = await Promise.all([
          textFingerprint(`__node_content__\nCONTENT\n${sourceHtml}`),
          textFingerprint(sanitizedHtml),
        ]);
      } catch {
        // Identity diagnostics must never prevent reading or tracking.
      }
      diagnostic('published-content-identity', {
        backendEvidenceRevision: currentEvidence.contentRevision,
        manifestRevision: currentEvidence.contentRevision,
        frontendSourceRevisionMatchesEvidence: frontendSourceRevision === currentEvidence.contentRevision,
        manifestBlockCount: currentEvidence.contentManifest?.length ?? 0,
        totalWeightMillis: currentEvidence.contentTotalWeightMillis ?? 0,
      });
      if (!frontendSourceRevision || frontendSourceRevision !== currentEvidence.contentRevision) {
        diagnostic('tracker-initialization', {
          result: 'BLOCKED',
          reason: frontendSourceRevision ? 'PUBLISHED_SOURCE_REVISION_MISMATCH' : 'SOURCE_REVISION_UNAVAILABLE',
          backendEvidenceRevision: currentEvidence.contentRevision,
        });
        setSyncState('error');
        return;
      }
      revisionId = currentEvidence.contentRevision;
      serverEvidence = currentEvidence;
      if (currentEvidence.completedAt) {
        diagnostic('tracker-initialization', { result: 'NOT_STARTED', reason: 'ALREADY_COMPLETED' });
        setSyncState('completed'); return;
      }
      const manifest = currentEvidence.contentManifest ?? [];
      if (!manifest.length || !currentEvidence.contentTotalWeightMillis) {
        diagnostic('tracker-initialization', { result: 'NOT_TRACKABLE', reason: 'EMPTY_MANIFEST_OR_WEIGHT' });
        setSyncState('ready'); return;
      }
      const container = scrollRef.current;
      if (!container) {
        diagnostic('tracker-initialization', { result: 'BLOCKED', reason: 'READER_CONTAINER_UNAVAILABLE' });
        return;
      }
      diagnostic('evidence-loaded', {
        backendEvidenceRevision: currentEvidence.contentRevision,
        manifestRevision: currentEvidence.contentRevision,
        manifestRevisionSource: 'GET evidence response generated from backend Published context',
        sourceRevisionAlgorithm: 'sha256(__node_content__\\nCONTENT\\nraw-frontend-html)',
        frontendSourceRevisionMatchesEvidence: frontendSourceRevision === currentEvidence.contentRevision,
        manifestBlockCount: manifest.length,
        manifestTypeCounts: manifest.reduce<Record<string, number>>((counts, block) => {
          counts[block.type] = (counts[block.type] ?? 0) + 1;
          return counts;
        }, {}),
        totalWeightMillis: currentEvidence.contentTotalWeightMillis,
        readerTracked: currentEvidence.readerTracked,
        completed: Boolean(currentEvidence.completedAt),
      });
      const reportManifest = (manifestDiagnostic: ReadingManifestDiagnostic) => {
        diagnostic('manifest-validation', manifestDiagnostic);
      };
      const mappedUnits = await mapReadingManifest(container, manifest, reportManifest);
      if (!active) return;
      if (!mappedUnits) {
        diagnostic('tracker-initialization', { result: 'BLOCKED', reason: 'MANIFEST_MISMATCH' });
        setSyncState('error'); return;
      }
      units = mappedUnits;
      setReadingUnits(mappedUnits);
      unitsByTarget = new Map();
      for (const unit of units) {
        const group = unitsByTarget.get(unit.observe) ?? [];
        group.push(unit);
        unitsByTarget.set(unit.observe, group);
      }

      const hasSavedPosition = currentEvidence.contentLocation?.blockIndex != null
        || currentEvidence.contentLocation?.scrollOffset != null;
      if (!userInteracted.current && hasSavedPosition && currentEvidence.contentLocation) {
        const position = currentEvidence.contentLocation;
        restoring = true;
        restoringRef.current = true;
        if (position.blockIndex != null) {
          const unit = units.find((candidate) => candidate.block.blockIndex === position.blockIndex);
          const rect = unit?.getRects()[0];
          if (rect) {
            const root = container.getBoundingClientRect();
            container.scrollTop += rect.top - root.top + (position.blockOffset ?? 0) * rect.height;
          } else if (position.scrollOffset != null) {
            container.scrollTop = position.scrollOffset * Math.max(0, container.scrollHeight - container.clientHeight);
          }
        } else if (position.scrollOffset != null) {
          container.scrollTop = position.scrollOffset * Math.max(0, container.scrollHeight - container.clientHeight);
        }
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
        restoring = false;
        restoringRef.current = false;
      }
      try {
        observer = new IntersectionObserver((entries) => {
          entries.forEach((entry) => {
            for (const unit of unitsByTarget.get(entry.target) ?? []) {
              if (entry.isIntersecting) {
                if (!intersectingUnits.has(unit)) intersectionSince.set(unit, Date.now());
                intersectingUnits.add(unit);
              } else {
                intersectingUnits.delete(unit);
                intersectionSince.delete(unit);
                startDwell.delete(unit.block.blockIndex);
              }
            }
          });
        }, { root: container, threshold: 0 });
        unitsByTarget.forEach((_targetUnits, targetElement) => observer?.observe(targetElement));
      } catch (error) {
        diagnostic('observer-initialization', {
          result: 'FAILED', errorName: error instanceof Error ? error.name : 'UnknownError',
          unitCount: units.length,
        });
        throw error;
      }
      diagnostic('observer-initialization', {
        result: 'READY', unitCount: units.length,
        uniqueTargets: unitsByTarget.size,
      });
      updateProgress();
      lastTick = Date.now();
      timer = window.setInterval(sample, 250);
      heartbeat = window.setInterval(() => { if (dirty) void flush(); }, 10_000);
      setSyncState('ready');
      diagnostic('tracker-initialization', { result: 'READY', unitCount: units.length });
    }).catch((error) => {
      if (active) {
        diagnostic('tracker-initialization', {
          result: 'FAILED', errorName: error instanceof Error ? error.name : 'UnknownError',
          status: responseError(error).status ?? null,
        });
        setSyncState('error');
      }
    });

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      active = false;
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      registerExitHandler?.(null);
      retryCloseAction.current = null;
      if (sessionId) void resourceStudyService.close(target, sessionId);
      if (exitResolve.current) { exitResolve.current(false); exitResolve.current = null; }
    };
  }, [allocationId, learningScope, nodeId, roadmapId, sanitizedHtml, sourceHtml, target, registerExitHandler]);

  const resolveCloseAnyway = async () => {
    setCloseChoice(false);
    try { if (activeSession.current) await resourceStudyService.close(target, activeSession.current); } catch { /* user chose to close */ }
    exitedRef.current = true;
    exitResolve.current?.(true);
    exitResolve.current = null;
  };
  const continueReading = () => {
    setCloseChoice(false);
    exitResolve.current?.(false);
    exitResolve.current = null;
  };
  const retryClose = async () => { await retryCloseAction.current?.(); };

  const readingSections = useMemo(() => {
    if (!readingUnits.length) return [] as Array<{ key: string; title: string; units: ReadingUnit[] }>;
    if (readingUnits.some((unit) => unit.heading)) {
      const grouped = new Map<string, ReadingUnit[]>();
      readingUnits.forEach((unit) => {
        const key = unit.headingKey || unit.heading || 'Introduction';
        grouped.set(key, [...(grouped.get(key) ?? []), unit]);
      });
      return [...grouped.entries()].map(([key, units]) => ({ key, title: units[0]?.heading || 'Introduction', units }));
    }
    const result: Array<{ key: string; title: string; units: ReadingUnit[] }> = [];
    for (let index = 0; index < readingUnits.length; index += 20) {
      result.push({ key: `section-${index / 20 + 1}`, title: `Section ${index / 20 + 1}`, units: readingUnits.slice(index, index + 20) });
    }
    return result;
  }, [readingUnits]);

  const unitStatus = (unit: ReadingUnit) => {
    const blockIndex = unit.block.blockIndex;
    const confirmed = evidence?.contentBlockMillis?.[String(blockIndex)] ?? 0;
    const local = Math.max(0, (localSessionMillis.current.get(blockIndex) ?? 0)
      - (acknowledgedSessionMillis.current.get(blockIndex) ?? 0));
    if (Math.min(unit.block.requiredMillis, confirmed) >= unit.block.requiredMillis) return 'completed';
    if (Math.min(unit.block.requiredMillis, confirmed + local) >= unit.block.requiredMillis) return 'syncing';
    if ((syncState === 'ready' || syncState === 'syncing') && activeBlockIndex === blockIndex && countdownSecond != null) return 'reading';
    return confirmed + local > 0 ? 'paused' : 'unread';
  };

  const navigateToUnit = (unit: ReadingUnit) => {
    const container = scrollRef.current;
    if (!container) return;
    const rect = unit.getRects()[0];
    if (!rect) return;
    navigationUntilRef.current = Date.now() + 400;
    if (activeBlockIndex !== unit.block.blockIndex) setActiveBlockIndex(unit.block.blockIndex);
    setCountdownSecond(null);
    const sectionIndex = readingSections.findIndex((section) => section.units.includes(unit));
    const section = readingSections[sectionIndex];
    if (section) {
      setOutlineOpen(true);
      setSectionListOffset(Math.floor(sectionIndex / 20) * 20);
      setExpandedSection(section.key);
      const unitOffset = section.units.indexOf(unit);
      setSectionOffset((current) => ({ ...current, [section.key]: Math.floor(unitOffset / 20) * 20 }));
    }
    container.scrollTop += rect.top - container.getBoundingClientRect().top - 16;
  };

  const findUnread = (fromBlockIndex: number) => {
    if (!readingUnits.length) return null;
    for (let offset = 0; offset < readingUnits.length; offset += 1) {
      const unit = readingUnits[(fromBlockIndex + offset) % readingUnits.length];
      const state = unitStatus(unit);
      if (state === 'unread' || state === 'paused') return unit;
    }
    return null;
  };

  const statusText = syncState === 'loading' ? 'Loading reading progress…'
    : syncState === 'syncing' ? 'Syncing reading progress…'
      : syncState === 'paused' ? 'Reading timer paused while offline.'
        : syncState === 'error' ? 'Reading progress could not sync. Your content is still available.'
          : syncState === 'revision' ? 'This content has been updated. Reload to continue tracking the new version.'
            : syncState === 'completed' ? 'Reading complete.' : '';

  return <div className="min-h-0 flex-1 flex flex-col">
    {!!evidence?.contentTotalWeightMillis && <div className="shrink-0" aria-label="Reading progress">
      <div className="h-1 w-full overflow-hidden rounded-full bg-ink-100" role="progressbar"
        aria-label="Reading progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progressPercent}>
        <div className="h-full bg-primary-600 transition-[width] duration-300 motion-reduce:transition-none"
          style={{ width: `${progressPercent}%` }} />
      </div>
      <div className="min-h-5 pt-1 text-xs text-ink-500" role="status">{statusText}</div>
      {syncState === 'error' && <button type="button" onClick={() => window.location.reload()} className="mb-1 text-xs font-semibold text-primary-700 underline">Reload to retry reading progress</button>}
      <div className="flex flex-wrap items-center gap-2 py-1 text-xs">
        <button type="button" className="rounded border border-ink-300 px-2 py-1 focus-visible:outline focus-visible:outline-2" aria-expanded={outlineOpen} onClick={() => setOutlineOpen((open) => !open)}>{outlineOpen ? 'Hide reading outline' : 'Show reading outline'}</button>
        {syncState !== 'completed' && <><button type="button" className="rounded border border-ink-300 px-2 py-1 focus-visible:outline focus-visible:outline-2" onClick={() => { const first = findUnread(0); if (first) navigateToUnit(first); }}>First unread</button>
        <button type="button" className="rounded border border-ink-300 px-2 py-1 focus-visible:outline focus-visible:outline-2" onClick={() => { const index = readingUnits.findIndex((unit) => unit.block.blockIndex === activeBlockIndex); const next = findUnread(index < 0 ? 0 : index + 1); if (next) navigateToUnit(next); }}>Next unread</button></>}
        {(syncState === 'ready' || syncState === 'syncing') && activeBlockIndex != null && countdownSecond != null && <span aria-live="off" className="border-l-2 border-primary-500 pl-2 text-ink-700">
          Reading segment {activeBlockIndex + 1}: {readingUnits.find((unit) => unit.block.blockIndex === activeBlockIndex)?.label || readingUnits.find((unit) => unit.block.blockIndex === activeBlockIndex)?.block.type} · {countdownSecond}s left
        </span>}
      </div>
      <AnimatePresence initial={false}>
      {outlineOpen && <motion.nav key="reading-outline" aria-label="Reading outline"
        initial={reduceMotion ? false : { height: 0, opacity: 0, y: -8 }}
        animate={{ height: 'auto', opacity: 1, y: 0 }}
        exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0, y: -8 }}
        transition={{ duration: reduceMotion ? 0 : 0.22, ease: 'easeInOut' }}
        className="mb-2 max-h-64 overflow-y-auto rounded-lg border border-ink-200 bg-[var(--surface)] p-2">
        <div className="mb-2 flex items-center justify-between text-xs text-ink-600"><span>Section progress is weighted by reading time</span><span>{readingUnits.length} segments</span></div>
        {readingSections.slice(sectionListOffset, sectionListOffset + 20).map((section) => {
          const totalWeight = section.units.reduce((total, unit) => total + unit.block.requiredMillis, 0);
          const confirmedWeight = section.units.reduce((total, unit) => total + Math.min(unit.block.requiredMillis,
            evidence?.contentBlockMillis?.[String(unit.block.blockIndex)] ?? 0), 0);
          const pendingWeight = section.units.reduce((total, unit) => {
            const confirmed = Math.min(unit.block.requiredMillis, evidence?.contentBlockMillis?.[String(unit.block.blockIndex)] ?? 0);
            const local = Math.max(0, (localSessionMillis.current.get(unit.block.blockIndex) ?? 0)
              - (acknowledgedSessionMillis.current.get(unit.block.blockIndex) ?? 0));
            return total + Math.max(0, Math.min(unit.block.requiredMillis, confirmed + local) - confirmed);
          }, 0);
          const expanded = expandedSection === section.key;
          const firstIncomplete = section.units.find((unit) => unitStatus(unit) === 'unread' || unitStatus(unit) === 'paused');
          return <section key={section.key} className="border-t border-ink-100 py-1">
            <div className="flex items-center gap-2">
              <button type="button" className="min-w-0 flex-1 truncate text-left font-medium focus-visible:outline focus-visible:outline-2" aria-expanded={expanded} onClick={() => setExpandedSection(expanded ? null : section.key)}>{section.title}</button>
              <span className="text-xs" aria-label={`${Math.floor(confirmedWeight / Math.max(1, totalWeight) * 100)} percent confirmed`}>{Math.floor(confirmedWeight / Math.max(1, totalWeight) * 100)}%</span>
              {pendingWeight > 0 && <span className="text-xs text-primary-700">{Math.floor(pendingWeight / Math.max(1, totalWeight) * 100)}% syncing</span>}
              {firstIncomplete && <button type="button" className="text-xs text-primary-700 underline" onClick={() => navigateToUnit(firstIncomplete)}>Go to unread</button>}
            </div>
            <div className="mt-1 h-1 overflow-hidden rounded bg-ink-100" role="progressbar" aria-label={`${section.title} confirmed progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(confirmedWeight / Math.max(1, totalWeight) * 100)}><div className="h-full bg-success-600" style={{ width: `${Math.floor(confirmedWeight / Math.max(1, totalWeight) * 100)}%` }} /></div>
            <AnimatePresence initial={false}>
            {expanded && <motion.div key={`outline-section-${section.key}`}
              initial={reduceMotion ? false : { height: 0, opacity: 0, y: -5 }}
              animate={{ height: 'auto', opacity: 1, y: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0, y: -5 }}
              transition={{ duration: reduceMotion ? 0 : 0.18, ease: 'easeInOut' }}
              className="mt-1 grid gap-1 overflow-hidden sm:grid-cols-2">{section.units.slice(sectionOffset[section.key] ?? 0, (sectionOffset[section.key] ?? 0) + 20).map((unit) => {
              const status = unitStatus(unit);
              const isActive = activeBlockIndex === unit.block.blockIndex;
              return <button key={unit.block.blockIndex} type="button" onClick={() => navigateToUnit(unit)} aria-current={isActive ? 'location' : undefined} className="flex min-w-0 items-center justify-between gap-2 rounded px-2 py-1 text-left text-xs hover:bg-ink-50 focus-visible:outline focus-visible:outline-2">
                <span className="truncate">{unit.label || `${unit.block.type} ${unit.block.blockIndex + 1}`}</span><span className="shrink-0">{status === 'completed' ? '✓ Completed' : status === 'syncing' ? '↻ Syncing' : status === 'reading' ? '● Reading' : status === 'paused' ? '◐ Paused' : '○ Unread'}</span>
              </button>;
            })}{section.units.length > (sectionOffset[section.key] ?? 0) + 20 && <button type="button" className="text-left text-xs text-primary-700 underline" onClick={() => setSectionOffset((current) => ({ ...current, [section.key]: (current[section.key] ?? 0) + 20 }))}>Show next 20 segments</button>}</motion.div>}
            </AnimatePresence>
          </section>;
        })}
        {readingSections.length > sectionListOffset + 20 && <button type="button" className="mt-2 text-xs text-primary-700 underline" onClick={() => setSectionListOffset((offset) => offset + 20)}>Show next 20 sections</button>}
      </motion.nav>}
      </AnimatePresence>
      {reloadAvailable && <button type="button" onClick={() => window.location.reload()}
        className="mb-2 text-xs font-semibold text-primary-700 underline">Reload updated content</button>}
    </div>}
    <div ref={scrollRef} onScroll={() => {
      if (!restoringRef.current) userInteracted.current = true;
    }}
      className="tiptap-content mt-1 min-h-0 flex-1 overflow-y-auto overscroll-y-contain rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4"
      dangerouslySetInnerHTML={{ __html: sanitizedHtml }} />
    {closeChoice && <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="status">
      <p>Reading progress is still waiting to sync.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" onClick={() => void retryClose()} className="rounded border px-2 py-1">Retry</button>
        <button type="button" onClick={() => void resolveCloseAnyway()} className="rounded border px-2 py-1">Close anyway</button>
        <button type="button" onClick={continueReading} className="rounded border px-2 py-1">Continue reading</button>
      </div>
    </div>}
    <span className="sr-only" aria-live="polite">{statusText}</span>
  </div>;
}
