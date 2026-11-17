import { useEffect, type RefObject } from "react";
import { storageService } from "../../service/storage.service";
import { communityRelativeImageSrc } from "./sanitizeCommunityHtml";

/**
 * Images that only their author or an admin may see (pending, rejected or hidden content) answer 403 to a plain
 * <img>, which cannot send the sign-in token. When such an image fails, fetch it once with the token and show that
 * copy. Public images never reach this path because they load directly.
 */
export function useAuthenticatedImages(container: RefObject<HTMLElement | null>, refresh?: unknown) {
    useEffect(() => {
        const root = container.current;
        if (!root) return;
        const created: string[] = [];
        const heal = (image: HTMLImageElement) => {
            if (image.dataset.authFetched) return;
            const path = communityRelativeImageSrc(image.getAttribute("src") ?? "");
            if (!path) return;
            image.dataset.authFetched = "1";
            storageService.getBlobFromUrl(path).then(blob => {
                const url = URL.createObjectURL(blob);
                created.push(url);
                image.src = url;
            }).catch(() => { /* leave the broken image; there is nothing more to try */ });
        };
        const onError = (event: Event) => { if (event.target instanceof HTMLImageElement) heal(event.target); };
        root.addEventListener("error", onError, true);
        root.querySelectorAll("img").forEach(image => { if (image.complete && image.naturalWidth === 0) heal(image); });
        return () => { root.removeEventListener("error", onError, true); };
    }, [container, refresh]);
}
