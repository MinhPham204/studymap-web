import { Link } from "react-router-dom";
import type { CommunitySource } from "../../../types/dto/community";
export default function SourceChip({ source, prominent = false }: {
    source?: CommunitySource;
    prominent?: boolean;
}) {
    if (!source)
        return null;
    if (source.status === "UNAVAILABLE")
        return <section className="community-related-card" aria-label="Related roadmap"><h2>Related roadmap</h2><p>Source unavailable</p></section>;
    return <section className={`community-related-card${prominent ? " community-related-primary" : ""}`} aria-label="Related roadmap"><h2>Related roadmap</h2>{prominent ? <><h3>{source.name}</h3><p className="whitespace-pre-wrap break-words">{source.description}</p><Link to={`/community/${encodeURIComponent(source.roadmapId)}`}>View roadmap</Link></> : <><Link to={`/community/${encodeURIComponent(source.roadmapId)}`}>{source.name}</Link><p className="whitespace-pre-wrap break-words">{source.description}</p></>}</section>;
}
