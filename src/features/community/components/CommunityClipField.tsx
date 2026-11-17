import { useEffect, useRef, useState } from "react";
import { Film } from "lucide-react";
import { storageService } from "../../../service/storage.service";
import type { CommunityVideo } from "../../../types/dto/community";
import { formatClipDuration, MAX_COMMUNITY_CLIP_SECONDS, readClipDuration, validateCommunityClip } from "../community-clips";
import "./community.css";

type Attached = { fileId: string; label: string; durationMillis: number };
type Upload = { file: File; progress: number; status: "uploading" | "failed"; error?: string };

/**
 * One optional clip for a post: checks type, size and length before uploading, shows progress and lets the author
 * remove it. Reports the clip id (null = none) and whether the post must not be sent yet (uploading or failed).
 */
export default function CommunityClipField({ initial, disabled, onChange }: {
    initial?: CommunityVideo | null; disabled: boolean;
    onChange: (fileId: string | null, blocked: boolean) => void;
}) {
    const [clip, setClip] = useState<Attached | null>(initial ? { fileId: initial.fileId, label: "Current clip", durationMillis: initial.durationMillis } : null);
    const [upload, setUpload] = useState<Upload | null>(null);
    const [error, setError] = useState("");
    const picker = useRef<HTMLInputElement>(null);
    const mounted = useRef(true);
    const latest = useRef(0);
    useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
    useEffect(() => { onChange(clip?.fileId ?? null, upload !== null); }, [clip, upload, onChange]);

    async function send(file: File, token: number) {
        setUpload({ file, progress: 0, status: "uploading" });
        try {
            const response = await storageService.upload(file, undefined, undefined, undefined, "COMMUNITY",
                percent => { if (mounted.current && latest.current === token) setUpload(current => current && current.file === file ? { ...current, progress: percent } : current); });
            const id = response.result?.fileId;
            if (!id || !/^[0-9a-fA-F]{24}$/.test(id)) throw new Error("Upload failed");
            if (!mounted.current || latest.current !== token) return;
            const durationMillis = await readClipDuration(file).then(seconds => Math.round(seconds * 1000)).catch(() => 0);
            if (!mounted.current || latest.current !== token) return;
            setClip({ fileId: id, label: file.name, durationMillis }); setUpload(null);
        } catch {
            if (mounted.current && latest.current === token) setUpload({ file, progress: 0, status: "failed", error: "Upload failed" });
        }
    }
    async function accept(file: File | undefined) {
        if (!file || disabled) return;
        setError("");
        const invalid = validateCommunityClip(file);
        if (invalid) { setError(invalid); return; }
        const token = ++latest.current;
        try {
            const seconds = await readClipDuration(file);
            if (seconds > MAX_COMMUNITY_CLIP_SECONDS) { setError("Clips must be 60 seconds or shorter."); return; }
        } catch { setError("This clip could not be read. Choose a valid MP4 file."); return; }
        if (!mounted.current || latest.current !== token) return;
        await send(file, token);
    }
    return <section aria-label="Clip (optional)" className="community-clip-area">
        <h3><Film size={16} aria-hidden="true" /> Clip (optional)</h3>
        <p className="community-meta">MP4 · up to 50 MB · up to 60 seconds · one clip per post</p>
        {!clip && !upload && <button type="button" disabled={disabled} onClick={() => picker.current?.click()}>Choose clip</button>}
        <input ref={picker} className="community-file-input" type="file" aria-label="Choose clip" accept="video/mp4,.mp4"
            onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; void accept(file); }} />
        {error && <p role="alert">{error}</p>}
        {upload?.status === "uploading" && <div role="status"><span>{upload.file.name}</span> <progress aria-label="Clip upload progress" max={100} value={upload.progress} /> <span>{upload.progress}%</span>
            <button type="button" aria-label={`Cancel upload ${upload.file.name}`} onClick={() => { latest.current++; setUpload(null); }}>Cancel</button></div>}
        {upload?.status === "failed" && <div><p role="alert">Upload failed. Your post text is kept.</p>
            <button type="button" disabled={disabled} onClick={() => void send(upload.file, ++latest.current)}>Retry</button>
            <button type="button" disabled={disabled} aria-label={`Remove upload ${upload.file.name}`} onClick={() => setUpload(null)}>Remove</button></div>}
        {clip && <div className="community-clip-attached"><span>{clip.label}{clip.durationMillis > 0 ? ` · ${formatClipDuration(clip.durationMillis)}` : ""}</span>
            <button type="button" disabled={disabled} aria-label="Remove clip" onClick={() => setClip(null)}>Remove</button></div>}
    </section>;
}
