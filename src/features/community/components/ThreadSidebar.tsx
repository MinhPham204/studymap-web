import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CommunityService } from "../../../service/community.service";
import type { CommunityPost } from "../../../types/dto/community";
import { communityDate, formatCommunityDate, replyLabel } from "../community-display";
import SourceChip from "./SourceChip";
export default function ThreadSidebar({ post, revision }: { post: CommunityPost; revision: number }) {
    const [posts,setPosts]=useState<CommunityPost[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState("");
    const [retry,setRetry]=useState(0);
    useEffect(()=>{let active=true;setLoading(true);setError("");
        CommunityService.feed({topicId:post.topicId,sort:"recent",page:1,size:5}).then(r=>{if(active)setPosts((r.result?.data??[]).filter(p=>p.id!==post.id).slice(0,4));})
            .catch(()=>{if(active)setError("Could not load more posts.");}).finally(()=>{if(active)setLoading(false);});
        return()=>{active=false;};
    },[post.id,post.topicId,retry,revision]);
    const updated=post.updatedAt && communityDate(post.updatedAt)?.getTime()!==communityDate(post.createdAt)?.getTime();
    return <aside className="community-thread-sidebar"><section className="community-sidebar-card" aria-label="Thread info"><h2>Thread info</h2><dl>
        <div><dt>Posted</dt><dd>{formatCommunityDate(post.createdAt)}</dd></div>
        {updated && <div><dt>Updated</dt><dd>{formatCommunityDate(post.updatedAt)}</dd></div>}
        <div><dt>Topic</dt><dd><Link to={`/community/topics/${encodeURIComponent(post.topicId)}`}>{post.topicName??"Topic unavailable"}</Link></dd></div><div><dt>Replies</dt><dd>{post.replyCount}</dd></div>
    </dl></section><SourceChip source={post.source} prominent />
        <section className="community-sidebar-card" aria-label="More in this topic"><h2>More in this topic</h2>
            {loading?<p role="status">Loading more posts...</p>:error?<p role="alert">{error}<button onClick={()=>setRetry(v=>v+1)}>Retry</button></p>:posts.length?<ul>{posts.map(p=><li key={p.id}><Link to={`/community/posts/${encodeURIComponent(p.id)}`}>{p.title}</Link><p className="community-meta">{p.authorName} · {replyLabel(p.replyCount)}</p></li>)}</ul>:<p>No more posts in this topic.</p>}
        </section>
    </aside>;
}
