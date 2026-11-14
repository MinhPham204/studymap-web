import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CircleCheck } from "lucide-react";
import { CommunityService } from "../../../service/community.service";
import type { CommunityPost } from "../../../types/dto/community";
import { repliesText } from "../community-display";
export default function ThreadSidebar({ post, revision }: { post: CommunityPost; revision: number }) {
    const [posts,setPosts]=useState<CommunityPost[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState("");
    const [retry,setRetry]=useState(0);
    useEffect(()=>{let active=true;setLoading(true);setError("");
        CommunityService.feed({topicId:post.topicId,sort:"recent",page:1,size:5}).then(r=>{if(active)setPosts((r.result?.data??[]).filter(p=>p.id!==post.id).slice(0,4));})
            .catch(()=>{if(active)setError("Could not load more posts.");}).finally(()=>{if(active)setLoading(false);});
        return()=>{active=false;};
    },[post.id,post.topicId,retry,revision]);
    const topic = post.topicName ?? "this topic";
    return <aside className="community-thread-sidebar">
        <section className="community-sidebar-card" aria-label="More in this topic">
            <div className="community-side-head"><h2>More in {topic}</h2><Link className="community-side-link" to={`/community/topics/${encodeURIComponent(post.topicId)}`}>Explore all</Link></div>
            {loading?<p role="status">Loading more posts...</p>:error?<p role="alert">{error}<button onClick={()=>setRetry(v=>v+1)}>Retry</button></p>:posts.length?<ul className="community-more-list">{posts.map(p=><li key={p.id}><Link to={`/community/posts/${encodeURIComponent(p.id)}`}>{p.title}</Link><p className="community-meta">{p.authorName} · {repliesText(p.replyCount)}</p></li>)}</ul>:<p>No more posts in this topic.</p>}
        </section>
        <section className="community-sidebar-card" aria-label="Community rules"><h2>Community rules</h2>
            <ul className="community-check-list">{["Respect other learners and teachers.", "Include context and relevant code when asking a question.", "Do not share content that enables academic dishonesty."].map(item=><li key={item}><CircleCheck size={16} aria-hidden="true"/>{item}</li>)}</ul>
        </section>
    </aside>;
}
