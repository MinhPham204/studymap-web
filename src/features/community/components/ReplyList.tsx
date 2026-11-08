import { Pencil, Trash2 } from "lucide-react";
import ThreadEntry from "./ThreadEntry";
import { useState } from "react";
import type { CommunityReply } from "../../../types/dto/community";
export default function ReplyList({ replies, loading, error, onEdit, onDelete, page = 1, pageSize = 20, postAuthorId }: {
    replies: CommunityReply[];
    page?: number; pageSize?: number; postAuthorId?: string;
    loading?: boolean;
    error?: string;
    onEdit: (id: string, body: string) => Promise<void>;
    onDelete: (id: string) => Promise<void>;
}) {
    const [confirm, setConfirm] = useState<string>();
    const [editing, setEditing] = useState<string>();
    const [body, setBody] = useState("");
    const [failure, setFailure] = useState("");
    const [busy, setBusy] = useState(false);
    async function act(action: () => Promise<void>) { setBusy(true); setFailure(""); try {
        await action();
        setEditing(undefined);
    }
    catch {
        setFailure("Could not save reply. Please try again.");
    }
    finally {
        setBusy(false);
    } }
    if (loading)
        return <p role="status">Loading replies...</p>;
    return <section aria-label="Replies">{error && <p role="alert">{error}</p>}{failure && <p role="alert">{failure}</p>}{!replies.length && <p className="community-empty-replies">No replies yet. Be the first to reply.</p>}{replies.map((r,index) => <ThreadEntry key={r.id} author={r.authorName} date={r.createdAt} number={(page-1)*pageSize+index+2} isAuthor={r.authorId===postAuthorId} label={"Reply " + ((page-1)*pageSize+index+2)} actions={r.mine ? <><button aria-label="Edit reply" disabled={busy} onClick={()=>{setEditing(r.id);setBody(r.body);}}><Pencil size={14} aria-hidden="true"/> Edit</button><button aria-label="Delete reply" disabled={busy} onClick={()=>setConfirm(r.id)}><Trash2 size={14} aria-hidden="true"/> Delete</button>{confirm===r.id && <div role="group" aria-label="Delete reply confirmation"><p>Delete this reply?</p><button disabled={busy} onClick={()=>void act(async()=>{await onDelete(r.id);setConfirm(undefined);})}>Confirm delete</button><button disabled={busy} onClick={()=>setConfirm(undefined)}>Keep</button></div>}</> : undefined}>
        {editing===r.id ? <form onSubmit={event=>{event.preventDefault();void act(()=>onEdit(r.id,body));}}><label>Reply body<textarea maxLength={5000} required value={body} onChange={event=>setBody(event.target.value)}/></label><button disabled={busy||!body.trim()}>Save reply</button><button type="button" onClick={()=>setEditing(undefined)}>Cancel</button></form> : <p className="whitespace-pre-wrap break-words">{r.body}</p>}
    </ThreadEntry>)}</section>;
}
