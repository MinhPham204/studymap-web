import { formatCommunityDate, replyLabel } from "../community-display";
import "./community.css";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CommunityService } from "../../../service/community.service";
import { useAppSelector } from "../../../store/hooks";
import { USER_ROLES } from "../../../constants/app-config";
import type { CommunityPost, CommunityPostType, CommunityTopic } from "../../../types/dto/community";
import PostComposer from "./PostComposer";
import { Flame, ShieldCheck } from "lucide-react";

function pageNumbers(current: number, total: number): (number | string)[] {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const middle = current <= 4 ? [2, 3, 4, 5] : current >= total - 3 ? [total - 4, total - 3, total - 2, total - 1] : [current - 1, current, current + 1];
    const pages = [1, ...middle, total];
    return pages.flatMap((n, i) => i && n - pages[i - 1] > 1 ? [`gap-${n}`, n] : [n]);
}

function PostRow({ post }: { post: CommunityPost }) {
    return <article className="community-thread">
        <span className="community-avatar" aria-hidden="true">{post.authorName?.trim().slice(0, 1).toUpperCase() || "?"}</span>
        <div className="community-thread-content"><span className="community-type">{post.postType === "QUESTION" ? "Question" : "Post"}</span>
            <h2 className="community-thread-title"><Link to={`/community/posts/${encodeURIComponent(post.id)}`}>{post.title}</Link></h2>
            <div className="community-thread-meta-line"><p className="community-meta">{post.authorName} · <time dateTime={post.createdAt}>{formatCommunityDate(post.createdAt)}</time> · {post.topicName ?? "Topic unavailable"}</p>
                <span className="community-replies"><strong>{post.replyCount}</strong> {replyLabel(post.replyCount).split(" ")[1]}</span></div>
            {post.source && (post.source.status === "AVAILABLE"
                ? <Link className="community-source-chip" to={`/community/${encodeURIComponent(post.source.roadmapId)}`}>{post.source.name}</Link>
                : <span className="community-meta">Source unavailable</span>)}
        </div>
    </article>;
}
export default function CommunityFeed({ initialTopicId = "" }: { initialTopicId?: string }) {
    const profile = useAppSelector(state => state.auth.user.profile);
    const contributor = profile?.role === USER_ROLES.STUDENT || profile?.role === USER_ROLES.TEACHER;
    const [topics, setTopics] = useState<CommunityTopic[]>([]);
    const [topic, setTopic] = useState(initialTopicId);
    const [type, setType] = useState<CommunityPostType | undefined>();
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [pageInfo, setPageInfo] = useState({ currentPage: 1, pageSize: 20, totalElements: 0 });
    const [posts, setPosts] = useState<CommunityPost[]>([]);
    const [popular, setPopular] = useState<CommunityPost[]>([]);
    const [loading, setLoading] = useState(true);
    const [topicLoading, setTopicLoading] = useState(true);
    const [popularLoading, setPopularLoading] = useState(true);
    const [error, setError] = useState("");
    const [topicError, setTopicError] = useState("");
    const [popularError, setPopularError] = useState("");
    const [revision, setRevision] = useState(0);
    const [topicRetry, setTopicRetry] = useState(0);
    const [popularRetry, setPopularRetry] = useState(0);
    const [creatingTopic, setCreatingTopic] = useState(false);
    const [composing, setComposing] = useState(false);
    const [composeTopic, setComposeTopic] = useState(initialTopicId);
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState("");
    useEffect(() => { let active = true; setTopicLoading(true); setTopicError("");
        CommunityService.topics().then(r => { if (active) setTopics(r.result ?? []); })
            .catch(() => { if (active) setTopicError("Could not load topics."); })
            .finally(() => { if (active) setTopicLoading(false); });
        return () => { active = false; };
    }, [topicRetry]);
    useEffect(() => { let active = true; setLoading(true); setError("");
        CommunityService.feed({ topicId: topic || undefined, type, page, size: 20, sort: "recent" })
            .then(r => { if (active) { setPosts(r.result?.data ?? []); setTotal(r.result?.totalPages ?? 0); setPageInfo({currentPage: r.result?.currentPage ?? page, pageSize: r.result?.pageSize ?? 20, totalElements: r.result?.totalElements ?? 0}); } })
            .catch(() => { if (active) setError("Could not load posts."); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [topic, type, page, revision]);
    useEffect(() => { let active = true; setPopularLoading(true); setPopularError("");
        CommunityService.feed({ sort: "replies", page: 1, size: 5 })
            .then(r => { if (active) setPopular((r.result?.data ?? []).slice(0, 5)); })
            .catch(() => { if (active) setPopularError("Could not load most replied posts."); })
            .finally(() => { if (active) setPopularLoading(false); });
        return () => { active = false; };
    }, [revision, popularRetry]);
    return <section className="community-discussions community-forum">
        <div className="community-filters">
            <nav aria-label="Topic filters"><button aria-pressed={!topic} onClick={() => { setTopic(""); setPage(1); }}>All</button>
                {topics.map(t => <button key={t.id} aria-pressed={topic === t.id} onClick={() => { setTopic(t.id); setPage(1); }}>{t.name}</button>)}
            </nav><div className="community-filter-actions"><label><span className="community-visually-hidden">Post type</span><select value={type ?? ""} onChange={e => { setType((e.target.value || undefined) as CommunityPostType | undefined); setPage(1); }}>
                <option value="">All types</option><option value="QUESTION">Question</option><option value="POST">Post</option>
            </select></label>
            {contributor && <button className="community-primary" onClick={() => { setComposeTopic(topic); setComposing(v => !v); }}>New post</button>}
            {profile?.role === USER_ROLES.TEACHER && <button onClick={() => { setSaveError(""); setCreatingTopic(v => !v); }}>New topic</button>}
            </div>
        </div>
        {topicLoading ? <p role="status">Loading topics...</p> : topicError ? <p role="alert">{topicError}<button onClick={() => setTopicRetry(v => v + 1)}>Retry</button></p> : !topics.length && <p>No topics yet.</p>}
        {creatingTopic && profile?.role === USER_ROLES.TEACHER && <form onSubmit={async e => { e.preventDefault(); if (saving) return; setSaving(true); setSaveError("");
            try { const r = await CommunityService.createTopic({ name, description }); if (!r.result) throw new Error("Missing topic");
                setTopics(prev => [...prev, r.result!].sort((a, b) => a.name.localeCompare(b.name))); setCreatingTopic(false); setName(""); setDescription("");
            } catch { setSaveError("Could not create topic."); } finally { setSaving(false); }
        }}><label>Topic name<input required maxLength={100} value={name} onChange={e => setName(e.target.value)} /></label><label>Description<textarea maxLength={500} value={description} onChange={e => setDescription(e.target.value)} /></label>
            {saveError && <p role="alert">{saveError}</p>}<button disabled={saving || !name.trim()}>{saving ? "Saving..." : "Create topic"}</button></form>}
        {composing && contributor && <PostComposer topics={topics} topicId={composeTopic} onCancel={() => setComposing(false)} onSubmit={async (payload, selectedTopic) => { await CommunityService.createPost(selectedTopic ?? composeTopic, payload); setComposing(false); setPage(1); setRevision(v => v + 1); }} />}
        <div className="community-feed-layout"><div className="community-feed-main">
            {loading ? <p role="status">Loading posts...</p> : error ? <p role="alert">{error}<button onClick={() => setRevision(v => v + 1)}>Retry</button></p> : posts.length ? <div className="community-thread-list">{posts.map(p => <PostRow key={p.id} post={p} />)}</div> : <p>{topic || type ? "No posts match these filters" : "No posts yet."}</p>}
            {!loading && !error && <div className="community-pagination"><p className="community-meta">Showing {pageInfo.totalElements ? (pageInfo.currentPage - 1) * pageInfo.pageSize + 1 : 0}–{Math.min(pageInfo.currentPage * pageInfo.pageSize, pageInfo.totalElements)} of {pageInfo.totalElements} discussions</p>
                {total > 1 && <nav aria-label="Post pagination"><button disabled={pageInfo.currentPage <= 1 || loading} onClick={() => setPage(pageInfo.currentPage - 1)}>Previous</button>
                    {pageNumbers(pageInfo.currentPage, total).map(n => typeof n === "number" ? <button key={n} aria-current={pageInfo.currentPage === n ? "page" : undefined} aria-label={`Page ${n}`} disabled={loading || !!error} onClick={() => setPage(n)}>{n}</button> : <span key={n} aria-hidden="true">…</span>)}
                    <button disabled={pageInfo.currentPage >= total || loading || !!error} onClick={() => setPage(pageInfo.currentPage + 1)}>Next</button></nav>}
            </div>}
        </div><aside className="community-feed-sidebar">
            <section className="community-sidebar-card" aria-label="Most replied"><h2><Flame size={20} aria-hidden="true"/> Most replied</h2>
                {popularLoading ? <p role="status">Loading most replied...</p> : popularError ? <p role="alert">{popularError}<button onClick={() => setPopularRetry(v => v + 1)}>Retry</button></p> : popular.length ? <ol>{popular.map((p, i) => <li key={p.id}><span className="community-rank" aria-label={`Rank ${i + 1}`}>{i + 1}</span><div className="community-popular-content"><Link to={`/community/posts/${encodeURIComponent(p.id)}`}>{p.title}</Link><p className="community-meta"><span>{p.authorName}</span><strong>{replyLabel(p.replyCount)}</strong></p></div></li>)}</ol> : <p>No replies yet.</p>}
            </section><section className="community-sidebar-card" aria-label="Discussion guidelines"><h2><ShieldCheck size={20} aria-hidden="true"/> Discussion guidelines</h2><ul><li>Respect other learners and teachers.</li><li>Include context and relevant code when asking a question.</li><li>Do not share content that enables academic dishonesty.</li></ul></section>
        </aside></div>
        {!contributor && <p>Sign in to post a question or reply.</p>}
    </section>;
}
