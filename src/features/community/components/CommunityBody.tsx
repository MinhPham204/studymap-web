import { communityDisplayHtml } from "../sanitizeCommunityHtml";

export default function CommunityBody({ body, bodyFormat }: { body: string; bodyFormat?: "PLAIN" | "HTML" }) {
    return bodyFormat === "HTML"
        ? <div className="whitespace-pre-wrap break-words" dangerouslySetInnerHTML={{ __html: communityDisplayHtml(body) }} />
        : <p className="whitespace-pre-wrap break-words">{body}</p>;
}
