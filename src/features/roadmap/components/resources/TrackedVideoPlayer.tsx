import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { storageService } from '../../../../service/storage.service';
import { resourceStudyService, type StudyEvidence, type StudyTarget } from '../../../../service/resource-study.service';
import type { Resource } from '../../../../types/Node';
import { getResourceHref } from '../nodes/resource-link';

type Props = { target: StudyTarget; resource: Resource; onClose: () => void; onEvidenceChange?: (evidence: StudyEvidence) => void };
type PendingPulse = {
  pulse: { sequence: number; startMillis: number; endMillis: number; playing: boolean; visible: boolean; focused: boolean; seeking: boolean };
  eventId: string;
};

const HEARTBEAT_MILLIS = 10_000;
const RETRY_MILLIS = 1_000;
const TRACKING_TIMEOUT_MILLIS = 30_000;
const COOKIE_RENEW_MILLIS = 10 * 60_000;

export default function TrackedVideoPlayer({ target, resource, onClose, onEvidenceChange }: Props) {
  const requestTarget = useMemo(() => ({ roadmapId: target.roadmapId, nodeId: target.nodeId,
    resourceId: target.resourceId, allocationId: target.allocationId }),
  [target.roadmapId, target.nodeId, target.resourceId, target.allocationId]);
  const [evidence, setEvidence] = useState<StudyEvidence | null>(null);
  const [source, setSource] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const session = useRef<string | null>(null);
  const frontier = useRef(0);
  const tentativeFrontier = useRef(0);
  const latestTime = useRef(0);
  const previousSample = useRef<{ position: number; at: number } | null>(null);
  const seeking = useRef(false);
  const buffering = useRef(false);
  const pendingPulse = useRef<PendingPulse | null>(null);
  const sequence = useRef(0);
  const sending = useRef(false);
  const failedAt = useRef<number | null>(null);
  const retryTimer = useRef<number | null>(null);
  const active = useRef(true);
  const flushRef = useRef<(forceVisible?: boolean) => Promise<void>>(async () => {});

  useEffect(() => {
    if (evidence) onEvidenceChange?.(evidence);
  }, [evidence, onEvidenceChange]);

  useEffect(() => {
    let mounted = true;
    active.current = true;
    let renewalTimer: number | null = null;
    let closeSession: string | null = null;
    void (async () => {
      try {
        const existing = await resourceStudyService.evidence(requestTarget);
        if (!mounted) return;
        if (!existing.result?.trackingSupported || !resource.fileId) {
          setError('This video cannot be tracked and cannot unlock a required quiz.');
          return;
        }
        await storageService.issueMediaCookie(resource.fileId);
        if (!mounted) return;
        renewalTimer = window.setInterval(() => {
          void storageService.issueMediaCookie(resource.fileId!).catch(() => {
            if (mounted) setError('Media access could not be renewed. Reconnect to continue watching.');
          });
        }, COOKIE_RENEW_MILLIS);
        const opened = await resourceStudyService.open(requestTarget);
        if (!opened.result?.sessionId) throw new Error('Unable to open a video study session.');
        if (!mounted) {
          void resourceStudyService.close(requestTarget, opened.result.sessionId);
          return;
        }
        closeSession = opened.result.sessionId;
        session.current = closeSession;
        const initial = opened.result;
        const savedFrontier = initial.maxWatchedMillis ?? initial.resumePositionMillis ?? 0;
        frontier.current = savedFrontier;
        tentativeFrontier.current = savedFrontier;
        setEvidence(initial);
        setSource(storageService.getDirectAccessUrl(resource.fileId!));
      } catch {
        if (mounted) setError('Unable to open the video or renew its media access.');
      }
    })();
    return () => {
      mounted = false;
      void flushRef.current();
      active.current = false;
      if (renewalTimer !== null) window.clearInterval(renewalTimer);
      if (retryTimer.current !== null) window.clearTimeout(retryTimer.current);
      if (closeSession) void resourceStudyService.close(requestTarget, closeSession);
    };
  }, [requestTarget, resource.fileId]);

  const flush = useCallback(async (forceVisible = false) => {
    const element = video.current;
    const sessionId = session.current;
    if (!active.current || !element || !sessionId || evidence?.completedAt) return;
    if (sending.current) return;
    if (!pendingPulse.current) {
      const startMillis = frontier.current;
      const endMillis = Math.min(Math.floor(latestTime.current * 1000), evidence?.durationMillis ?? Infinity);
      if (endMillis <= startMillis || seeking.current || buffering.current) return;
      pendingPulse.current = {
        eventId: crypto.randomUUID(),
        pulse: { sequence: ++sequence.current, startMillis, endMillis, playing: true,
          visible: forceVisible || !document.hidden, focused: document.hasFocus(), seeking: false },
      };
    }
    sending.current = true;
    const pending = pendingPulse.current;
    try {
      const result = await resourceStudyService.videoPulse(requestTarget, sessionId, pending.pulse, pending.eventId);
      if (result.result) {
        const next = result.result;
        const savedFrontier = next.maxWatchedMillis ?? next.resumePositionMillis ?? next.coveredMillis ?? 0;
        if (!next.completedAt && savedFrontier < pending.pulse.endMillis) {
          frontier.current = Math.max(frontier.current, savedFrontier);
          tentativeFrontier.current = frontier.current;
          pendingPulse.current = null;
          failedAt.current = null;
          element.pause();
          element.currentTime = frontier.current / 1000;
          latestTime.current = element.currentTime;
          setEvidence(next);
          setError('This playback segment was not recorded. Continue from the last saved position.');
          return;
        }
        frontier.current = Math.max(frontier.current, savedFrontier);
        tentativeFrontier.current = Math.max(tentativeFrontier.current, frontier.current);
        setEvidence(next);
      }
      pendingPulse.current = null;
      failedAt.current = null;
      if (retryTimer.current !== null) window.clearTimeout(retryTimer.current);
      retryTimer.current = null;
      setError((current) => current?.startsWith('Connection lost') || current?.startsWith('Media access') ? null : current);
    } catch {
      if (failedAt.current === null) failedAt.current = Date.now();
      const timedOut = Date.now() - failedAt.current >= TRACKING_TIMEOUT_MILLIS;
      if (timedOut && !element.paused) {
        element.pause();
        setError('Connection lost. Please reconnect to continue watching.');
      }
      if (active.current && retryTimer.current === null) {
        retryTimer.current = window.setTimeout(() => {
          retryTimer.current = null;
          void flushRef.current();
        }, RETRY_MILLIS);
      }
    } finally {
      sending.current = false;
    }
  }, [evidence, requestTarget]);

  useEffect(() => { flushRef.current = flush; }, [flush]);

  useEffect(() => {
    const timer = evidence?.completedAt ? null : window.setInterval(() => {
      const element = video.current;
      if (pendingPulse.current) void flushRef.current();
      else if (element && !element.paused && !buffering.current && !seeking.current) void flushRef.current();
    }, HEARTBEAT_MILLIS);
    const onVisibility = () => {
      if (document.hidden) {
        void flushRef.current(true);
        video.current?.pause();
      }
    };
    const onLeaving = () => { void flushRef.current(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onLeaving);
    return () => {
      if (timer !== null) window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onLeaving);
      void flushRef.current();
    };
  }, [evidence?.completedAt]);

  const onLoaded = () => {
    const element = video.current;
    if (!element || !evidence) return;
    if (!Number.isFinite(element.duration) || Math.abs(element.duration * 1000 - evidence.durationMillis) > 1500) {
      element.pause();
      setError('The video duration does not match the server metadata. Progress will not be recorded.');
      return;
    }
    if (!evidence.completedAt && frontier.current > 0 && frontier.current < evidence.durationMillis)
      element.currentTime = frontier.current / 1000;
    latestTime.current = element.currentTime;
    previousSample.current = { position: element.currentTime, at: Date.now() };
  };

  const samplePlayback = () => {
    const element = video.current;
    if (!element) return;
    const position = element.currentTime;
    const now = Date.now();
    const previous = previousSample.current;
    latestTime.current = position;
    if (element.playbackRate === 1 && !buffering.current && !seeking.current && !document.hidden && previous) {
      const deltaMillis = Math.round((position - previous.position) * 1000);
      const elapsedMillis = now - previous.at;
      if (deltaMillis >= 0 && deltaMillis <= elapsedMillis + 1000)
        tentativeFrontier.current = Math.max(tentativeFrontier.current, Math.round(position * 1000));
    }
    previousSample.current = { position, at: now };
  };

  const onSeekStart = () => {
    const element = video.current;
    if (!element || evidence?.completedAt) return;
    void flushRef.current();
    seeking.current = true;
    const allowed = Math.max(frontier.current, tentativeFrontier.current);
    if (element.currentTime * 1000 > allowed + 100) {
      element.currentTime = allowed / 1000;
      latestTime.current = allowed / 1000;
    }
  };

  const onSeekEnd = () => {
    const element = video.current;
    if (!element) return;
    if (!evidence?.completedAt && element.currentTime * 1000 > tentativeFrontier.current + 100) {
      element.currentTime = tentativeFrontier.current / 1000;
      latestTime.current = tentativeFrontier.current / 1000;
    }
    seeking.current = false;
    previousSample.current = { position: element.currentTime, at: Date.now() };
  };

  return <section role="dialog" aria-modal="true" aria-label={`Watch ${resource.title}`} className="flex max-h-[calc(100dvh-2rem)] min-h-0 w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white p-4 shadow-xl sm:p-5">
    <header className="mb-3 flex shrink-0 items-center justify-between gap-3"><h2 className="min-w-0 break-words text-lg font-bold">{resource.title}</h2><button type="button" onClick={onClose} className="shrink-0">Close</button></header>
    {error && <p role="alert" className="mb-3 text-red-700">{error}</p>}
    {error && !source && getResourceHref(resource) && <a href={getResourceHref(resource)!} target="_blank" rel="noreferrer" className="text-primary-700 underline">Open external video</a>}
    {source ? <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl bg-black">
      <video ref={video} src={source} crossOrigin="use-credentials" controls className="h-auto w-auto max-h-[calc(100dvh-11rem)] max-w-full object-contain" onLoadedMetadata={onLoaded}
      onPlay={() => {
        const element = video.current;
        if (!element) return;
        if (element.playbackRate !== 1) element.playbackRate = 1;
        previousSample.current = { position: element.currentTime, at: Date.now() };
      }}
      onRateChange={() => { if (video.current && video.current.playbackRate !== 1) video.current.playbackRate = 1; }}
      onTimeUpdate={samplePlayback}
      onPause={() => { void flushRef.current(); }}
      onWaiting={() => { void flushRef.current(); buffering.current = true; }}
      onPlaying={() => { buffering.current = false; previousSample.current = { position: video.current?.currentTime ?? 0, at: Date.now() }; }}
      onEnded={() => { void flushRef.current(); }}
      onSeeking={onSeekStart} onSeeked={onSeekEnd} />
    </div>
      : !error && <p role="status">Preparing secure video access…</p>}
    {evidence?.trackingSupported && <p className="mt-3 shrink-0 text-sm">Watched {((evidence.maxWatchedMillis ?? evidence.coveredMillis) / Math.max(1, evidence.durationMillis) * 100).toFixed(1)}% · 80% is required for a gated quiz.</p>}
    {evidence?.completedAt && <p className="text-green-700">Completed</p>}
  </section>;
}
