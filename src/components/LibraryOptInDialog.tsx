import { useEffect } from "react";

type Props = {
  title: string;
  destination: string;
  saving?: boolean;
  error?: string;
  onChoose: (saveToLibrary: boolean) => void;
};

export default function LibraryOptInDialog({ title, destination, saving = false, error = "", onChoose }: Props) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) onChoose(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onChoose, saving]);

  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-ink-950/45 p-4 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onChoose(false); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="library-opt-in-title" className="class-modal-origin-scale w-full max-w-md overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-2xl">
      <div className="h-1.5 bg-gradient-to-r from-primary-500 via-primary-600 to-sky-400" />
      <div className="p-5 sm:p-6">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary-700">Reuse this activity</p>
        <h2 id="library-opt-in-title" className="mt-1 text-lg font-bold text-ink-900">Add it to your library?</h2>
        <p className="mt-2 break-words text-sm leading-6 text-ink-600"><strong className="text-ink-800">{title}</strong> is saved at {destination}. Adding it to your library lets you attach the same activity elsewhere. Its current attachment and learner evidence stay as they are.</p>
        {error && <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => onChoose(false)} disabled={saving} className="rounded-lg border border-ink-300 bg-white px-4 py-2.5 text-sm font-semibold text-ink-700 transition hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-50">Keep only here</button>
          <button type="button" onClick={() => onChoose(true)} disabled={saving} className="rounded-lg bg-primary-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-800 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">{saving ? "Saving…" : "Add to library"}</button>
        </div>
      </div>
    </section>
  </div>;
}
