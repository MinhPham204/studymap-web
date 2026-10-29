import { useEffect, useRef } from "react";

export type Playback = { position: number | null; playing: boolean; playbackRate: number };
type YouTubePlayer = { getCurrentTime(): number; getPlayerState(): number; getPlaybackRate(): number; destroy(): void };
type YouTubeApi = { Player: new (element: HTMLElement, options: { videoId: string; playerVars: { origin: string }; events: { onStateChange(): void; onError(): void } }) => YouTubePlayer };
declare global { interface Window { YT?: YouTubeApi; onYouTubeIframeAPIReady?: () => void } }
let loading: Promise<YouTubeApi> | null = null;
function youtubeId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname === "youtu.be") return parsed.pathname.slice(1).split("/")[0];
    if (/(^|\.)youtube(-nocookie)?\.com$/.test(parsed.hostname)) return parsed.pathname.startsWith("/embed/") ? parsed.pathname.split("/")[2] : parsed.searchParams.get("v");
  } catch { /* Not a supported source. */ }
  return null;
}
function youtube(): Promise<YouTubeApi> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!loading) loading = new Promise((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { previous?.(); if (window.YT) resolve(window.YT); else reject(new Error("Không tải được YouTube player.")); };
    const script = document.createElement("script"); script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => { loading = null; reject(new Error("Không tải được YouTube player. Chưa ghi nhận video đạt.")); }; document.head.appendChild(script);
  });
  return loading;
}
export default function TrackedMedia({ url, playback, onPulse, onError }: {
  url: string; playback: { current: (() => Playback) | null }; onPulse: () => void; onError: (message: string) => void;
}) {
  const native = useRef<HTMLVideoElement>(null);
  const embed = useRef<HTMLDivElement>(null);
  const callbacks = useRef({ onPulse, onError }); callbacks.current = { onPulse, onError };
  const videoId = youtubeId(url);
  useEffect(() => {
    if (!videoId || !embed.current) {
      playback.current = () => ({ position: native.current?.currentTime ?? null, playing: !!native.current && !native.current.paused && !native.current.seeking, playbackRate: native.current?.playbackRate ?? 1 });
      return () => { playback.current = null; };
    }
    let active = true, player: YouTubePlayer | null = null;
    void youtube().then(api => {
      if (!active || !embed.current) return;
      player = new api.Player(embed.current, { videoId, playerVars: { origin: window.location.origin }, events: {
        onStateChange: () => callbacks.current.onPulse(), onError: () => callbacks.current.onError("Nguồn YouTube không phát được; quiz liên quan vẫn bị khóa."),
      } });
      playback.current = () => ({ position: player?.getCurrentTime?.() ?? null, playing: player?.getPlayerState?.() === 1, playbackRate: player?.getPlaybackRate?.() ?? 1 });
    }).catch(e => { if (active) callbacks.current.onError(String(e.message)); });
    return () => { active = false; playback.current = null; player?.destroy(); };
  }, [videoId, url, playback]);
  return videoId ? <div className="aspect-video"><div ref={embed} /></div> : <video ref={native} src={url} controls preload="metadata" className="max-h-[65vh] w-full"
    onPlay={onPulse} onPause={onPulse} onSeeked={onPulse} onEnded={onPulse} onRateChange={onPulse}
    onError={() => onError("Nguồn video không phát được bằng player hiện tại. Chưa có bằng chứng để mở quiz liên quan.")} />;
}
