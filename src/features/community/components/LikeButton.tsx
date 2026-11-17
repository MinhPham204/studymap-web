import { useEffect, useRef, useState } from "react";
import { Heart } from "lucide-react";
import type { CommunityLike } from "../../../types/dto/community";

/** Optimistic like toggle; guests only see the count (task 6.2). */
export default function LikeButton({ count = 0, liked = false, canLike, label, onToggle }: {
    count?: number; liked?: boolean; canLike: boolean; label: string;
    onToggle: (next: boolean) => Promise<{ result?: CommunityLike }>;
}) {
    const [state, setState] = useState({ count, liked });
    const [failure, setFailure] = useState("");
    const busy = useRef(false);
    useEffect(() => { setState({ count, liked }); }, [count, liked]);
    if (!canLike) return <span className="community-like-static"><Heart size={14} aria-hidden="true" /> <span aria-label={`${state.count} likes`}>{state.count}</span></span>;
    const toggle = async () => {
        if (busy.current) return;
        busy.current = true; setFailure("");
        const before = state, next = !before.liked;
        setState({ liked: next, count: Math.max(0, before.count + (next ? 1 : -1)) });
        try {
            const result = (await onToggle(next))?.result;
            if (result) setState({ liked: result.likedByMe, count: result.likeCount });
        } catch {
            setState(before); setFailure("Could not update like.");
        } finally { busy.current = false; }
    };
    return <>
        <button type="button" aria-pressed={state.liked} aria-label={`${state.liked ? "Unlike" : "Like"} ${label}`} className={state.liked ? "community-liked" : undefined} onClick={() => void toggle()}>
            <Heart size={14} aria-hidden="true" fill={state.liked ? "currentColor" : "none"} /> {state.count}
        </button>
        {failure && <span role="alert" className="community-meta">{failure}</span>}
    </>;
}
