import type { Resource } from "../../../../types/Node";
import { API_BACKEND_CONFIG } from "../../../../constants/api-config";
import { storageService } from "../../../../service/storage.service";

export function getResourceHref(resource: Resource): string | null {
  if (resource.fileId) {
    const path = isResourcePreviewable(resource)
      ? storageService.getAccessUrl(encodeURIComponent(resource.fileId))
      : storageService.getDownloadUrl(encodeURIComponent(resource.fileId));
    const backendBaseUrl = API_BACKEND_CONFIG.BASE_URL?.replace(/\/$/, "");
    return backendBaseUrl ? `${backendBaseUrl}${path}` : path;
  }
  if (!resource.url) return null;
  const value = resource.url.trim();
  if (value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")) return value;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? value : null;
  } catch {
    return null;
  }
}

export function isResourcePreviewable(resource: Resource): boolean {
  return ["PDF", "IMAGE", "VIDEO"].includes((resource.kind || "").toUpperCase());
}
