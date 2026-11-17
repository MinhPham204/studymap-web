export const MAX_COMMUNITY_CLIP_BYTES = 50 * 1024 * 1024;
export const MAX_COMMUNITY_CLIP_SECONDS = 60;

/** Early, client-side check; the server stays the one that decides. */
export function validateCommunityClip(file: File): string | null {
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (file.type !== "video/mp4" || extension !== "mp4") return "Choose an MP4 clip (.mp4).";
    if (file.size > MAX_COMMUNITY_CLIP_BYTES) return "Clips must be 50 MB or smaller.";
    return null;
}

/** Reads the length of a video file in seconds with a temporary element; rejects when the browser cannot read it. */
export function readClipDuration(file: File): Promise<number> {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const video = document.createElement("video");
        const cleanup = () => { video.removeAttribute("src"); video.load?.(); URL.revokeObjectURL(url); };
        video.preload = "metadata";
        video.onloadedmetadata = () => {
            const seconds = video.duration; // read before the element is torn down
            cleanup();
            if (Number.isFinite(seconds) && seconds > 0) resolve(seconds); else reject(new Error("unreadable"));
        };
        video.onerror = () => { cleanup(); reject(new Error("unreadable")); };
        video.src = url;
    });
}

/** Turns the server's COMMUNITY_VIDEO_INVALID reason into a sentence; null when the error is something else. */
export function clipRejectionMessage(error: unknown): string | null {
    const data = (error as { response?: { data?: { code?: number; message?: string } } })?.response?.data;
    if (data?.code !== 1057) return null;
    const reason = /: ([A-Z_]+)$/.exec(data.message ?? "")?.[1];
    switch (reason) {
        case "TOO_LARGE": return "The clip is larger than 50 MB.";
        case "TOO_LONG": return "The clip is longer than 60 seconds.";
        case "UNSUPPORTED_TYPE": return "The clip must be an MP4 file.";
        case "NOT_OWNER": case "NOT_FOUND": return "This clip is no longer available. Remove it and upload it again.";
        default: return "The clip could not be verified. Try uploading it again.";
    }
}

export function formatClipDuration(millis: number): string {
    const seconds = Math.max(0, Math.round(millis / 1000));
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
