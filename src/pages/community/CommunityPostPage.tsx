import { ArrowDown, CircleCheck, CircleHelp, FileText, MessageSquare, Send, X } from "lucide-react";
import type { Editor } from "@tiptap/core";
import ThreadSidebar from "../../features/community/components/ThreadSidebar";
import { DISCUSSIONS_URL, communityDate, formatCommunityDate, relativeCommunityTime, repliesText } from "../../features/community/community-display";
import { getCategoryColor } from "../../features/roadmap/utils/roadmap-category-color";
import "../../features/community/components/community.css";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { CommunityService } from "../../service/community.service";
import { useKeycloak } from "../../lib/keycloak-provider";
import type { CommunityPost, CommunityReply, CommunityReplySort } from "../../types/dto/community";
import PostCard from "../../features/community/components/PostCard";
import PostComposer from "../../features/community/components/PostComposer";
import ReplyList, { ReplyQuote } from "../../features/community/components/ReplyList";
import ReplyEditor from "../../features/community/components/ReplyEditor";
import CommunityBody from "../../features/community/components/CommunityBody";
import CommunityAvatar from "../../features/community/components/CommunityAvatar";
import SourceChip from "../../features/community/components/SourceChip";
import { communityReplyTextLength, communitySubmitHtml, sanitizeCommunityReplyHtml } from "../../features/community/sanitizeCommunityHtml";

const SORTS: [CommunityReplySort, string][] = [["oldest", "Oldest"], ["newest", "Newest"], ["liked", "Most liked"]];

export default function CommunityPostPage() {
    const { postId = "" } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const { keycloak } = useKeycloak();
    const [replyBlocked, setReplyBlocked] = useState(false);
    const [post, setPost] = useState<CommunityPost>();
    const [replies, setReplies] = useState<CommunityReply[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState(() => (location.state as { submitted?: boolean } | null)?.submitted ? "Submitted for review — an admin will check it soon." : "");
    const [saving, setSaving] = useState(false);
    const [editing, setEditing] = useState(false);
    const replyEditor = useRef<Editor | null>(null);
    const replyBox = useRef<HTMLFormElement>(null);
    const [replyHtml, setReplyHtml] = useState("");
    const [quote, setQuote] = useState<CommunityReply>();
    const [sort, setSort] = useState<CommunityReplySort>("oldest");
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [revision, setRevision] = useState(0);
    useEffect(() => { let active = true; setLoading(true); setError("");
        const repliesCall = sort === "oldest" ? CommunityService.replies(postId, page) : CommunityService.replies(postId, page, 20, sort);
        Promise.all([CommunityService.post(postId), repliesCall]).then(([p, r]) => {
            if (active) { if (!(r.result?.data?.length) && page > 1) { setPage(v => v - 1); return; } setPost(p.result); setReplies(r.result?.data ?? []); setTotal(r.result?.totalPages ?? 0); }
        }).catch(() => { if (active) setError("Could not load discussion."); }).finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [postId, page, sort, revision]);
    const refresh = () => setRevision(v => v + 1);
    const scrollToReply = () => { replyBox.current?.scrollIntoView?.({ behavior: "smooth", block: "center" }); replyEditor.current?.commands.focus(); (replyEditor.current?.view.dom as HTMLElement | undefined)?.focus?.(); };
    const current = post?.id === postId ? post : undefined;
    const pagination = (label: string) => total <= 1 ? null : <nav aria-label={label}><button disabled={page<=1||loading} onClick={()=>setPage(v=>v-1)}>Previous</button><span>Page {page}{total>0?" of "+total:""}</span><button disabled={page>=total||loading||!!error} onClick={()=>setPage(v=>v+1)}>Next</button></nav>;
    if (!current) return <main className="community-discussions community-post-detail"><Link to={DISCUSSIONS_URL}>Community</Link>{loading ? <p role="status">Loading discussion...</p> : <p role="alert">{error || "Post unavailable."}<button onClick={refresh}>Retry</button></p>}</main>;
    const topicColor = getCategoryColor({ id: current.topicId, name: current.topicName ?? "" });
    const edited = !!current.updatedAt && communityDate(current.updatedAt)?.getTime() !== communityDate(current.createdAt)?.getTime();
    const status = current.moderationStatus;
    const approved = !status || status === "APPROVED";
    const visible = approved && !current.hidden;
    const authed = !!keycloak.authenticated;
    const revisionInfo = current.mine ? current.pendingRevision : undefined;
    const replyLength = communityReplyTextLength(replyHtml);
    const replyValid = replyLength > 0 && replyLength <= 5000 && !replyBlocked;
    const editInitial = revisionInfo
        ? { title: revisionInfo.title, body: revisionInfo.body, bodyFormat: revisionInfo.bodyFormat, postType: current.postType, sourceRoadmapId: revisionInfo.sourceRoadmapId ?? current.source?.roadmapId }
        : { title: current.title, body: current.body, bodyFormat: current.bodyFormat, postType: current.postType, sourceRoadmapId: current.source?.roadmapId };
    const like = (next: boolean) => next ? CommunityService.likePost(postId) : CommunityService.unlikePost(postId);
    return <main className="community-discussions community-post-detail">
        <nav aria-label="Breadcrumb" className="community-breadcrumb"><Link to={DISCUSSIONS_URL}>Community</Link><span>/</span><Link to={`/community/topics/${encodeURIComponent(current.topicId)}`}>{current.topicName??"Topic unavailable"}</Link><span>/</span><span className="community-breadcrumb-title" title={current.title}>{current.title}</span></nav>
        {notice && <p className="community-banner community-banner-info" role="status">{notice}</p>}
        {current.mine && status === "PENDING" && <p className="community-banner" role="status">Waiting for review. Only you can see this post until an admin approves it.</p>}
        {current.mine && status === "REJECTED" && <p className="community-banner community-banner-error" role="status">Rejected: {current.rejectionReason ?? "No reason given."} <button type="button" onClick={() => setEditing(true)}>Edit</button></p>}
        {revisionInfo?.status === "PENDING" && <p className="community-banner" role="status">Your edit is waiting for review. The approved version stays visible until then.{revisionInfo.videoChanged && (revisionInfo.video ? " It includes a new clip." : " It removes the clip.")}</p>}
        {revisionInfo?.status === "REJECTED" && <p className="community-banner community-banner-error" role="status">Your edit was rejected: {revisionInfo.rejectionReason ?? "No reason given."} <button type="button" onClick={() => setEditing(true)}>Edit</button></p>}
        {current.mine && current.hidden && <p className="community-banner community-banner-error" role="status">A moderator hid this post. Only you can see it.</p>}
        <header className="community-post-heading">
            <div className="community-heading-chips">
                <span className="community-type-chip">{current.postType === "QUESTION" ? <CircleHelp size={14} aria-hidden="true" /> : <FileText size={14} aria-hidden="true" />}{current.postType === "QUESTION" ? "Question" : "Post"}</span>
                <Link className="community-topic-chip" style={{ color: topicColor.text, background: topicColor.tint, borderColor: topicColor.line }} to={`/community/topics/${encodeURIComponent(current.topicId)}`}>{current.topicName ?? "Topic unavailable"}</Link>
                {current.solved && <span className="community-solved-chip"><CircleCheck size={14} aria-hidden="true" />Solved</span>}
            </div>
            <h1>{current.title}</h1>
            <div className="community-byline">
                <CommunityAvatar className="community-byline-avatar" authorId={current.authorId} author={current.authorName} />
                <strong>{current.authorName}</strong>
                {current.authorRole === "TEACHER" && <span className="community-teacher-badge">Teacher</span>}
                <span aria-hidden="true">·</span>
                <time dateTime={current.createdAt} title={formatCommunityDate(current.createdAt)}>{relativeCommunityTime(current.createdAt)}</time>
                <span className="community-byline-exact">({formatCommunityDate(current.createdAt)})</span>
                {edited && <span title={formatCommunityDate(current.updatedAt)}>· Edited</span>}
                <span className="community-byline-count"><MessageSquare size={15} aria-hidden="true" />{repliesText(current.replyCount)}</span>
                {authed && visible && <button className="community-scroll-reply" onClick={scrollToReply}><ArrowDown size={14} aria-hidden="true" />Scroll to reply</button>}
            </div>
        </header>
        <div className="community-detail-columns"><div className="community-detail-main">
        {error && <p role="alert">{error}<button onClick={refresh}>Retry</button></p>}
        <SourceChip source={current.source} banner />
        <PostCard post={current} canInteract={authed} interactive={approved}
            onLike={like}
            onReport={async payload => { await CommunityService.reportPost(postId, payload); }}
            onEdit={() => setEditing(true)} onDelete={() => {
            if (saving) return; setSaving(true); void CommunityService.deletePost(postId).then(() => navigate(DISCUSSIONS_URL))
                .catch(() => setError("Could not delete post.")).finally(() => setSaving(false));
        }} />
        {editing && current.mine && <PostComposer initialSource={current.source} initial={editInitial} initialVideo={revisionInfo?.status === "PENDING" || revisionInfo?.status === "REJECTED" ? revisionInfo.video ?? null : current.video ?? null} onCancel={() => setEditing(false)} onSubmit={async payload => {
            const { title, body, sourceRoadmapId, bodyFormat, videoFileId } = payload;
            await CommunityService.editPost(postId, { title, body, bodyFormat, ...(sourceRoadmapId !== undefined ? { sourceRoadmapId } : {}), ...(videoFileId !== undefined ? { videoFileId } : {}) });
            setNotice(approved ? "Your edit was submitted for review. The approved version stays visible until then." : "Submitted for review — an admin will check it soon.");
            setEditing(false); refresh();
        }} />}
        {approved && <>
        {current.acceptedReply && <section className="community-accepted-answer" aria-label="Accepted answer"><h2><CircleCheck size={18} aria-hidden="true" /> Accepted answer</h2>
            <p className="community-meta">{current.acceptedReply.authorName}{current.acceptedReply.authorRole === "TEACHER" && <span className="community-teacher-badge">Teacher</span>}</p>
            <ReplyQuote reply={current.acceptedReply} /><CommunityBody body={current.acceptedReply.body} bodyFormat={current.acceptedReply.bodyFormat} variant="reply" /></section>}
        <section className="community-reply-section"><div className="community-section-head"><h2>Replies<span className="community-count">{current.replyCount}</span></h2>
            <label className="community-sort">Sort replies<select value={sort} onChange={e => { setSort(e.target.value as CommunityReplySort); setPage(1); }}>{SORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label></div>
            <ReplyList replies={replies} postAuthorId={current.authorId} loading={loading} canInteract={authed && !current.hidden}
                canAccept={authed && current.mine && current.postType === "QUESTION"} acceptedReplyId={current.acceptedReplyId}
                onEdit={async (id, value) => { await CommunityService.editReply(id, value); refresh(); }}
                onDelete={async id => { await CommunityService.deleteReply(id); refresh(); }}
                onLike={(id, next) => next ? CommunityService.likeReply(id) : CommunityService.unlikeReply(id)}
                onReport={async (id, payload) => { await CommunityService.reportReply(id, payload); }}
                onQuote={reply => { setQuote(reply); scrollToReply(); }}
                onAccept={async id => { if (id) await CommunityService.acceptReply(postId, id); else await CommunityService.unacceptReply(postId); refresh(); }} />
            {pagination("Reply pagination")}
        </section>
        {authed ? (!current.hidden && <form ref={replyBox} className="community-reply-composer" onSubmit={async e => { e.preventDefault(); if (saving || !replyValid) return;
            setSaving(true); setError(""); try {
                await CommunityService.createReply(postId, { body: communitySubmitHtml(replyHtml), bodyFormat: "HTML", ...(quote ? { quotedReplyId: quote.id } : {}) });
                replyEditor.current?.commands.clearContent(true); setReplyHtml(""); setQuote(undefined); setSort("oldest");
                const latest = await CommunityService.replies(postId, 1); setPage(Math.max(1, latest.result?.totalPages ?? 1)); refresh(); }
            catch { setError("Could not send reply."); } finally { setSaving(false); }
        }}><div className="community-composer-head"><h2><MessageSquare size={18} aria-hidden="true"/> Leave a reply</h2><span className="community-meta">{replyLength}/5000</span></div>
            {quote && <div className="community-quote-draft"><ReplyQuote reply={{ ...quote, quote: { replyId: quote.id, authorName: quote.authorName, excerpt: communityExcerptOf(quote), available: true } }} /><button type="button" aria-label="Remove quote" onClick={() => setQuote(undefined)}><X size={14} aria-hidden="true" /></button></div>}
            <ReplyEditor label="Your reply" editorRef={replyEditor} disabled={saving} placeholder="Share your answer or thoughts on this discussion…" onChange={setReplyHtml} onBlocked={setReplyBlocked} />
            <div className="community-composer-foot"><span className="community-meta">Please follow the community guidelines.</span><button className="community-primary" disabled={saving || !replyValid}><Send size={16} aria-hidden="true"/> {saving ? "Sending..." : "Post reply"}</button></div></form>) : <p>Sign in to post a question or reply.</p>}
        </>}
        </div><ThreadSidebar post={current} revision={revision}/></div>
    </main>;
}

function communityExcerptOf(reply: CommunityReply): string {
    const node = document.createElement("div");
    node.innerHTML = reply.bodyFormat === "HTML" ? sanitizeCommunityReplyHtml(reply.body) : "";
    const text = reply.bodyFormat === "HTML" ? node.textContent ?? "" : reply.body;
    return text.length > 200 ? text.slice(0, 200) + "…" : text;
}
