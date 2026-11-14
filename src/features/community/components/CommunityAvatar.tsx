import { useEffect, useState } from "react";

const demoAvatars: Promise<Record<string, string>> | undefined = import.meta.env.DEV && import.meta.env.MODE !== "test"
    ? fetch("/community-demo.local.json")
        .then(response => response.ok ? response.json() : {})
        .catch(() => ({}))
    : undefined;

export default function CommunityAvatar({ authorId, author, className }: {
    authorId: string;
    author: string;
    className: string;
}) {
    const [avatars, setAvatars] = useState<Record<string, string>>({});
    const [failedSrc, setFailedSrc] = useState<string>();
    useEffect(() => {
        let active = true;
        void demoAvatars?.then(result => { if (active) setAvatars(result); });
        return () => { active = false; };
    }, []);

    const src = avatars[authorId];
    const initial = Array.from(author.trim())[0]?.toUpperCase() || "?";
    return <span className={className} aria-hidden="true">
        {src && src !== failedSrc
            ? <img className="community-avatar-photo" src={src} alt="" onError={() => setFailedSrc(src)} />
            : initial}
    </span>;
}
