import { useEffect, useState } from "react";
import { storageService } from "../../../service/storage.service";

type AuthenticatedImageState =
  | { sourceUrl: string | undefined; status: "idle" | "loading" | "error" }
  | { sourceUrl: string; status: "loaded"; objectUrl: string };

export function useAuthenticatedImage(sourceUrl?: string, attemptId?: string) {
  const [state, setState] = useState<AuthenticatedImageState>({
    sourceUrl: undefined,
    status: "idle",
  });

  useEffect(() => {
    if (!sourceUrl) {
      setState({ sourceUrl, status: "idle" });
      return;
    }

    let cancelled = false;
    let objectUrl: string | undefined;
    setState({ sourceUrl, status: "loading" });

    storageService
      .getBlobFromUrl(sourceUrl, attemptId)
      .then((blob) => {
        if (cancelled) return;

        objectUrl = URL.createObjectURL(blob);
        setState({ sourceUrl, status: "loaded", objectUrl });
      })
      .catch((error: unknown) => {
        if (cancelled) return;

        console.error("Failed to load protected image", error);
        setState({ sourceUrl, status: "error" });
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [sourceUrl, attemptId]);

  if (state.sourceUrl !== sourceUrl) {
    return sourceUrl
      ? ({ sourceUrl, status: "loading" } as const)
      : ({ sourceUrl, status: "idle" } as const);
  }

  return state;
}
