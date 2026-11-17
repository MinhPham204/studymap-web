import CommunityClipPlayer from "./CommunityClipPlayer";
import { useState } from "react";
import { Flag, Pencil, Trash2 } from "lucide-react";
import type { CommunityLike, CommunityPost, CommunityReportPayload } from "../../../types/dto/community";
import CommunityBody from "./CommunityBody";
import ThreadEntry from "./ThreadEntry";
import LikeButton from "./LikeButton";
import ShareMenu from "./ShareMenu";
import ReportDialog from "./ReportDialog";

/** Post article with author actions and, for approved visible posts, Like / Share / Report (design D11). */
export default function PostCard({ post, onEdit, onDelete, canInteract = false, interactive = false, onLike, onReport }: {
    post: CommunityPost; onEdit?: () => void; onDelete?: () => void;
    /** Signed-in viewer. */
    canInteract?: boolean;
    /** Post is approved and visible, so social actions apply. */
    interactive?: boolean;
    onLike?: (next: boolean) => Promise<{ result?: CommunityLike }>;
    onReport?: (payload: CommunityReportPayload) => Promise<void>;
}) {
    const [confirm, setConfirm] = useState(false);
    const [reporting, setReporting] = useState(false);
    const social = interactive && !post.hidden;
    const author = post.mine && (onEdit || onDelete) ? <>
        {onEdit && <button aria-label="Edit post" onClick={onEdit}><Pencil size={14} aria-hidden="true" /> Edit</button>}
        {onDelete && <button aria-label="Delete post" onClick={() => setConfirm(true)}><Trash2 size={14} aria-hidden="true" /> Delete</button>}
        {confirm && <div role="group" aria-label="Delete post confirmation"><p>Delete this post?</p><button onClick={onDelete}>Confirm delete</button><button onClick={() => setConfirm(false)}>Keep</button></div>}
    </> : null;
    const actions = social || author ? <>
        {social && onLike && <LikeButton count={post.likeCount} liked={post.likedByMe} canLike={canInteract} label="post" onToggle={onLike} />}
        {social && <ShareMenu postId={post.id} title={post.title} />}
        {social && canInteract && !post.mine && onReport && <button type="button" aria-label="Report post" onClick={() => setReporting(true)}><Flag size={14} aria-hidden="true" /> Report</button>}
        {author}
    </> : undefined;
    return <>
        <ThreadEntry variant="article" label="Original post" actions={actions}><CommunityBody body={post.body} bodyFormat={post.bodyFormat} />{post.video && <CommunityClipPlayer video={post.video} />}</ThreadEntry>
        {reporting && onReport && <ReportDialog target="post" onClose={() => setReporting(false)} onSubmit={onReport} />}
    </>;
}
