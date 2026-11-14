import type { LibraryAsset } from "../../service/content-library.service";

export type ActivityScope = "ROADMAP" | "NODE";

export function resolveActivityScope(assetType: LibraryAsset["assetType"], requestedScope: ActivityScope): ActivityScope {
  return assetType === "QUIZ" ? requestedScope : "ROADMAP";
}

export function isValidActivityScope(assetType: LibraryAsset["assetType"], scope: ActivityScope, nodeId?: string | null): boolean {
  if (scope === "ROADMAP") return nodeId == null || nodeId === "";
  return assetType === "QUIZ" && Boolean(nodeId?.trim());
}
