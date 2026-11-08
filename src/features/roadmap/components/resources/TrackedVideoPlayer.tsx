import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { storageService } from '../../../../service/storage.service';
import { resourceStudyService, type StudyEvidence, type StudyTarget } from '../../../../service/resource-study.service';
import type { Resource } from '../../../../types/Node';
import { getResourceHref } from '../nodes/resource-link';

type Props = { target: StudyTarget; resource: Resource; onClose: () => void };

export default function TrackedVideoPlayer({ target, resource, onClose }: Props) {
  const requestTarget = useMemo(() => ({ roadmapId: target.roadmapId, nodeId: target.nodeId,
    resourceId: target.resourceId, allocationId: target.allocationId }),
  [target.roadmapId, target.nodeId, target.resourceId, target.allocationId]);
  const [evidence, setEvidence] = useState<StudyEvidence | null>(null);
  const [source, setSource] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const session = useRef<string | null>(null);
  const cursor = useRef<number | null>(null);
  const latestTime = useRef(0);
  const seeking = useRef(false);
  const queue = useRef(Promise.resolve());
  const sequence = useRef(0);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    void (async () => {
      try {
        const existing = await resourceStudyService.evidence(requestTarget);
        if (!existing.result?.trackingSupported || !resource.fileId) {
          setError('Video này không hỗ trợ ghi nhận thời lượng; không dùng được cho điều kiện Quiz.');
          return;
        }
        const blob = await storageService.getBlobFromUrl(storageService.getAccessUrl(encodeURIComponent(resource.fileId)));
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        const opened = await resourceStudyService.open(requestTarget);
        if (!opened.result?.sessionId) throw new Error('Không tạo được phiên xem.');
        if (!active) { void resourceStudyService.close(requestTarget, opened.result.sessionId); return; }
        session.current = opened.result.sessionId;
        setEvidence(opened.result);
        setSource(objectUrl);
      } catch { if (active) setError('Không mở được video hoặc không có quyền truy cập.'); }
    })();
    return () => {
      active = false;
      if (session.current) void resourceStudyService.close(requestTarget, session.current);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [requestTarget, resource.fileId]);

  const flush = useCallback((beforeHide = false) => {
    const element = video.current;
    const sessionId = session.current;
    if (!element || !sessionId || cursor.current === null) return;
    const startMillis = Math.round(cursor.current * 1000);
    const endMillis = Math.min(Math.round(latestTime.current * 1000), evidence?.durationMillis ?? Infinity);
    cursor.current = latestTime.current;
    if (endMillis <= startMillis) return;
    const pulse = { sequence: ++sequence.current, startMillis, endMillis, playing: true,
      visible: beforeHide || !document.hidden, focused: beforeHide || document.hasFocus(), seeking: seeking.current };
    const eventId = crypto.randomUUID();
    queue.current = queue.current.then(async () => {
      try {
        let result;
        try { result = await resourceStudyService.videoPulse(requestTarget, sessionId, pulse, eventId); }
        catch { result = await resourceStudyService.videoPulse(requestTarget, sessionId, pulse, eventId); }
        if (result.result) setEvidence(result.result);
      } catch { setError('Không lưu được tiến độ xem video. Hãy phát lại đoạn chưa được ghi nhận.'); }
    });
  }, [requestTarget, evidence?.durationMillis]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (video.current && !video.current.paused && !seeking.current) flush();
    }, 5000);
    const onVisibility = () => {
      if (document.hidden) { flush(true); video.current?.pause(); }
    };
    const onLeaving = () => flush();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onLeaving);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onLeaving); flush(); };
  }, [flush]);

  const onLoaded = () => {
    const element = video.current;
    if (!element || !evidence) return;
    if (Math.abs(element.duration * 1000 - evidence.durationMillis) > 1500) {
      element.pause(); setError('Duration video không khớp dữ liệu máy chủ; tiến độ không được ghi nhận.'); return;
    }
    if (evidence.resumePositionMillis > 0 && evidence.resumePositionMillis < evidence.durationMillis)
      element.currentTime = evidence.resumePositionMillis / 1000;
    latestTime.current = element.currentTime;
  };

  return <section role="dialog" aria-modal="true" aria-label={`Xem ${resource.title}`} className="w-full max-w-4xl rounded-2xl bg-white p-5 shadow-xl">
    <div className="mb-3 flex justify-between"><h2 className="text-lg font-bold">{resource.title}</h2><button type="button" onClick={onClose}>Đóng</button></div>
    {error && <p role="alert" className="mb-3 text-red-700">{error}</p>}
    {error && !source && getResourceHref(resource) && <a href={getResourceHref(resource)!} target="_blank" rel="noreferrer" className="text-primary-700 underline">Mở video ngoài</a>}
    {source ? <video ref={video} src={source} controls className="w-full" onLoadedMetadata={onLoaded}
      onPlay={() => { cursor.current = video.current?.currentTime ?? 0; latestTime.current = cursor.current; }}
      onTimeUpdate={() => { latestTime.current = video.current?.currentTime ?? 0; }}
      onPause={() => flush()} onEnded={() => flush()}
      onSeeking={() => { seeking.current = true; cursor.current = null; }}
      onSeeked={() => { seeking.current = false; cursor.current = video.current?.currentTime ?? 0; latestTime.current = cursor.current; }} />
      : !error && <p role="status">Đang tải video…</p>}
    {evidence?.trackingSupported && <p className="mt-3 text-sm">Đã xem hợp lệ {(evidence.coveredMillis / Math.max(1, evidence.durationMillis) * 100).toFixed(1)}% · cần ít nhất 66,67% cho Quiz có điều kiện.</p>}
    {evidence?.completedAt && <p className="text-green-700">Đã đạt ngưỡng xem video.</p>}
  </section>;
}
