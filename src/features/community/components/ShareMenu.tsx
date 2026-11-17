import { useRef, useState } from "react";
import { Share2 } from "lucide-react";
import { communityShareTargets, communityShareUrl } from "../community-ui";

/** Share menu (design D10). Frontend only; callers do not render it for hidden posts. */
export default function ShareMenu({ postId, title }: { postId: string; title: string }) {
    const [open, setOpen] = useState(false);
    const [copied, setCopied] = useState(false);
    const [manual, setManual] = useState(false);
    const input = useRef<HTMLInputElement>(null);
    const url = communityShareUrl(postId);
    const copy = async () => {
        try {
            if (!navigator.clipboard?.writeText) throw new Error("clipboard unavailable");
            await navigator.clipboard.writeText(url);
            setCopied(true); setManual(false);
        } catch {
            setCopied(false); setManual(true);
            setTimeout(() => input.current?.select(), 0);
        }
    };
    return <span className="community-share">
        <button type="button" aria-haspopup="true" aria-expanded={open} onClick={() => setOpen(v => !v)}><Share2 size={14} aria-hidden="true" /> Share</button>
        {open && <div role="menu" aria-label="Share post" className="community-share-menu">
            <button type="button" role="menuitem" onClick={() => void copy()}>Copy link</button>
            {communityShareTargets(url, title).map(t => <a key={t.name} role="menuitem" href={t.href} target="_blank" rel="noopener noreferrer">{t.name}</a>)}
            {copied && <p role="status" className="community-meta">Link copied</p>}
            {manual && <label>Copy this link<input ref={input} readOnly value={url} onFocus={e => e.currentTarget.select()} /></label>}
        </div>}
    </span>;
}
