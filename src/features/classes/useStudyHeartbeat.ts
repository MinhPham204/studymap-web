import { useCallback, useEffect, useRef } from "react";
import { studyContext, studyService, type Evidence, type Heartbeat, type StudyScope } from "./study.service";

let activeContext: string | null = null;
export default function useStudyHeartbeat(allocation: StudyScope, activityKey: string, active: boolean,
  onEvidence?: (e: Evidence) => void, media?: () => { position: number | null; playing: boolean; playbackRate: number },
  onError?: (error: unknown) => void) {
  const context = studyContext(allocation, activityKey);
  const interactedAt = useRef(Date.now());
  const busy = useRef(false);
  const retry = useRef<Heartbeat | null>(null);
  const queued = useRef(false);
  const pulseRef = useRef<(() => Promise<void>) | null>(null);
  const callbacks = useRef({ onEvidence, media, onError });
  callbacks.current = { onEvidence, media, onError };
  const pulse = useCallback(async () => {
    if (!active || activeContext !== context || document.visibilityState !== "visible" || !document.hasFocus() || Date.now() - interactedAt.current > 120000) return;
    if (busy.current) { queued.current = true; return; }
    busy.current = true;
    const request = retry.current ?? { eventId: crypto.randomUUID(), activityKey, interactedAt: new Date(interactedAt.current).toISOString(),
      ...(callbacks.current.media?.() ?? { position: null, playing: false, playbackRate: 1 }) };
    try {
      const evidence = await studyService.heartbeat(allocation, request);
      retry.current = null; callbacks.current.onEvidence?.(evidence);
    } catch (error) {
      retry.current = Date.now() - new Date(request.interactedAt).getTime() <= 120000 ? request : null;
      callbacks.current.onError?.(error);
    } finally { busy.current = false; if (queued.current) { queued.current = false; void pulseRef.current?.(); } }
  }, [active, context, activityKey, allocation]);
  pulseRef.current = pulse;
  useEffect(() => {
    if (!active) return;
    activeContext = context; interactedAt.current = Date.now(); retry.current = null;
    const interact = (event: Event) => {
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-study-activity]") : null;
      if (target?.dataset.studyActivity === context) { activeContext = context; interactedAt.current = Date.now(); }
      else if (event.type === "pointerdown" && !target) activeContext = null;
    };
    for (const name of ["pointerdown", "keydown", "wheel", "touchstart"]) document.addEventListener(name, interact, { passive: true });
    void pulse(); const timer = window.setInterval(() => { void pulse(); }, 5000);
    return () => {
      window.clearInterval(timer);
      if (activeContext === context) activeContext = null;
      for (const name of ["pointerdown", "keydown", "wheel", "touchstart"]) document.removeEventListener(name, interact);
    };
  }, [active, context, pulse]);
  return pulse;
}
