import { MessageSquare, Send } from "lucide-react";
import ThreadSidebar from "../../features/community/components/ThreadSidebar";
import { DISCUSSIONS_URL, replyLabel, formatCommunityDate } from "../../features/community/community-display";
import "../../features/community/components/community.css";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CommunityService } from "../../service/community.service";
import { useKeycloak } from "../../lib/keycloak-provider";
import type { CommunityPost, CommunityReply } from "../../types/dto/community";
import PostCard from "../../features/community/components/PostCard";
import PostComposer from "../../features/community/components/PostComposer";
import ReplyList from "../../features/community/components/ReplyList";
export default function CommunityPostPage() {
    const { postId = "" } = useParams();
    const navigate = useNavigate();
    const { keycloak } = useKeycloak();
    const [post, setPost] = useState<CommunityPost>();
    const [replies, setReplies] = useState<CommunityReply[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const [editing, setEditing] = useState(false);
    const replyInput = useRef<HTMLTextAreaElement>(null);
    const [body, setBody] = useState("");
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [revision, setRevision] = useState(0);
    useEffect(() => { let active = true; setLoading(true); setError("");
        Promise.all([CommunityService.post(postId), CommunityService.replies(postId, page)]).then(([p, r]) => {
            if (active) { if (!(r.result?.data?.length) && page > 1) { setPage(v => v - 1); return; } setPost(p.result); setReplies(r.result?.data ?? []); setTotal(r.result?.totalPages ?? 0); }
        }).catch(() => { if (active) setError("Could not load discussion."); }).finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [postId, page, revision]);
    const refresh = () => setRevision(v => v + 1);
    const current = post?.id === postId ? post : undefined;
    const pagination = (label: string) => total <= 1 ? null : <nav aria-label={label}><button disabled={page<=1||loading} onClick={()=>setPage(v=>v-1)}>Previous</button><span>Page {page}{total>0?" of "+total:""}</span><button disabled={page>=total||loading||!!error} onClick={()=>setPage(v=>v+1)}>Next</button></nav>;
    if (!current) return <main className="community-discussions community-post-detail"><Link to={DISCUSSIONS_URL}>Community</Link>{loading ? <p role="status">Loading discussion...</p> : <p role="alert">{error || "Post unavailable."}<button onClick={refresh}>Retry</button></p>}</main>;
    return <main className="community-discussions community-post-detail">
        <nav aria-label="Breadcrumb" className="community-breadcrumb"><Link to={DISCUSSIONS_URL}>Community</Link><span>/</span><Link to={`/community/topics/${encodeURIComponent(current.topicId)}`}>{current.topicName??"Topic unavailable"}</Link><span>/</span><span className="community-breadcrumb-title" title={current.title}>{current.title}</span></nav>
        <header className="community-post-heading"><div className="community-heading-chips"><span className="community-type">{current.postType==="QUESTION"?"Question":"Post"}</span><Link className="community-type" to={`/community/topics/${encodeURIComponent(current.topicId)}`}>{current.topicName??"Topic unavailable"}</Link></div><h1>{current.title}</h1><p className="community-thread-meta">{current.authorName}<span>{formatCommunityDate(current.createdAt)}</span><span>{replyLabel(current.replyCount)}</span></p></header>
        <div className="community-detail-columns"><div className="community-detail-main">
        {error && <p role="alert">{error}<button onClick={refresh}>Retry</button></p>}
        <div className="community-thread-controls">{pagination("Reply pagination top")}<button className="community-primary" onClick={()=>{replyInput.current?.scrollIntoView?.({behavior:"smooth",block:"center"});replyInput.current?.focus();}}> <MessageSquare size={16} aria-hidden="true"/> Write a reply</button></div>
        <PostCard post={current} onEdit={() => setEditing(true)} onDelete={() => {
            if (saving) return; setSaving(true); void CommunityService.deletePost(postId).then(() => navigate(DISCUSSIONS_URL))
                .catch(() => setError("Could not delete post.")).finally(() => setSaving(false));
        }} />
        {editing && current.mine && <PostComposer initialSource={current.source} initial={{ title: current.title, body: current.body, bodyFormat: current.bodyFormat, postType: current.postType, sourceRoadmapId: current.source?.roadmapId }} onCancel={() => setEditing(false)} onSubmit={async payload => {
            const { title, body, sourceRoadmapId, bodyFormat } = payload;
            await CommunityService.editPost(postId, { title, body, bodyFormat, ...(sourceRoadmapId !== undefined ? { sourceRoadmapId } : {}) });
            setEditing(false); refresh();
        }} />}
        <section className="community-reply-section">
            <ReplyList replies={replies} page={page} postAuthorId={current.authorId} loading={loading} onEdit={async (id, value) => { await CommunityService.editReply(id, value); refresh(); }} onDelete={async id => { await CommunityService.deleteReply(id); refresh(); }} />
            {pagination("Reply pagination")}
        </section>
        {keycloak.authenticated ? <form className="community-reply-composer" onSubmit={async e => { e.preventDefault(); if (saving || !body.trim()) return;
            setSaving(true); setError(""); try { await CommunityService.createReply(postId, body); setBody(""); const latest = await CommunityService.replies(postId, 1); setPage(Math.max(1, latest.result?.totalPages ?? 1)); refresh(); }
            catch { setError("Could not send reply."); } finally { setSaving(false); }
        }}><h2><MessageSquare size={18} aria-hidden="true"/> Your reply</h2><label><span className="sr-only">Your reply</span><textarea ref={replyInput} required maxLength={5000} value={body} disabled={saving} onChange={e => setBody(e.target.value)} /></label><span className="community-meta">{body.length}/5000</span><button className="community-primary" disabled={saving || !body.trim()}><Send size={16} aria-hidden="true"/> {saving ? "Sending..." : "Post reply"}</button></form> : <p>Sign in to post a question or reply.</p>}
        </div><ThreadSidebar post={current} revision={revision}/></div>
    </main>;
}
