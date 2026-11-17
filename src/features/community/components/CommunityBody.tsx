import { useRef } from "react";
import { communityDisplayHtml } from "../sanitizeCommunityHtml";
import { useAuthenticatedImages } from "../useAuthenticatedImages";

export default function CommunityBody({ body, bodyFormat }: { body: string; bodyFormat?: "PLAIN" | "HTML"; variant?: "post" | "reply" }) {
    const box = useRef<HTMLDivElement>(null);
    useAuthenticatedImages(box, body);
    if (bodyFormat !== "HTML") return <p className="whitespace-pre-wrap break-words">{body}</p>;
    const html = communityDisplayHtml(body);
    return <div ref={box} className="whitespace-pre-wrap break-words" dangerouslySetInnerHTML={{ __html: html }} />;
}
