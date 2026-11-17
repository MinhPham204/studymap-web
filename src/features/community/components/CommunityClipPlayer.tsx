import { useEffect, useRef, useState } from "react";
import { storageService } from "../../../service/storage.service";
import type { CommunityVideo } from "../../../types/dto/community";
import { communityImageUrl } from "../sanitizeCommunityHtml";
import { formatClipDuration } from "../community-clips";
import "./community.css";

/**
 * Plays a post's clip with controls, never on its own. Approved clips load straight from the gateway; a clip only
 * its author may see (pending or rejected) needs the sign-in token, which a media element cannot send, so after a
 * failed load the file is fetched once with the token. If that fails too, a message replaces the empty player.
 */
export default function CommunityClipPlayer({ video, label = "Post clip" }: { video: CommunityVideo; label?: string }) {
    const [src, setSrc] = useState(() => communityImageUrl(storageService.getAccessUrl(video.fileId)));
    const [failed, setFailed] = useState(false);
    const retried = useRef(false);
    const objectUrl = useRef<string | null>(null);
    useEffect(() => () => { if (objectUrl.current) URL.revokeObjectURL(objectUrl.current); }, []);
    if (!/^[0-9a-fA-F]{24}$/.test(video.fileId)) return null;
    if (failed) return <p className="community-clip-unavailable" role="status">Video unavailable</p>;
    const onError = () => {
        if (retried.current) { setFailed(true); return; }
        retried.current = true;
        storageService.getBlobFromUrl(storageService.getAccessUrl(video.fileId))
            .then(blob => { objectUrl.current = URL.createObjectURL(blob); setSrc(objectUrl.current); })
            .catch(() => setFailed(true));
    };
    return <figure className="community-clip">
        <video controls preload="metadata" playsInline aria-label={label} src={src} onError={onError} />
        {video.durationMillis > 0 && <figcaption className="community-meta">{formatClipDuration(video.durationMillis)}</figcaption>}
    </figure>;
}
