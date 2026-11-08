import { useEffect, useMemo, useRef, useState } from "react";
import CreationDialog from "../../features/learning/knowledge-check/CreationDialog";
import { MaterialsWorkspace } from "../LearningMaterialsPage";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import * as XLSX from "xlsx";
import {
  IoAddOutline,
  IoArrowBackOutline,
  IoArrowDownOutline,
  IoArrowUpOutline,
  IoCloudUploadOutline,
  IoDownloadOutline,
  IoEyeOffOutline,
  IoEyeOutline,
  IoLayersOutline,
  IoPencilOutline,
  IoTrashOutline,
} from "react-icons/io5";
import { LoadingState } from "../../components/Spinner/Spinner";
import FlashcardService from "../../service/flashcard.service";
import { handleLearningAssetImmutable } from "../../features/learning/utils/error-handler";
import { RoadmapService } from "../../service/roadmap.service";
import type { Flashcard, FlashcardAnalytics, FlashcardSet } from "../../types/dto/flashcard";
import type { RoadmapResponse } from "../../types/dto/roadmap.dto";

type PreviewRow = { front: string; back: string; hint: string; valid: boolean; error?: string };

const emptyCard = { frontContent: "", backContent: "", hint: "" };

const escapeCsvCell = (value: string) => `"${value.replaceAll('"', '""')}"`;

const toLocalDateKey = (value?: string | null) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const toTimestamp = (value?: string | null) => {
  if (!value) return 0;
  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
};

const downloadCsv = (fileName: string, rows: Array<{ Front: string; Back: string; Hint: string }>) => {
  const csv = [
    "Front,Back,Hint",
    ...rows.map((row) => [row.Front, row.Back, row.Hint].map(escapeCsvCell).join(",")),
  ].join("\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
};

export default function TeacherFlashcardsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [roadmaps, setRoadmaps] = useState<RoadmapResponse[]>([]);
  const [roadmapId, setRoadmapId] = useState(searchParams.get("roadmapId") ?? "");
  const [createdDateFilter, setCreatedDateFilter] = useState(searchParams.get("createdDate") ?? "");
  const [sets, setSets] = useState<FlashcardSet[]>([]);
  const [selectedSet, setSelectedSet] = useState<FlashcardSet | null>(null);
  const [analytics, setAnalytics] = useState<FlashcardAnalytics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [showSetForm, setShowSetForm] = useState(false);
  const [creationMode, setCreationMode] = useState<"manual" | "ai">("manual");
  const [aiActive, setAiActive] = useState(false);
  const [aiInitialView, setAiInitialView] = useState<"create" | "library">("create");
  const [editingSetDetails, setEditingSetDetails] = useState(false);
  const [setForm, setSetForm] = useState({ title: "", description: "" });
  const [cardForm, setCardForm] = useState(emptyCard);
  const [editingCard, setEditingCard] = useState<Flashcard | null>(null);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importRows, setImportRows] = useState<PreviewRow[]>([]);
  const [replaceCards, setReplaceCards] = useState(false);

  const loadRoadmaps = async () => {
    const response = await RoadmapService.getMyRoadmap({ page: 1, size: 100 });
    const items = response.result?.data ?? [];
    setRoadmaps(items);
    if (!roadmapId && items[0]?.id) setRoadmapId(items[0].id);
  };

  const loadSets = async (nextRoadmapId = roadmapId, selectedId?: string) => {
    if (!nextRoadmapId) {
      setSets([]);
      setSelectedSet(null);
      return;
    }
    const response = await FlashcardService.getTeacherSets(nextRoadmapId);
    const items = response.result ?? [];
    setSets(items);
    const requestedSetId = selectedId ?? searchParams.get("setId");
    setSelectedSet((current) => items.find((item) => item.id === requestedSetId)
      ?? items.find((item) => item.id === current?.id) ?? items[0] ?? null);
  };

  useEffect(() => {
    const boot = async () => {
      try {
        setIsLoading(true);
        await loadRoadmaps();
      } catch {
        toast.error("Unable to load your roadmaps.");
      } finally {
        setIsLoading(false);
      }
    };
    void boot();
  }, []);

  useEffect(() => {
    setRoadmapId(searchParams.get("roadmapId") ?? "");
    setCreatedDateFilter(searchParams.get("createdDate") ?? "");
  }, [searchParams]);

  const filteredSets = useMemo(() => {
    const roadmapMatch = roadmapId ? (set: FlashcardSet) => set.roadmapId === roadmapId : () => true;
    const createdMatch = createdDateFilter ? (set: FlashcardSet) => toLocalDateKey(set.createdAt) === createdDateFilter : () => true;
    return [...sets]
      .filter((set) => roadmapMatch(set) && createdMatch(set))
      .sort((left, right) => toTimestamp(right.createdAt) - toTimestamp(left.createdAt));
  }, [createdDateFilter, roadmapId, sets]);

  useEffect(() => {
    const nextParams = new URLSearchParams(searchParams);
    if (roadmapId) nextParams.set("roadmapId", roadmapId);
    else nextParams.delete("roadmapId");
    if (createdDateFilter) nextParams.set("createdDate", createdDateFilter);
    else nextParams.delete("createdDate");
    setSearchParams(nextParams, { replace: true });
    void loadSets(roadmapId).catch(() => toast.error("Unable to load flashcard sets."));
  }, [createdDateFilter, roadmapId, setSearchParams]);

  useEffect(() => {
    if (!selectedSet) {
      setAnalytics(null);
      return;
    }
    void FlashcardService.getAnalytics(selectedSet.id)
      .then((response) => setAnalytics(response.result ?? null))
      .catch(() => setAnalytics(null));
  }, [selectedSet?.id]);

  const stats = useMemo(() => ({
    total: sets.length,
    published: sets.filter((set) => set.visible).length,
    cards: sets.reduce((sum, set) => sum + set.cardCount, 0),
  }), [sets]);

  const resetSetForm = () => {
    setSetForm({ title: "", description: "" });
    setShowSetForm(false);
    setCreationMode("manual"); setAiActive(false); setAiInitialView("create");
  };
  const closeSetForm = () => {
    if (isSaving || (aiActive && !window.confirm("There are unsaved changes or an operation in progress. Close this dialog?"))) return;
    resetSetForm();
  };

  const createSet = async () => {
    if (!setForm.title.trim() || !roadmapId) return;
    try {
      setIsSaving(true);
      const response = await FlashcardService.createSet({
        title: setForm.title.trim(),
        description: setForm.description.trim() || undefined,
        roadmapId,
        visible: false,
      });
      await loadSets();
      if (response.result) setSelectedSet(response.result);
      resetSetForm();
      toast.success("Flashcard set created.");
    } catch {
      toast.error("Unable to create the flashcard set.");
    } finally {
      setIsSaving(false);
    }
  };

  const saveCard = async () => {
    if (!selectedSet || !cardForm.frontContent.trim() || !cardForm.backContent.trim()) return;
    try {
      setIsSaving(true);
      const response = editingCard
        ? await FlashcardService.updateCard(selectedSet.id, editingCard.id, cardForm)
        : await FlashcardService.addCard(selectedSet.id, cardForm);
      if (response.result) {
        setSelectedSet(response.result);
        setSets((items) => items.map((item) => item.id === response.result?.id ? response.result : item));
      }
      setCardForm(emptyCard);
      setEditingCard(null);
    } catch (error) {
      if (handleLearningAssetImmutable(error)) return;
      toast.error("Unable to save the card. Unpublish the set before editing it.");
    } finally {
      setIsSaving(false);
    }
  };

  const removeCard = async (cardId: string) => {
    if (!selectedSet) return;
    try {
      const response = await FlashcardService.deleteCard(selectedSet.id, cardId);
      if (response.result) {
        setSelectedSet(response.result);
        setSets((items) => items.map((item) => item.id === response.result?.id ? response.result : item));
      }
    } catch (error) {
      if (handleLearningAssetImmutable(error)) return;
      toast.error("Unable to delete a card from a published set.");
    }
  };

  const moveCard = async (cardId: string, direction: -1 | 1) => {
    if (!selectedSet) return;
    const index = selectedSet.cards.findIndex((card) => card.id === cardId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= selectedSet.cards.length) return;
    const reordered = [...selectedSet.cards];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    try {
      const response = await FlashcardService.reorderCards(selectedSet.id, reordered.map((card) => card.id));
      if (response.result) setSelectedSet(response.result);
    } catch (error) {
      if (handleLearningAssetImmutable(error)) return;
      toast.error("Unable to reorder cards while the set is published.");
    }
  };

  const togglePublish = async () => {
    if (!selectedSet) return;
    try {
      const response = await FlashcardService.setVisibility(selectedSet.id, !selectedSet.visible);
      if (response.result) {
        setSelectedSet(response.result);
        setSets((items) => items.map((item) => item.id === response.result?.id ? response.result : item));
      }
      toast.success(selectedSet.visible ? "Flashcard set unpublished." : "Flashcard set published to students.");
    } catch (error) {
      if (handleLearningAssetImmutable(error)) return;
      toast.error("Add at least one card before publishing this set.");
    }
  };

  const deleteSet = async () => {
    if (!selectedSet || !window.confirm(`Delete “${selectedSet.title}”?`)) return;
    try {
      await FlashcardService.deleteSet(selectedSet.id);
    } catch (error) {
      if (!handleLearningAssetImmutable(error)) toast.error("Unable to delete the flashcard set.");
      return;
    }
    setSelectedSet(null);
    await loadSets();
  };

  const beginEditSet = () => {
    if (!selectedSet) return;
    setSetForm({
      title: selectedSet.title,
      description: selectedSet.description ?? "",
    });
    setEditingSetDetails(true);
  };

  const saveSetDetails = async () => {
    if (!selectedSet || !setForm.title.trim()) return;
    try {
      setIsSaving(true);
      const response = await FlashcardService.updateSet(selectedSet.id, {
        title: setForm.title.trim(),
        description: setForm.description.trim(),
      });
      if (response.result) {
        setSelectedSet(response.result);
        setSets((items) => items.map((item) => item.id === response.result?.id ? response.result : item));
      }
      setEditingSetDetails(false);
      setSetForm({ title: "", description: "" });
      toast.success("Flashcard set updated.");
    } catch (error) {
      if (handleLearningAssetImmutable(error)) return;
      toast.error("Unable to update the flashcard set.");
    } finally {
      setIsSaving(false);
    }
  };

  const parsePreview = async (file: File) => {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" }).slice(0, 500);
    setImportRows(rows.map((row) => {
      const front = String(row.Front ?? row.front ?? "").trim();
      const back = String(row.Back ?? row.back ?? "").trim();
      const hint = String(row.Hint ?? row.hint ?? "").trim();
      return { front, back, hint, valid: Boolean(front && back), error: front && back ? undefined : "Front and Back are required" };
    }));
    setImportFile(file);
  };

  const downloadTemplate = () => {
    downloadCsv("flashcard-template.csv", [
      { Front: "What does HTTP stand for?", Back: "Hypertext Transfer Protocol", Hint: "A web protocol" },
    ]);
  };

  const exportCurrentSet = () => {
    if (!selectedSet || selectedSet.cards.length === 0) return;
    const safeTitle = selectedSet.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    downloadCsv(`${safeTitle || "flashcard-set"}.csv`, selectedSet.cards.map((card) => ({
      Front: card.frontContent,
      Back: card.backContent,
      Hint: card.hint ?? "",
    })));
  };

  const confirmImport = async () => {
    if (!selectedSet || !importFile || !importRows.some((row) => row.valid)) return;
    try {
      setIsSaving(true);
      const response = await FlashcardService.importCards(selectedSet.id, importFile, replaceCards);
      if (response.result?.flashcardSet) {
        setSelectedSet(response.result.flashcardSet);
        setSets((items) => items.map((item) => item.id === response.result?.flashcardSet.id
          ? response.result.flashcardSet : item));
      }
      toast.success(`Imported ${response.result?.importedCount ?? 0} cards.`);
      setImportFile(null);
      setImportRows([]);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (error) {
      if (handleLearningAssetImmutable(error)) return;
      toast.error("Unable to import this file. Check the template and publication status.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) return <LoadingState fullScreen label="Loading flashcards..." />;

  return (
    <main className="min-h-dvh bg-stone-50 text-stone-900">
      <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex flex-col gap-4 border-b border-stone-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <button onClick={() => navigate("/dashboard")} className="mb-4 inline-flex items-center gap-2 text-sm text-stone-600 hover:text-stone-950">
              <IoArrowBackOutline /> Back to dashboard
            </button>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">Teacher workspace</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Flashcards</h1>
            <p className="mt-2 max-w-2xl text-sm text-stone-600">Create sets, import learning content, and monitor student recall.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select value={roadmapId} onChange={(event) => setRoadmapId(event.target.value)} className="min-w-56 rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-600">
              <option value="">Select a roadmap</option>
              {roadmaps.map((roadmap) => <option key={roadmap.id} value={roadmap.id}>{roadmap.name}</option>)}
            </select>
            <label className="min-w-48">
              <span className="mb-1 block text-xs font-medium text-stone-500">Created on</span>
              <input
                type="date"
                value={createdDateFilter}
                onChange={(event) => setCreatedDateFilter(event.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-600"
              />
            </label>
            <button disabled={!roadmapId} onClick={() => { setCreationMode("ai"); setAiInitialView("library"); setShowSetForm(true); }} className="rounded-xl border border-[var(--border)] px-4 py-2.5 text-sm font-semibold disabled:opacity-40">AI drafts</button>
            <button disabled={!roadmapId} onClick={() => { setAiInitialView("create"); setShowSetForm(true); }} className="inline-flex items-center gap-2 rounded-xl bg-stone-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-stone-800 disabled:opacity-40">
              <IoAddOutline /> Create set
            </button>
          </div>
        </header>

        <section className="grid gap-px border border-stone-200 bg-stone-200 sm:grid-cols-3">
          {[{ label: "Sets", value: stats.total }, { label: "Published", value: stats.published }, { label: "Total cards", value: stats.cards }].map((item) => (
            <div key={item.label} className="bg-white px-5 py-4"><p className="text-xs text-stone-500">{item.label}</p><p className="mt-1 text-2xl font-semibold">{item.value}</p></div>
          ))}
        </section>

        {showSetForm && (
          <CreationDialog title="Create flashcard set" onClose={closeSetForm} wide={creationMode === "ai"}>
          <section className="p-5">
            <header className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">Create flashcard set</h2><button type="button" aria-label="Close" onClick={closeSetForm}>✕</button></header>
            <fieldset disabled={isSaving} className="mb-4 flex gap-4"><legend className="mb-2 text-sm">Set creation method</legend>{([['manual', 'Manual'], ['ai', 'AI-assisted']] as const).map(([value, label]) => <label key={value} className="flex gap-2"><input type="radio" name="flashcard-creation-mode" checked={creationMode === value} onChange={() => {
              if (aiActive && !window.confirm("There are unsaved changes or an operation in progress. Switch creation method?")) return;
              setAiActive(false); setCreationMode(value);
            }} />{label}</label>)}</fieldset>
            {creationMode === "ai" ? <MaterialsWorkspace embedded kind="FLASHCARD" initialRoadmapId={roadmapId} onActivityChange={setAiActive} initialView={aiInitialView} onDone={closeSetForm} onPublished={publication => {
              resetSetForm(); setRoadmapId(publication.source.roadmapId);
              void loadSets(publication.source.roadmapId, publication.flashcardSetId ?? undefined).catch(() => toast.error("Published successfully, but the list could not refresh. Please reload Flashcards."));
            }} /> : <>
            <div className="grid gap-4 lg:grid-cols-2">
              <label className="text-sm font-medium">Set title<input autoFocus value={setForm.title} onChange={(e) => setSetForm({ ...setForm, title: e.target.value })} className="mt-2 w-full rounded-lg border border-stone-300 px-3 py-2.5 outline-none focus:border-blue-600" /></label>
              <label className="text-sm font-medium">Description<input value={setForm.description} onChange={(e) => setSetForm({ ...setForm, description: e.target.value })} className="mt-2 w-full rounded-lg border border-stone-300 px-3 py-2.5 outline-none focus:border-blue-600" /></label>
            </div>
            <div className="mt-4 flex justify-end gap-2"><button onClick={resetSetForm} className="rounded-lg border border-stone-300 px-4 py-2 text-sm">Cancel</button><button disabled={isSaving || !setForm.title.trim()} onClick={createSet} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">Create set</button></div>
            </>}
          </section>
          </CreationDialog>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <aside className="border border-stone-200 bg-white">
            <div className="border-b border-stone-200 px-4 py-3 text-sm font-semibold">Flashcard sets</div>
            {filteredSets.length === 0 ? <p className="px-4 py-10 text-center text-sm text-stone-500">No flashcard sets match this filter yet.</p> : filteredSets.map((set) => (
              <button key={set.id} onClick={() => setSelectedSet(set)} className={`w-full border-b border-stone-100 px-4 py-4 text-left ${selectedSet?.id === set.id ? "bg-blue-50" : "hover:bg-stone-50"}`}>
                <div className="flex items-start justify-between gap-3"><p className="font-medium">{set.title}</p><span className={`mt-1 h-2 w-2 rounded-full ${set.visible ? "bg-blue-600" : "bg-stone-300"}`} /></div>
                <p className="mt-1 text-xs text-stone-500">{set.cardCount} cards · {set.visible ? "Published" : "Draft"} · {toLocalDateKey(set.createdAt) || "No date"}</p>
              </button>
            ))}
          </aside>

          <section className="min-w-0">
            {!selectedSet ? (
              <div className="flex min-h-96 flex-col items-center justify-center border border-dashed border-stone-300 bg-white p-8 text-center"><IoLayersOutline className="text-4xl text-stone-400" /><h2 className="mt-4 text-lg font-semibold">Select or create a flashcard set</h2></div>
            ) : (
              <div className="space-y-5">
                <div className="border border-stone-200 bg-white p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div><div className="flex items-center gap-2"><h2 className="text-2xl font-semibold">{selectedSet.title}</h2><span className={`rounded-full px-2.5 py-1 text-xs ${selectedSet.visible ? "bg-blue-100 text-blue-800" : "bg-stone-100 text-stone-600"}`}>{selectedSet.visible ? "Published" : "Draft"}</span></div><p className="mt-2 text-sm text-stone-600">{selectedSet.description || "No description yet."}</p></div>
                    <div className="flex flex-wrap gap-2"><button onClick={exportCurrentSet} disabled={selectedSet.cards.length === 0} className="inline-flex items-center gap-2 rounded-lg border border-stone-300 px-3 py-2 text-sm disabled:opacity-40"><IoDownloadOutline /> Export CSV</button><button disabled={!!selectedSet.knowledgeCheckPublicationId} onClick={beginEditSet} className="inline-flex items-center gap-2 rounded-lg border border-stone-300 px-3 py-2 text-sm"><IoPencilOutline /> Edit</button><button onClick={togglePublish} className="inline-flex items-center gap-2 rounded-lg border border-stone-300 px-3 py-2 text-sm">{selectedSet.visible ? <IoEyeOffOutline /> : <IoEyeOutline />}{selectedSet.visible ? "Unpublish" : "Publish"}</button><button disabled={!!selectedSet.knowledgeCheckPublicationId} onClick={deleteSet} className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm text-red-700"><IoTrashOutline /> Delete</button></div>
                  </div>
                  {selectedSet.knowledgeCheckPublicationId && <p className="mt-3 text-sm">Published AI snapshot. Review the saved AI draft and publish a new copy to change its content.</p>}{editingSetDetails && <div className="mt-5 border-t border-stone-200 pt-5"><div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-medium text-stone-600">Set title<input value={setForm.title} onChange={(e) => setSetForm({ ...setForm, title: e.target.value })} className="mt-1.5 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm" /></label><label className="text-xs font-medium text-stone-600">Description<input value={setForm.description} onChange={(e) => setSetForm({ ...setForm, description: e.target.value })} className="mt-1.5 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm" /></label></div><div className="mt-3 flex justify-end gap-2"><button onClick={() => setEditingSetDetails(false)} className="rounded-lg border border-stone-300 px-3 py-2 text-sm">Cancel</button><button disabled={isSaving || !setForm.title.trim()} onClick={saveSetDetails} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">Save details</button></div></div>}
                  {analytics && <div className="mt-5 grid gap-px border border-stone-200 bg-stone-200 sm:grid-cols-4">{[{ label: "Students", value: analytics.uniqueStudents }, { label: "Completed sessions", value: analytics.completedSessions }, { label: "Ratings", value: analytics.totalRatings }, { label: "Remembered", value: `${analytics.rememberedRate}%` }].map((item) => <div key={item.label} className="bg-stone-50 p-3"><p className="text-xs text-stone-500">{item.label}</p><p className="mt-1 font-semibold">{item.value}</p></div>)}</div>}
                </div>

                <div className="border border-stone-200 bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold">Import cards</h3><p className="mt-1 text-xs text-stone-500">CSV or Excel, up to 500 rows and 5 MB.</p></div><div className="flex flex-wrap gap-2"><a href="/seeds/computer-science-flashcards-20.csv" download className="inline-flex items-center gap-2 rounded-lg border border-stone-300 px-3 py-2 text-sm"><IoDownloadOutline /> 20-card sample</a><button onClick={downloadTemplate} className="inline-flex items-center gap-2 rounded-lg border border-stone-300 px-3 py-2 text-sm"><IoDownloadOutline /> CSV template</button><button disabled={selectedSet.visible || !!selectedSet.knowledgeCheckPublicationId} onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-2 rounded-lg border border-blue-200 px-3 py-2 text-sm text-blue-800 disabled:opacity-40"><IoCloudUploadOutline /> Choose file</button><input ref={fileInputRef} hidden type="file" accept=".xlsx,.xls,.csv" onChange={(e) => e.target.files?.[0] && void parsePreview(e.target.files[0])} /></div></div>
                  {importFile && <div className="mt-4"><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm font-medium">{importFile.name} · {importRows.filter((row) => row.valid).length} valid rows</p><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={replaceCards} onChange={(e) => setReplaceCards(e.target.checked)} /> Replace existing cards</label></div><div className="mt-3 max-h-56 overflow-auto border border-stone-200"><table className="w-full text-left text-sm"><thead className="sticky top-0 bg-stone-100"><tr><th className="p-2">Front</th><th className="p-2">Back</th><th className="p-2">Status</th></tr></thead><tbody>{importRows.slice(0, 30).map((row, index) => <tr key={index} className="border-t border-stone-100"><td className="p-2">{row.front || "-"}</td><td className="p-2">{row.back || "-"}</td><td className={`p-2 text-xs ${row.valid ? "text-blue-700" : "text-red-600"}`}>{row.valid ? "Valid" : row.error}</td></tr>)}</tbody></table></div><div className="mt-3 flex justify-end"><button disabled={isSaving || !importRows.some((row) => row.valid)} onClick={confirmImport} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">Confirm import</button></div></div>}
                </div>

                <div className="border border-stone-200 bg-white p-5">
                  <h3 className="font-semibold">{editingCard ? "Edit card" : "Add a new card"}</h3>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2"><textarea rows={3} placeholder="Front" value={cardForm.frontContent} onChange={(e) => setCardForm({ ...cardForm, frontContent: e.target.value })} className="rounded-lg border border-stone-300 p-3 text-sm outline-none focus:border-blue-600" /><textarea rows={3} placeholder="Back" value={cardForm.backContent} onChange={(e) => setCardForm({ ...cardForm, backContent: e.target.value })} className="rounded-lg border border-stone-300 p-3 text-sm outline-none focus:border-blue-600" /><input placeholder="Optional hint" value={cardForm.hint} onChange={(e) => setCardForm({ ...cardForm, hint: e.target.value })} className="rounded-lg border border-stone-300 px-3 py-2 text-sm sm:col-span-2" /></div>
                  <div className="mt-3 flex justify-end gap-2">{editingCard && <button onClick={() => { setEditingCard(null); setCardForm(emptyCard); }} className="rounded-lg border border-stone-300 px-3 py-2 text-sm">Cancel edit</button>}<button disabled={(selectedSet.visible || !!selectedSet.knowledgeCheckPublicationId) || isSaving || !cardForm.frontContent.trim() || !cardForm.backContent.trim()} onClick={saveCard} className="rounded-lg bg-stone-950 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">{editingCard ? "Save changes" : "Add card"}</button></div>
                </div>

                <div className="divide-y divide-stone-200 border border-stone-200 bg-white">
                  {selectedSet.cards.length === 0 ? <p className="p-10 text-center text-sm text-stone-500">No cards yet. Add them manually or import a file.</p> : selectedSet.cards.map((card, index) => <article key={card.id} className="grid gap-3 p-4 sm:grid-cols-[42px_1fr_1fr_auto] sm:items-center"><span className="text-sm font-semibold text-stone-400">{index + 1}</span><div><p className="text-xs text-stone-400">Front</p><p className="mt-1 whitespace-pre-wrap text-sm">{card.frontContent}</p></div><div><p className="text-xs text-stone-400">Back</p><p className="mt-1 whitespace-pre-wrap text-sm">{card.backContent}</p>{card.hint && <p className="mt-1 text-xs text-stone-500">Hint: {card.hint}</p>}</div><div className="flex gap-1"><button disabled={index === 0 || selectedSet.visible || !!selectedSet.knowledgeCheckPublicationId} onClick={() => moveCard(card.id, -1)} className="p-2 text-stone-500 disabled:opacity-20" aria-label="Move up"><IoArrowUpOutline /></button><button disabled={index === selectedSet.cards.length - 1 || selectedSet.visible || !!selectedSet.knowledgeCheckPublicationId} onClick={() => moveCard(card.id, 1)} className="p-2 text-stone-500 disabled:opacity-20" aria-label="Move down"><IoArrowDownOutline /></button><button disabled={selectedSet.visible || !!selectedSet.knowledgeCheckPublicationId} onClick={() => { setEditingCard(card); setCardForm({ frontContent: card.frontContent, backContent: card.backContent, hint: card.hint ?? "" }); }} className="p-2 text-blue-700 disabled:opacity-20" aria-label="Edit"><IoPencilOutline /></button><button disabled={selectedSet.visible || !!selectedSet.knowledgeCheckPublicationId} onClick={() => void removeCard(card.id)} className="p-2 text-red-600 disabled:opacity-20" aria-label="Delete"><IoTrashOutline /></button></div></article>)}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
