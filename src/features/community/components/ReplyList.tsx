import { CornerDownRight, Flag, Pencil, Trash2, CircleCheck } from "lucide-react";
import ThreadEntry from "./ThreadEntry";
import CommunityBody from "./CommunityBody";
import LikeButton from "./LikeButton";
import ReportDialog from "./ReportDialog";
import ReplyEditor from "./ReplyEditor";
import { plainToReplyHtml } from "../community-ui";
import { useState } from "react";
import { communityReplyTextLength, communitySubmitHtml, sanitizeCommunityReplyHtml } from "../sanitizeCommunityHtml";
import type { CommunityLike, CommunityReply, CommunityReportPayload } from "../../../types/dto/community";

export type ReplyEditPayload = { body: string; bodyFormat: "HTML" };

export function ReplyQuote({ reply }: { reply: CommunityReply }) {
    const quote = reply.quote;
    if (!quote) return null;
    if (!quote.available) return <blockquote className="community-quote community-quote-gone">The original reply was removed.</blockquote>;
    return <blockquote className="community-quote"><strong>{quote.authorName}</strong><span>{quote.excerpt}</span></blockquote>;
}

export default function ReplyList({ replies, loading, error, onEdit, onDelete, postAuthorId, canInteract = false, canAccept = false, acceptedReplyId, onLike, onReport, onQuote, onAccept }: {
    replies: CommunityReply[];
    postAuthorId?: string;
    loading?: boolean;
    error?: string;
    canInteract?: boolean;
    /** True only for the author of a QUESTION post. */
    canAccept?: boolean;
    acceptedReplyId?: string | null;
    onEdit: (id: string, payload: ReplyEditPayload) => Promise<void>;
    onDelete: (id: string) => Promise<void>;
    onLike?: (id: string, next: boolean) => Promise<{ result?: CommunityLike }>;
    onReport?: (id: string, payload: CommunityReportPayload) => Promise<void>;
    onQuote?: (reply: CommunityReply) => void;
    onAccept?: (id: string | null) => Promise<void>;
}) {
    const [confirm, setConfirm] = useState<string>();
    const [editing, setEditing] = useState<string>();
    const [html, setHtml] = useState("");
    const [blocked, setBlocked] = useState(false);
    const [reporting, setReporting] = useState<string>();
    const [failure, setFailure] = useState("");
    const [busy, setBusy] = useState(false);
    async function act(action: () => Promise<void>, close = true) { setBusy(true); setFailure(""); try {
        await action();
        if (close) setEditing(undefined);
    }
    catch {
        setFailure("Could not save reply. Please try again.");
    }
    finally {
        setBusy(false);
    } }
    if (loading)
        return <p role="status">Loading replies...</p>;
    const length = communityReplyTextLength(html);
    return <section aria-label="Replies">{error && <p role="alert">{error}</p>}{failure && <p role="alert">{failure}</p>}{!replies.length && <p className="community-empty-replies">No replies yet. Be the first to reply.</p>}{replies.map((r, index) => {
        const label = "Reply " + (index + 1);
        if (r.hidden && !r.mine) return <article key={r.id} className="community-reply community-reply-removed" aria-label={label}><p className="community-meta">Removed by a moderator</p></article>;
        const accepted = acceptedReplyId === r.id;
        const startEdit = () => { setEditing(r.id); setHtml(r.bodyFormat === "HTML" ? sanitizeCommunityReplyHtml(r.body) : plainToReplyHtml(r.body)); };
        const actions = <>
            {onLike && <LikeButton count={r.likeCount} liked={r.likedByMe} canLike={canInteract && !r.hidden} label="reply" onToggle={next => onLike(r.id, next)} />}
            {canInteract && !r.hidden && onQuote && <button type="button" aria-label="Reply to this reply" onClick={() => onQuote(r)}><CornerDownRight size={14} aria-hidden="true" /> Reply</button>}
            {canAccept && !r.hidden && onAccept && <button type="button" aria-pressed={accepted} onClick={() => void act(() => onAccept(accepted ? null : r.id), false)} disabled={busy}><CircleCheck size={14} aria-hidden="true" /> {accepted ? "Unaccept answer" : "Accept answer"}</button>}
            {canInteract && !r.mine && !r.hidden && onReport && <button type="button" aria-label="Report reply" onClick={() => setReporting(r.id)}><Flag size={14} aria-hidden="true" /> Report</button>}
            {r.mine && <><button aria-label="Edit reply" disabled={busy} onClick={startEdit}><Pencil size={14} aria-hidden="true" /> Edit</button><button aria-label="Delete reply" disabled={busy} onClick={() => setConfirm(r.id)}><Trash2 size={14} aria-hidden="true" /> Delete</button>{confirm === r.id && <div role="group" aria-label="Delete reply confirmation"><p>Delete this reply?</p><button disabled={busy} onClick={() => void act(() => onDelete(r.id), false)}>Confirm delete</button><button onClick={() => setConfirm(undefined)}>Keep</button></div>}</>}
        </>;
        return <ThreadEntry key={r.id} authorId={r.authorId} author={r.authorName} date={r.createdAt} isAuthor={r.authorId === postAuthorId} teacher={r.authorRole === "TEACHER"} accepted={accepted} label={label} actions={actions}>
            {r.hidden && r.mine && <p className="community-meta" role="status">This reply was hidden by a moderator. Only you can see it.</p>}
            <ReplyQuote reply={r} />
            {editing === r.id ? <form onSubmit={event => { event.preventDefault(); if (length < 1 || length > 5000 || blocked) return; void act(() => onEdit(r.id, { body: communitySubmitHtml(html), bodyFormat: "HTML" })); }}>
                <ReplyEditor key={r.id} label="Reply body" initialHtml={html} disabled={busy} onChange={setHtml} onBlocked={setBlocked} />
                <span className="community-meta">{length}/5000</span>
                <button disabled={busy || blocked || length < 1 || length > 5000}>Save reply</button><button type="button" onClick={() => setEditing(undefined)}>Cancel</button></form>
                : <CommunityBody body={r.body} bodyFormat={r.bodyFormat} variant="reply" />}
        </ThreadEntry>;
    })}
    {reporting && onReport && <ReportDialog target="reply" onClose={() => setReporting(undefined)} onSubmit={payload => onReport(reporting, payload)} />}
    </section>;
}
