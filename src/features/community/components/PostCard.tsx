import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import type { CommunityPost } from "../../../types/dto/community";
import CommunityBody from "./CommunityBody";
import ThreadEntry from "./ThreadEntry";
export default function PostCard({post,onEdit,onDelete}:{post:CommunityPost;onEdit?:()=>void;onDelete?:()=>void}) {
    const [confirm,setConfirm]=useState(false);
    return <ThreadEntry author={post.authorName} date={post.createdAt} number={1} isAuthor label="Original post" actions={post.mine && (onEdit || onDelete) ? <>{onEdit && <button aria-label="Edit post" onClick={onEdit}><Pencil size={14} aria-hidden="true"/> Edit</button>}{onDelete && <button aria-label="Delete post" onClick={()=>setConfirm(true)}><Trash2 size={14} aria-hidden="true"/> Delete</button>}{confirm && <div role="group" aria-label="Delete post confirmation"><p>Delete this post?</p><button onClick={onDelete}>Confirm delete</button><button onClick={()=>setConfirm(false)}>Keep</button></div>}</> : undefined}><CommunityBody body={post.body} bodyFormat={post.bodyFormat}/></ThreadEntry>;
}
