import { Link, useParams } from "react-router-dom";
import CommunityFeed from "../../features/community/components/CommunityFeed";
export default function CommunityTopicPage() { const { topicId = "" } = useParams(); return <main className="mx-auto max-w-7xl p-6"><Link to="/community?tab=discussions">Community</Link><CommunityFeed key={topicId} initialTopicId={topicId} /></main>; }
