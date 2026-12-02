import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useBlocker, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Layers3, Plus, Save, Trash2 } from "lucide-react";
import { RoadmapService } from "../../service/roadmap.service";
import { ContentLibraryService } from "../../service/content-library.service";
import { type DraftCard, validateDraftCards } from "./new-roadmap-flashcard.validation";

type PendingFlashcard = { context: "LIBRARY" | "ROADMAP_EDITOR"; roadmapId?: string; roadmapName?: string; title: string; description: string; sourceTitle?: string; initialCards?: DraftCard[] };
const freshCard = (): DraftCard => ({ frontContent: "", backContent: "", hint: "" });

export default function NewRoadmapFlashcardSetPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const pending = (location.state as { pendingRoadmapFlashcard?: PendingFlashcard } | null)?.pendingRoadmapFlashcard;
  const [title, setTitle] = useState(pending?.title ?? "");
  const [description, setDescription] = useState(pending?.description ?? "");
  const [cards, setCards] = useState<DraftCard[]>(() => pending?.initialCards?.length ? pending.initialCards : [freshCard()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const exitPrompted = useRef(false);
  const [savedAsset, setSavedAsset] = useState<{ id: string; createdAt?: string | null } | null>(null);
  const requestId = useRef(crypto.randomUUID());
  const attemptedPayload = useRef("");
  const validCards = validateDraftCards(cards) && cards.some((card) => card.frontContent.trim() && card.backContent.trim());
  const dirty = Boolean(!savedAsset && pending);
  const backTarget = useMemo(() => pending?.context === "ROADMAP_EDITOR" && pending.roadmapId
    ? `/roadmap/edt/${encodeURIComponent(pending.roadmapId)}` : "/content-library", [pending]);
  const blocker = useBlocker(() => dirty);

  useEffect(() => {
    if (blocker.state !== "blocked") { exitPrompted.current = false; return; }
    if (exitPrompted.current) return;
    exitPrompted.current = true;
    if (window.confirm("Discard this unsaved flashcard set? Nothing has been added to your library or roadmap.")) blocker.proceed();
    else blocker.reset();
  }, [blocker]);

  useEffect(() => {
    if (!dirty) return;
    const warnOnExit = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warnOnExit);
    return () => window.removeEventListener("beforeunload", warnOnExit);
  }, [dirty]);
  const goBack = () => {
    navigate(backTarget);
  };

  if (!pending || (pending.context === "ROADMAP_EDITOR" && !pending.roadmapId)) return <main className="mx-auto max-w-3xl px-4 py-12"><section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-sm"><h1 className="text-2xl font-bold text-[var(--foreground)]">No flashcard draft to edit</h1><p className="mt-2 text-sm text-[var(--foreground-muted)]">Start from Content Library or Roadmap Kit so this set has a destination.</p><button type="button" onClick={() => navigate("/content-library")} className="mt-5 rounded-xl bg-primary-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-primary-800">Open Content Library</button></section></main>;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (savedAsset || saving) return;
    if (!title.trim()) { setError("Enter a title for this set."); return; }
    if (!validCards) { setError("Complete both sides of each card you started, then save at least one complete card."); return; }
    setSaving(true); setError("");
    try {
      const initialCards = cards.filter((card) => card.frontContent.trim() && card.backContent.trim()).map((card) => ({
        frontContent: card.frontContent.trim(), backContent: card.backContent.trim(), hint: card.hint.trim() || undefined,
      }));
      const flashcard = { title: title.trim(), description: description.trim() || undefined, visible: false };
      const fingerprint = JSON.stringify({ flashcard, initialCards });
      if (attemptedPayload.current && attemptedPayload.current !== fingerprint) requestId.current = crypto.randomUUID();
      attemptedPayload.current = fingerprint;
      let assetId: string | undefined;
      let createdAt: string | null | undefined;
      if (pending.roadmapId) {
        const created = (await RoadmapService.createAndAttachDraftActivity(pending.roadmapId, {
          requestId: requestId.current, assetType: "FLASHCARD", scope: "ROADMAP", flashcard, initialCards,
        })).result;
        assetId = created?.assetId;
        createdAt = created?.createdAt;
      } else {
        assetId = (await ContentLibraryService.create({ type: "FLASHCARD", title: flashcard.title, description: flashcard.description, initialCards })).result?.id;
      }
      if (!assetId) throw new Error("The created set was not returned.");
      setSavedAsset({ id: assetId, createdAt });
    } catch {
      setError("We couldn't save this set. Your cards are still here; check the details and try again.");
    } finally { setSaving(false); }
  };

  const updateCard = (index: number, key: keyof DraftCard, value: string) => setCards((current) => current.map((card, cardIndex) => cardIndex === index ? { ...card, [key]: value } : card));
  return <main className="min-h-dvh bg-[var(--background)] px-4 py-8 text-[var(--foreground)] sm:px-6 lg:py-12"><div className="mx-auto max-w-4xl">
    <button type="button" onClick={savedAsset ? () => navigate(backTarget, { replace: true, state: pending.context === "LIBRARY" ? { libraryAssetCreated: true, kind: "FLASHCARD", createdAssetId: savedAsset.id } : { roadmapActivityCreated: true, assetType: "FLASHCARD", assetId: savedAsset.id } }) : goBack} className="group inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[var(--foreground)] transition hover:bg-[var(--surface-muted)] hover:text-primary-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600"><ArrowLeft size={16} className="transition-transform group-hover:-translate-x-0.5"/>{savedAsset ? `Back to ${pending.context === "LIBRARY" ? "library" : "roadmap"}` : "Back"}</button>
    <section className="mt-4 overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
    <header className="border-b border-[var(--border)] bg-gradient-to-br from-primary-50 via-[var(--surface)] to-accent-50 px-6 py-7 sm:px-8"><p className="text-xs font-bold uppercase tracking-[0.16em] text-primary-700">{pending.context === "LIBRARY" ? "Content Library" : "Roadmap Kit"} · Flashcards</p><div className="mt-2 flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-100 text-primary-800"><Layers3 size={21}/></span><div><h1 className="text-2xl font-bold text-[var(--foreground)] sm:text-3xl">Build one flashcard set</h1><p className="mt-1 text-sm text-[var(--foreground-muted)]">{savedAsset ? "Saved set" : "Unsaved draft"}{pending.roadmapId ? ` · ${pending.roadmapName || "Selected roadmap"}` : " · Content Library"}</p></div></div><p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--foreground-muted)]">{pending.sourceTitle ? `Generated from ${pending.sourceTitle}. Review and edit the cards before saving.` : pending.roadmapId ? "The set and its first cards are saved together and attached to this roadmap when you choose Save." : "The set and its first cards are saved together to your Content Library."}</p></header>
      <form onSubmit={save} className="space-y-6 p-6 sm:p-8">
        {error && <p role="alert" className="rounded-xl border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">{error}</p>}
        <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-semibold text-[var(--foreground)]">Set title<input disabled={Boolean(savedAsset)} required maxLength={255} value={title} onChange={(event) => setTitle(event.target.value)} className="mt-2 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-3 outline-none transition hover:border-primary-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-100 disabled:opacity-70"/></label><label className="block text-sm font-semibold text-[var(--foreground)]">Description <span className="font-normal text-[var(--foreground-muted)]">(optional)</span><input disabled={Boolean(savedAsset)} maxLength={2000} value={description} onChange={(event) => setDescription(event.target.value)} className="mt-2 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-3 outline-none transition hover:border-primary-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-100 disabled:opacity-70"/></label></div>
        <section aria-labelledby="cards-heading" className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="cards-heading" className="text-lg font-bold text-[var(--foreground)]">Cards <span className="text-sm font-medium text-[var(--foreground-muted)]">({cards.length})</span></h2><p className="mt-1 text-sm text-[var(--foreground-muted)]">Each saved card needs a front and a back.</p>{!savedAsset && !validCards && <p className="mt-1 text-xs font-medium text-warning-700">Add at least one complete card. If you started a card, fill both sides or remove it.</p>}</div>{!savedAsset && <button type="button" onClick={() => setCards((current) => [...current, freshCard()])} className="inline-flex items-center gap-2 rounded-xl border border-primary-200 bg-primary-50 px-3 py-2 text-sm font-semibold text-primary-800 transition hover:border-primary-300 hover:bg-primary-100"><Plus size={16}/>Add card</button>}</div>
          {cards.map((card, index) => <article key={index} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm transition hover:border-primary-200 hover:shadow-md sm:p-5"><div className="mb-3 flex items-center justify-between"><h3 className="font-semibold text-[var(--foreground)]">Card {index + 1}</h3>{!savedAsset && cards.length > 1 && <button type="button" aria-label={`Remove card ${index + 1}`} onClick={() => setCards((current) => current.filter((_, cardIndex) => cardIndex !== index))} className="rounded-lg p-2 text-[var(--foreground-muted)] transition hover:bg-danger-50 hover:text-danger-700"><Trash2 size={16}/></button>}</div><div className="grid gap-3 md:grid-cols-2"><label className="text-sm font-semibold text-[var(--foreground)]">Front<textarea disabled={Boolean(savedAsset)} rows={3} maxLength={4000} value={card.frontContent} onChange={(event) => updateCard(index, "frontContent", event.target.value)} placeholder="Term, question or prompt" className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-3 font-normal outline-none transition hover:border-primary-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-100 disabled:opacity-70"/></label><label className="text-sm font-semibold text-[var(--foreground)]">Back<textarea disabled={Boolean(savedAsset)} rows={3} maxLength={4000} value={card.backContent} onChange={(event) => updateCard(index, "backContent", event.target.value)} placeholder="Definition or answer" className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-3 font-normal outline-none transition hover:border-primary-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-100 disabled:opacity-70"/></label><label className="text-xs font-semibold text-[var(--foreground-muted)] md:col-span-2">Hint <span className="font-normal">(optional)</span><input disabled={Boolean(savedAsset)} maxLength={1000} value={card.hint} onChange={(event) => updateCard(index, "hint", event.target.value)} className="mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm font-normal outline-none transition hover:border-primary-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-100 disabled:opacity-70"/></label></div></article>)}
        </section>
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-5"><span className="text-xs text-[var(--foreground-muted)]">{savedAsset ? `Created on ${savedAsset.createdAt ? new Date(savedAsset.createdAt).toLocaleString() : "time unavailable"}` : "Chưa lưu · no set or cards exist yet"}</span>{!savedAsset && <button type="submit" disabled={saving || !title.trim() || !validCards} className="inline-flex items-center gap-2 rounded-xl bg-primary-700 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-primary-800 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0">{saving ? "Saving…" : <><Save size={16}/>Save set and cards</>}</button>}</footer>
      </form>
    </section>
  </div></main>;
}
