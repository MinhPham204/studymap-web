import CommunityAvatar from "./CommunityAvatar";
import { communityExcerpt, formatCommunityDate, relativeCommunityTime, repliesText } from "../community-display";
import "./community.css";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CommunityService } from "../../../service/community.service";
import { useAppSelector } from "../../../store/hooks";
import { USER_ROLES } from "../../../constants/app-config";
import type { CommunityPost, CommunityPostType, CommunityTopic } from "../../../types/dto/community";
import { getCategoryColor } from "../../roadmap/utils/roadmap-category-color";
import PostComposer from "./PostComposer";
import { ChevronRight, CircleCheck, CircleHelp, FileText, Film, MessageCircleQuestion, MessageSquare, Plus, Route, Search, Shapes, X } from "lucide-react";

function pageNumbers(current: number, total: number): (number | string)[] {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const middle = current <= 4 ? [2, 3, 4, 5] : current >= total - 3 ? [total - 4, total - 3, total - 2, total - 1] : [current - 1, current, current + 1];
    const pages = [1, ...middle, total];
    return pages.flatMap((n, i) => i && n - pages[i - 1] > 1 ? [`gap-${n}`, n] : [n]);
}

const topicColor = (id: string, name?: string | null) => getCategoryColor({ id, name: name ?? "" });

function PostRow({ post }: { post: CommunityPost }) {
    const color = topicColor(post.topicId, post.topicName);
    const excerpt = communityExcerpt(post.body, post.bodyFormat);
    const isQuestion = post.postType === "QUESTION";
    const needsAnswer = isQuestion && post.replyCount === 0 && !post.solved;
    return <article className="community-card">
        <div className="community-card-top">
            <CommunityAvatar className="community-avatar" authorId={post.authorId} author={post.authorName} />
            <span className="community-card-author">{post.authorName}</span>{post.authorRole === "TEACHER" && <span className="community-teacher-badge">Teacher</span>}
            <span aria-hidden="true">·</span>
            <time dateTime={post.createdAt} title={formatCommunityDate(post.createdAt)}>{relativeCommunityTime(post.createdAt)}</time>
            <span aria-hidden="true">·</span>
            <span className="community-topic-tag" style={{ color: color.text }}>{post.topicName ?? "Topic unavailable"}</span>
            {post.video && <span className="community-card-clip"><Film size={15} aria-hidden="true" /><span className="sr-only">Has a clip</span></span>}<span className="community-card-type">{isQuestion ? <CircleHelp size={15} aria-hidden="true" /> : <FileText size={15} aria-hidden="true" />}{isQuestion ? "Question" : "Post"}</span>
        </div>
        <h2 className="community-card-title"><Link to={`/community/posts/${encodeURIComponent(post.id)}`}>{post.title}</Link></h2>
        {excerpt && <p className="community-card-excerpt">{excerpt}</p>}
        <div className="community-card-foot">
            {post.source ? (post.source.status === "AVAILABLE"
                ? <Link className="community-source-link" to={`/community/${encodeURIComponent(post.source.roadmapId)}`}><Route size={15} aria-hidden="true" />Related roadmap: {post.source.name}</Link>
                : <span className="community-meta">Source unavailable</span>) : <span />}
            {post.solved
                ? <span className="community-solved-chip"><CircleCheck size={14} aria-hidden="true" />Solved</span>
                : needsAnswer
                ? <span className="community-needs-answer">Needs an answer</span>
                : <span className={`community-card-count${post.replyCount > 0 ? " has-replies" : ""}`}><MessageSquare size={15} aria-hidden="true" />{repliesText(post.replyCount)}</span>}
        </div>
    </article>;
}

export default function CommunityFeed({ initialTopicId = "", showHeader = false }: { initialTopicId?: string; showHeader?: boolean }) {
    const navigate = useNavigate();
    const profile = useAppSelector(state => state.auth.user.profile);
    const [mine, setMine] = useState<CommunityPost[]>([]);
    const contributor = profile?.role === USER_ROLES.STUDENT || profile?.role === USER_ROLES.TEACHER;
    const teacher = profile?.role === USER_ROLES.TEACHER;
    const [topics, setTopics] = useState<CommunityTopic[]>([]);
    const [topic, setTopic] = useState(initialTopicId);
    const [type, setType] = useState<CommunityPostType | undefined>();
    const [searchParams, setSearchParams] = useSearchParams();
    const [searchInput, setSearchInput] = useState(() => searchParams.get("q") ?? "");
    const [query, setQuery] = useState(() => (searchParams.get("q") ?? "").trim());
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [pageInfo, setPageInfo] = useState({ currentPage: 1, pageSize: 20, totalElements: 0 });
    const [posts, setPosts] = useState<CommunityPost[]>([]);
    const [overall, setOverall] = useState<number | null>(null);
    const [loading, setLoading] = useState(true);
    const [topicLoading, setTopicLoading] = useState(true);
    const [error, setError] = useState("");
    const [topicError, setTopicError] = useState("");
    const [revision, setRevision] = useState(0);
    const [topicRetry, setTopicRetry] = useState(0);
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
        CommunityService.feed({ topicId: topic || undefined, type, page, size: 20, sort: "recent", ...(query ? { q: query } : {}) })
            .then(r => { if (active) { setPosts(r.result?.data ?? []); setTotal(r.result?.totalPages ?? 0); setPageInfo({currentPage: r.result?.currentPage ?? page, pageSize: r.result?.pageSize ?? 20, totalElements: r.result?.totalElements ?? 0}); } })
            .catch(() => { if (active) setError("Could not load posts."); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [topic, type, query, page, revision]);
    // Apply the typed text 300ms after the last keystroke; one character is held back (the API needs two or more).
    useEffect(() => {
        const trimmed = searchInput.trim();
        if (trimmed.length === 1 || trimmed === query) return;
        const timer = setTimeout(() => {
            setQuery(trimmed); setPage(1);
            setSearchParams(prev => { const next = new URLSearchParams(prev); if (trimmed) next.set("q", trimmed); else next.delete("q"); return next; }, { replace: true });
        }, 300);
        return () => clearTimeout(timer);
    }, [searchInput, query, setSearchParams]);
    const clearSearch = () => setSearchInput("");
    // Unfiltered total for the header; a failure only hides the statistic.
    useEffect(() => { let active = true;
        CommunityService.feed({ page: 1, size: 1 })
            .then(r => { if (active) setOverall(typeof r.result?.totalElements === "number" ? r.result.totalElements : null); })
            .catch(() => { if (active) setOverall(null); });
        return () => { active = false; };
    }, [revision]);

    // "Your posts": own posts that are not publicly visible yet (design D11). Failure only hides the card.
    useEffect(() => { if (!contributor) { setMine([]); return; } let active = true;
        Promise.all([CommunityService.myPosts("PENDING", 1, 5), CommunityService.myPosts("REJECTED", 1, 5), CommunityService.myPosts("APPROVED", 1, 20)])
            .then(([pending, rejected, approved]) => { if (active) setMine([
                ...(pending.result?.data ?? []), ...(rejected.result?.data ?? []),
                ...(approved.result?.data ?? []).filter(p => p.pendingRevision),
            ]); })
            .catch(() => { if (active) setMine([]); });
        return () => { active = false; };
    }, [contributor, revision]);

    const contributors = useMemo(() => {
        const seen = new Map<string, CommunityPost>();
        for (const p of posts) if (!seen.has(p.authorId)) seen.set(p.authorId, p);
        return Array.from(seen.values()).slice(0, 6);
    }, [posts]);

    const newPostButton = contributor && <button className="community-primary" onClick={() => { setComposeTopic(topic); setComposing(v => !v); }}><Plus size={16} aria-hidden="true" />New post</button>;
    const typeOptions: [string, string][] = [["", "All types"], ["QUESTION", "Questions"], ["POST", "Posts"]];

    return <section className="community-discussions community-forum">
        {showHeader && <header className="community-hero">
            <div>
                <p className="community-eyebrow">Community &amp; discussions</p>
                <h1>Community</h1>
                <p className="community-hero-sub">A space to share knowledge, ask questions, and learn together across learning paths.</p>
            </div>
            <div className="community-hero-side">
                {overall !== null && <div className="community-hero-stats" data-testid="community-stats">
                    {contributors.length > 0 && <div className="community-avatar-stack" aria-hidden="true">{contributors.map(p => <CommunityAvatar key={p.authorId} className="community-stack-avatar" authorId={p.authorId} author={p.authorName} />)}</div>}
                    <div>
                        <strong>{overall} {overall === 1 ? "discussion" : "discussions"}{topics.length > 0 && ` in ${topics.length} ${topics.length === 1 ? "topic" : "topics"}`}</strong>
                        {topics.length > 0 && <span className="community-hero-dots" aria-hidden="true">{topics.slice(0, 6).map(t => <span key={t.id} className="community-dot" style={{ background: topicColor(t.id, t.name).node }} />)}</span>}
                    </div>
                </div>}
                {newPostButton}
            </div>
        </header>}
        <div className="community-filters">
            <div className="community-filters-row">
                <div role="group" aria-label="Post type" className="community-segment">
                    {typeOptions.map(([value, label]) => <button key={value} aria-pressed={(type ?? "") === value} onClick={() => { setType((value || undefined) as CommunityPostType | undefined); setPage(1); }}>{label}</button>)}
                </div>
                <label className="community-search"><span className="sr-only">Search posts</span><Search size={15} aria-hidden="true" />
                    <input type="search" value={searchInput} maxLength={100} placeholder="Search posts" onChange={e => setSearchInput(e.target.value)} />
                    {searchInput && <button type="button" aria-label="Clear search text" onClick={clearSearch}><X size={14} aria-hidden="true" /></button>}
                </label>
                {!showHeader && newPostButton}
            </div>
            {searchInput.trim().length === 1 && <p className="community-meta" role="status">Type at least 2 characters to search.</p>}
            <nav aria-label="Topic filters" className="scrollbar-hide"><button className="community-chip" aria-pressed={!topic} onClick={() => { setTopic(""); setPage(1); }}>All</button>
                {topics.map(t => <button key={t.id} className="community-chip" aria-pressed={topic === t.id} onClick={() => { setTopic(t.id); setPage(1); }}><span className="community-dot" style={{ background: topicColor(t.id, t.name).node }} aria-hidden="true" />{t.name}</button>)}
            </nav>
        </div>
        {topicLoading ? <p role="status">Loading topics...</p> : topicError ? <p role="alert">{topicError}<button onClick={() => setTopicRetry(v => v + 1)}>Retry</button></p> : !topics.length && <p>No topics yet.</p>}
        {creatingTopic && teacher && <form className="community-topic-form" onSubmit={async e => { e.preventDefault(); if (saving) return; setSaving(true); setSaveError("");
            try { const r = await CommunityService.createTopic({ name, description }); if (!r.result) throw new Error("Missing topic");
                setTopics(prev => [...prev, r.result!].sort((a, b) => a.name.localeCompare(b.name))); setCreatingTopic(false); setName(""); setDescription("");
            } catch { setSaveError("Could not create topic."); } finally { setSaving(false); }
        }}>
            <h2>Create new topic</h2><p className="community-meta">Add a topic for the StudyMap community to discuss and learn together.</p>
            <label>Topic name<input required maxLength={100} placeholder="e.g. Artificial Intelligence, System Design" value={name} onChange={e => setName(e.target.value)} /></label>
            <label>Description<textarea maxLength={500} placeholder="Briefly summarize the scope of this topic." value={description} onChange={e => setDescription(e.target.value)} /></label>
            {saveError && <p role="alert">{saveError}</p>}
            <div className="community-form-actions"><button type="button" onClick={() => { setCreatingTopic(false); setSaveError(""); }}>Cancel</button><button className="community-primary" disabled={saving || !name.trim()}>{saving ? "Saving..." : "Create topic"}</button></div>
        </form>}
        {composing && contributor && <PostComposer topics={topics} topicId={composeTopic} onCancel={() => setComposing(false)} onSubmit={async (payload, selectedTopic) => { const created = await CommunityService.createPost(selectedTopic ?? composeTopic, payload); setComposing(false); setPage(1); setRevision(v => v + 1);
            if (created?.result?.id) navigate(`/community/posts/${encodeURIComponent(created.result.id)}`, { state: { submitted: true } }); }} />}
        <div className="community-feed-layout"><div className="community-feed-main">
            {loading ? <p role="status">Loading posts...</p> : error ? <p role="alert">{error}<button onClick={() => setRevision(v => v + 1)}>Retry</button></p> : posts.length ? <div className="community-card-list">{posts.map(p => <PostRow key={p.id} post={p} />)}</div> : query ? <p>No posts match your search <button type="button" onClick={clearSearch}>Clear search</button></p> : <p>{topic || type ? "No posts match these filters" : "No posts yet."}</p>}
            {!loading && !error && <div className="community-pagination"><p className="community-meta">Showing {pageInfo.totalElements ? (pageInfo.currentPage - 1) * pageInfo.pageSize + 1 : 0}–{Math.min(pageInfo.currentPage * pageInfo.pageSize, pageInfo.totalElements)} of {pageInfo.totalElements} discussions</p>
                {total > 1 && <nav aria-label="Post pagination"><button disabled={pageInfo.currentPage <= 1 || loading} onClick={() => setPage(pageInfo.currentPage - 1)}>Previous</button>
                    {pageNumbers(pageInfo.currentPage, total).map(n => typeof n === "number" ? <button key={n} aria-current={pageInfo.currentPage === n ? "page" : undefined} aria-label={`Page ${n}`} disabled={loading || !!error} onClick={() => setPage(n)}>{n}</button> : <span key={n} aria-hidden="true">…</span>)}
                    <button disabled={pageInfo.currentPage >= total || loading || !!error} onClick={() => setPage(pageInfo.currentPage + 1)}>Next</button></nav>}
            </div>}
        </div><aside className="community-feed-sidebar">
            {contributor && mine.length > 0 && <section className="community-sidebar-card" aria-label="Your posts"><h2 className="community-side-title">Your posts</h2>
                <ul className="community-topic-list">{mine.map(p => { const label = p.pendingRevision ? (p.pendingRevision.status === "REJECTED" ? "Edit rejected" : "Edit pending") : p.moderationStatus === "REJECTED" ? "Rejected" : "Pending";
                    return <li key={p.id}><Link className="community-topic-link" to={`/community/posts/${encodeURIComponent(p.id)}`}><span><strong>{p.title}</strong></span><span className="community-status-chip" data-status={label.toLowerCase().replace(" ", "-")}>{label}</span></Link></li>; })}</ul>
            </section>}
            <section className="community-sidebar-card" aria-label="Study topics"><h2 className="community-side-title"><Shapes size={20} aria-hidden="true" /> Study topics{topics.length > 0 && <span className="community-side-count">{topics.length} {topics.length === 1 ? "topic" : "topics"}</span>}</h2>
                {teacher && <button className="community-side-action" onClick={() => { setSaveError(""); setCreatingTopic(v => !v); }}><Plus size={14} aria-hidden="true" />New topic</button>}
                {topics.length > 0 && <ul className="community-topic-list">{topics.map(t => <li key={t.id}><Link className="community-topic-link" to={`/community/topics/${encodeURIComponent(t.id)}`}>
                    <span><strong><span className="community-dot" style={{ background: topicColor(t.id, t.name).node }} aria-hidden="true" />{t.name}</strong>{t.description && <small>{t.description}</small>}</span><ChevronRight size={16} aria-hidden="true" /></Link></li>)}</ul>}
            </section>
            {contributor && <section className="community-sidebar-card community-ask-card" aria-label="Ask the community"><h2 className="community-side-title"><MessageCircleQuestion size={20} aria-hidden="true" /> Ask the community</h2>
                <p className="community-meta">Stuck on a roadmap node? Ask for help and add code snippets or context.</p>
                <button onClick={() => { setComposeTopic(topic); setComposing(true); }}>Ask a question</button>
            </section>}
            <section className="community-sidebar-card" aria-label="Discussion guidelines"><h2 className="community-side-title">Discussion guidelines</h2>
                <ul className="community-check-list">{["Respect other learners and teachers.", "Include context and relevant code when asking a question.", "Do not share content that enables academic dishonesty."].map(item => <li key={item}><CircleCheck size={16} aria-hidden="true" />{item}</li>)}</ul>
            </section>
        </aside></div>
        {!contributor && <p>Sign in to post a question or reply.</p>}
    </section>;
}
