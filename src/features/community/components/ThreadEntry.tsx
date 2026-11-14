import CommunityAvatar from "./CommunityAvatar";
import type { ReactNode } from "react";
import { formatCommunityDate, relativeCommunityTime } from "../community-display";

type ThreadEntryProps = {
    children: ReactNode;
    actions?: ReactNode;
    label?: string;
    /** "article" is the original post body; "reply" is a compact reply card with a byline. */
    variant?: "article" | "reply";
    authorId?: string;
    author?: string;
    date?: string;
    isAuthor?: boolean;
};

export default function ThreadEntry({ children, actions, label, variant = "reply", authorId = "", author = "", date = "", isAuthor }: ThreadEntryProps) {
    if (variant === "article") {
        return <article className="community-article" aria-label={label}>
            <div className="community-entry-content">{children}</div>
            {actions && <footer className="community-entry-actions">{actions}</footer>}
        </article>;
    }
    return <article className="community-reply" aria-label={label}>
        <CommunityAvatar className="community-reply-avatar" authorId={authorId} author={author} />
        <div className="community-reply-main">
            <header className="community-reply-head">
                <strong>{author}</strong>
                {isAuthor && <span className="community-author-badge">Author</span>}
                <time dateTime={date} title={formatCommunityDate(date)}>{relativeCommunityTime(date)}</time>
            </header>
            <div className="community-entry-content">{children}</div>
            {actions && <footer className="community-entry-actions">{actions}</footer>}
        </div>
    </article>;
}
