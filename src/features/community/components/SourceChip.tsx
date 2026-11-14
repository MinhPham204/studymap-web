import { Link } from "react-router-dom";
import { ArrowRight, Route } from "lucide-react";
import type { CommunitySource } from "../../../types/dto/community";
export default function SourceChip({ source, banner = false }: {
    source?: CommunitySource;
    banner?: boolean;
}) {
    if (!source)
        return null;
    if (source.status === "UNAVAILABLE")
        return <section className="community-related-card" aria-label="Related roadmap"><h2>Related roadmap</h2><p>Source unavailable</p></section>;
    const to = `/community/${encodeURIComponent(source.roadmapId)}`;
    if (banner)
        return <section className="community-source-banner" aria-label="Related roadmap">
            <span className="community-source-icon" aria-hidden="true"><Route size={20} /></span>
            <div className="community-source-text"><p className="community-source-label">Related roadmap</p><h2>{source.name}</h2>{source.description && <p className="community-source-description">{source.description}</p>}</div>
            <Link className="community-source-action" to={to}>View roadmap <ArrowRight size={16} aria-hidden="true" /></Link>
        </section>;
    return <section className="community-related-card" aria-label="Related roadmap"><h2>Related roadmap</h2><Link to={to}>{source.name}</Link><p className="whitespace-pre-wrap break-words">{source.description}</p></section>;
}
