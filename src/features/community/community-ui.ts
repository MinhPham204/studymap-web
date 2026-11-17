export function plainToReplyHtml(text: string): string {
    const node = document.createElement("div"); node.textContent = text;
    return "<p>" + node.innerHTML.replace(/\r?\n/g, "<br>") + "</p>";
}
export function reportErrorMessage(error: unknown): string {
    const status = (error as { response?: { status?: number } })?.response?.status;
    if (status === 409) return "You already reported this.";
    if (status === 429) return "Too many reports. Please try again later.";
    if (status === 403) return "You cannot report your own content.";
    return "Could not send report. Please try again.";
}
export function communityShareUrl(postId: string): string {
    return `${window.location.origin}/community/posts/${encodeURIComponent(postId)}`;
}
export function communityShareTargets(url: string, title: string) {
    const u = encodeURIComponent(url);
    return [
        { name: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
        { name: "X", href: `https://twitter.com/intent/tweet?url=${u}&text=${encodeURIComponent(title)}` },
        { name: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    ];
}
