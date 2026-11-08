export const MAX_COMMUNITY_IMAGE_BYTES = 5 * 1024 * 1024;
export function validateCommunityImage(file: File): string | null {
    const extension = file.name.split(".").pop()?.toLowerCase();
    const valid = file.type === "image/png" && extension === "png"
        || file.type === "image/jpeg" && (extension === "jpg" || extension === "jpeg")
        || file.type === "image/webp" && extension === "webp";
    if (!valid) return "Choose a PNG, JPG, or WEBP image with a matching file extension.";
    if (file.size > MAX_COMMUNITY_IMAGE_BYTES) return "Images must be 5 MB or smaller.";
    return null;
}
