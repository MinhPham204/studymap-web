import { useEffect, useState } from "react";
import { Copy, LockKeyhole } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { ContentLibraryService, type LibraryPreview } from "../../service/content-library.service";
import type { CopyAssetKind } from "./copy-working-copy";
import ContentAssetBody from "./ContentAssetBody";

const labels = { QUIZ: "Quiz", ASSIGNMENT: "Assignment", FLASHCARD: "Flashcard set" };

function isCopyAssetKind(value: string | undefined): value is CopyAssetKind {
  return value === "QUIZ" || value === "ASSIGNMENT" || value === "FLASHCARD";
}

export default function ContentAssetPreviewPage() {
  const { kind: rawKind, assetId = "" } = useParams();
  const navigate = useNavigate();
  const kind = rawKind?.toUpperCase();
  const [asset, setAsset] = useState<LibraryPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    if (!isCopyAssetKind(kind) || !assetId) {
      setError("This content link is not valid.");
      setLoading(false);
      return () => { active = false; };
    }
    if (kind === "QUIZ") {
      const source = "/content-library";
      navigate(`/quizzes/${encodeURIComponent(assetId)}/questions?returnTo=${encodeURIComponent(source)}`, { replace: true });
      return () => { active = false; };
    }
    setLoading(true);
    setError("");
    const load = async () => {
      try {
        const response = await ContentLibraryService.preview(kind, assetId);
        if (!response.result) throw new Error("Preview response was empty.");
        if (active) setAsset(response.result);
      } catch {
        if (active) setError("This content is unavailable or you no longer have permission to view it.");
      } finally { if (active) setLoading(false); }
    };
    void load();
    return () => { active = false; };
  }, [kind, assetId, navigate]);

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-8 text-[var(--foreground)] sm:px-6 lg:px-8">
      {loading ? <div role="status" className="mt-8 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-8 shadow-sm"><p className="animate-pulse text-sm font-medium text-[var(--foreground-muted)]">Loading {labels[isCopyAssetKind(kind) ? kind : "QUIZ"].toLowerCase()} preview…</p></div>
        : error || !asset ? <section role="alert" className="mt-8 rounded-3xl border border-amber-200 bg-amber-50 p-8 text-amber-950"><div className="flex items-start gap-3"><LockKeyhole className="mt-1" size={20}/><div><h1 className="text-xl font-bold">Preview unavailable</h1><p className="mt-2 text-sm leading-6">{error || "The requested content could not be found."}</p></div></div></section>
          : <>
            <ContentAssetBody asset={asset}/>
            <p className="mt-6 flex items-center gap-2 border-t border-[var(--border)] py-4 text-xs font-medium text-[var(--foreground-muted)]"><LockKeyhole aria-hidden="true" size={14}/>Viewing does not change the source content.</p>
            <div className="mt-4 flex flex-wrap justify-end gap-3"><button type="button" onClick={() => navigate("/content-library")} className="rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]">Back</button><button type="button" onClick={() => navigate(kind === "QUIZ" ? `/content-library/copy-quiz/${encodeURIComponent(assetId)}` : `/content-library/copy/${kind}/${encodeURIComponent(assetId)}`)} className="inline-flex items-center gap-2 rounded-xl bg-primary-700 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-primary-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"><Copy aria-hidden="true" size={16}/>Copy to edit</button></div>
          </>}
    </main>
  );
}
