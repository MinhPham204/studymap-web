import type { ReactNode } from "react";
import { formatCommunityDate } from "../community-display";
export default function ThreadEntry({ author, date, number, isAuthor, children, actions, label }: {
    author: string; date: string; number: number; isAuthor?: boolean;
    children: ReactNode; actions?: ReactNode; label?: string;
}) {
    return <article className="community-entry" aria-label={label}>
        <header className="community-entry-strip"><time dateTime={date}>{formatCommunityDate(date)}</time><span>#{number}</span></header>
        <div className="community-entry-grid"><div className="community-entry-author"><span className="community-entry-avatar" aria-hidden="true">{Array.from(author.trim())[0]?.toUpperCase() || "?"}</span><strong>{author}</strong>{isAuthor && <span className="community-author-badge">Author</span>}</div>
            <div className="community-entry-content">{children}</div></div>
        {actions && <footer className="community-entry-actions">{actions}</footer>}
    </article>;
}
