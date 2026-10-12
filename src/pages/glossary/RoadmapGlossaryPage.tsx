import { yupResolver } from "@hookform/resolvers/yup";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { FaBookOpen, FaRegEdit } from "react-icons/fa";
import { IoArrowBackOutline, IoCloudUploadOutline, IoDownloadOutline, IoSearchOutline, IoTrashOutline } from "react-icons/io5";
import { toast } from "react-toastify";
import { useNavigate, useParams } from "react-router-dom";
import * as XLSX from "xlsx";
import * as yup from "yup";
import { LoadingState } from "../../components/Spinner/Spinner";
import GlossaryService from "../../service/glossary.service";
import { RoadmapService } from "../../service/roadmap.service";
import type { GlossaryEntryApiItem, GlossaryEntryFormData } from "../../types/dto/glossary.dto";
import type { RoadmapResponse } from "../../types/dto/roadmap.dto";

const LETTERS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", "#"] as const;
const CSV_HEADERS = ["term", "definition"] as const;

const glossarySchema = yup.object({
  term: yup
    .string()
    .transform((value) => value?.trim() ?? "")
    .required("Term is required")
    .max(120, "Term cannot exceed 120 characters"),
  definition: yup
    .string()
    .transform((value) => value?.trim() ?? "")
    .required("Definition is required")
    .max(4000, "Definition cannot exceed 4,000 characters"),
});

type GlossaryFormValues = yup.InferType<typeof glossarySchema>;

const normalizeSearchText = (value: string) =>
  value
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

const getLetterKey = (value: string) => {
  const normalized = normalizeSearchText(value);
  const first = normalized.replace(/[^a-z0-9]/g, "").charAt(0).toUpperCase();
  return /^[A-Z]$/.test(first) ? first : "#";
};

const sortEntries = (items: GlossaryEntryApiItem[]) =>
  [...items].sort((a, b) => {
    const aKey = normalizeSearchText(a.term);
    const bKey = normalizeSearchText(b.term);
    const compare = aKey.localeCompare(bKey, "en");
    return compare !== 0 ? compare : a.term.localeCompare(b.term, "en");
  });

const escapeCsvCell = (value: string) => `"${value.replaceAll('"', '""')}"`;

const sanitizeFileName = (value: string) =>
  value
    .trim()
    // eslint-disable-next-line no-control-regex
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();

const parseGlossaryRows = (rows: Array<Record<string, string>>) =>
  rows
    .map((row) => {
      const get = (key: (typeof CSV_HEADERS)[number]) =>
        (row[key] ?? row[key.toUpperCase()] ?? row[key[0].toUpperCase() + key.slice(1)] ?? "").toString().trim();

      return {
        term: get("term"),
        definition: get("definition"),
      };
    })
    .filter((row) => row.term.length > 0 || row.definition.length > 0);

const readGlossaryFile = (file: File): Promise<Array<{ term: string; definition: string }>> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        const data = new Uint8Array(event.target?.result as ArrayBuffer);
        const isCsv = file.name.toLowerCase().endsWith(".csv");
        const workbook = XLSX.read(data, { type: "array", ...(isCsv && { codepage: 65001 }) });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        if (!sheet) {
          throw new Error("Glossary file has no data.");
        }

        const rawRows = XLSX.utils.sheet_to_json<Record<string, string>>(sheet, {
          defval: "",
          raw: false,
        });
        const rows = parseGlossaryRows(rawRows).filter((row) => row.term && row.definition);

        if (rows.length === 0) {
          throw new Error("No glossary entries were found in the file.");
        }

        resolve(rows);
      } catch (error) {
        reject(error instanceof Error ? error : new Error("Failed to read glossary file."));
      }
    };

    reader.onerror = () => reject(new Error("Could not read the selected file."));
    reader.readAsArrayBuffer(file);
  });

export default function RoadmapGlossaryPage() {
  const navigate = useNavigate();
  const { roadmapId } = useParams();
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const [roadmap, setRoadmap] = useState<RoadmapResponse | null>(null);
  const [entries, setEntries] = useState<GlossaryEntryApiItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [showEditor, setShowEditor] = useState(false);
  const [editingEntry, setEditingEntry] = useState<GlossaryEntryApiItem | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [deletingEntryId, setDeletingEntryId] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<GlossaryFormValues>({
    resolver: yupResolver(glossarySchema),
    defaultValues: {
      term: "",
      definition: "",
    },
  });

  const canManage = roadmap?.permission === "OWNER" || roadmap?.permission === "EDIT";

  const loadData = useCallback(async () => {
    if (!roadmapId) {
      setLoadError("Missing roadmap id.");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setLoadError(null);

    try {
      const [roadmapResponse, glossaryResponse] = await Promise.all([
        RoadmapService.getRoadmapById(roadmapId),
        GlossaryService.getGlossaryEntries(roadmapId),
      ]);

      setRoadmap(roadmapResponse.result ?? null);
      setEntries(glossaryResponse.result ?? []);
    } catch (error) {
      console.error("Failed to load glossary", error);
      setLoadError("We could not load the glossary for this roadmap.");
      setEntries([]);
      setRoadmap(null);
    } finally {
      setIsLoading(false);
    }
  }, [roadmapId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredEntries = useMemo(() => {
    const keyword = normalizeSearchText(search);
    return sortEntries(entries).filter((entry) => {
      if (!keyword) return true;
      return [
        entry.term,
        entry.definition,
      ].some((value) => normalizeSearchText(value).includes(keyword));
    });
  }, [entries, search]);

  const groupedEntries = useMemo(() => {
    const groups = LETTERS.map((letter) => ({
      letter,
      items: [] as GlossaryEntryApiItem[],
    }));

    filteredEntries.forEach((entry) => {
      const key = getLetterKey(entry.term);
      const group = groups.find((item) => item.letter === key);
      if (group) {
        group.items.push(entry);
      }
    });

    return groups.filter((group) => group.items.length > 0);
  }, [filteredEntries]);

  const letterCounts = useMemo(() => {
    const counts: Record<string, number> = Object.fromEntries(
      LETTERS.map((letter) => [letter, 0]),
    );
    filteredEntries.forEach((entry) => {
      const key = getLetterKey(entry.term);
      counts[key] = (counts[key] ?? 0) + 1;
    });
    return counts;
  }, [filteredEntries]);

  const openCreateForm = () => {
    setEditingEntry(null);
    setShowEditor(true);
    reset({ term: "", definition: "" });
  };

  const handleExportCsv = () => {
    const sortedEntries = sortEntries(entries);
    const csv = [
      CSV_HEADERS.join(","),
      ...sortedEntries.map((entry) => [entry.term, entry.definition].map(escapeCsvCell).join(",")),
    ].join("\n");
    const blob = new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${sanitizeFileName(roadmap?.name || "glossary")}-glossary.csv`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const handleImportCsv = async (file: File) => {
    if (!roadmapId) return;

    setIsImporting(true);
    const toastId = toast.loading("Importing glossary terms...");

    try {
      const rows = await readGlossaryFile(file);
      const existingKeys = new Set(
        entries.map((entry) => normalizeSearchText(entry.term)),
      );

      let imported = 0;
      let skipped = 0;
      const errors: string[] = [];

      for (const [index, row] of rows.entries()) {
        const term = row.term.trim();
        const definition = row.definition.trim();
        const normalized = normalizeSearchText(term);

        if (!term || !definition) {
          skipped += 1;
          errors.push(`Row ${index + 2}: term and definition are required.`);
          continue;
        }

        if (existingKeys.has(normalized)) {
          skipped += 1;
          errors.push(`Row ${index + 2}: skipped duplicate term "${term}".`);
          continue;
        }

        try {
          await GlossaryService.createGlossaryEntry(roadmapId, { term, definition });
          existingKeys.add(normalized);
          imported += 1;
        } catch (error) {
          skipped += 1;
          const message = error instanceof Error ? error.message : `Row ${index + 2}: import failed.`;
          errors.push(`Row ${index + 2}: ${message}`);
        }
      }

      await loadData();
      toast.update(toastId, {
        render: `Imported ${imported} term${imported === 1 ? "" : "s"}${skipped > 0 ? `, skipped ${skipped}.` : "."}`,
        type: "success",
        isLoading: false,
        autoClose: 2500,
      });

      if (errors.length > 0) {
        console.warn("Glossary import warnings:", errors);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not import this glossary file.";
      toast.update(toastId, {
        render: message,
        type: "error",
        isLoading: false,
        autoClose: 3000,
      });
    } finally {
      setIsImporting(false);
    }
  };

  const openEditForm = (entry: GlossaryEntryApiItem) => {
    setEditingEntry(entry);
    setShowEditor(true);
    reset({ term: entry.term, definition: entry.definition });
  };

  const closeEditor = () => {
    setShowEditor(false);
    setEditingEntry(null);
    reset({ term: "", definition: "" });
  };

  const onSubmit = async (values: GlossaryFormValues) => {
    if (!roadmapId) return;

    const payload: GlossaryEntryFormData = {
      term: values.term.trim(),
      definition: values.definition.trim(),
    };

    setIsSaving(true);
    try {
      if (editingEntry) {
        await GlossaryService.updateGlossaryEntry(roadmapId, editingEntry.id, payload);
        toast.success("Glossary entry updated.");
      } else {
        await GlossaryService.createGlossaryEntry(roadmapId, payload);
        toast.success("Glossary entry created.");
      }
      closeEditor();
      await loadData();
    } catch (error) {
      console.error("Failed to save glossary entry", error);
      toast.error("Could not save this glossary entry.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (entry: GlossaryEntryApiItem) => {
    if (!roadmapId) return;
    const confirmed = window.confirm(`Delete "${entry.term}"?`);
    if (!confirmed) return;

    setDeletingEntryId(entry.id);
    try {
      await GlossaryService.deleteGlossaryEntry(roadmapId, entry.id);
      toast.success("Glossary entry deleted.");
      if (editingEntry?.id === entry.id) {
        closeEditor();
      }
      await loadData();
    } catch (error) {
      console.error("Failed to delete glossary entry", error);
      toast.error("Could not delete this glossary entry.");
    } finally {
      setDeletingEntryId(null);
    }
  };

  const scrollToLetter = (letter: string) => {
    document.getElementById(`glossary-letter-${letter}`)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  if (isLoading) {
    return <LoadingState fullScreen label="Loading glossary..." description="Preparing roadmap terms." />;
  }

  return (
    <main className="min-h-dvh bg-stone-50 text-stone-900">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-gradient-to-b from-primary-100/40 via-transparent to-transparent"
      />

      <div className="relative mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="rounded-3xl border border-stone-200 bg-white/90 p-5 shadow-sm backdrop-blur">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => navigate(roadmapId ? `/roadmap/${roadmapId}` : "/dashboard")}
                className="inline-flex items-center gap-2 text-sm font-medium text-stone-600 transition-colors hover:text-stone-950"
              >
                <IoArrowBackOutline />
                Back to roadmap
              </button>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-700">
                  Roadmap glossary
                </p>
                <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
                  {roadmap?.name || "Glossary"}
                </h1>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-600">
                  Browse the roadmap's terms in alphabetical order and jump to any entry with a quick search.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <label className="relative block">
                <IoSearchOutline className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search terms or definitions"
                  className="w-full rounded-2xl border border-stone-300 bg-white py-2.5 pl-10 pr-4 text-sm outline-none transition-colors focus:border-primary-500 sm:w-80"
                />
              </label>

              <input
                ref={importInputRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) {
                    void handleImportCsv(file);
                  }
                }}
              />

              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 transition-colors hover:border-stone-400 hover:bg-stone-50"
              >
                <IoDownloadOutline />
                Export CSV
              </button>

              {canManage && (
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  disabled={isImporting}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-primary-200 bg-primary-50 px-4 py-2.5 text-sm font-semibold text-primary-800 transition-colors hover:border-primary-300 hover:bg-primary-100 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <IoCloudUploadOutline />
                  {isImporting ? "Importing..." : "Import CSV"}
                </button>
              )}

              {canManage && (
                <button
                  type="button"
                  onClick={openCreateForm}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-stone-950 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-stone-800 active:scale-[0.98]"
                >
                  <FaBookOpen className="text-sm" />
                  Add term
                </button>
              )}

              <a
                href="/seeds/software-engineering-glossary-50.csv"
                download
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 transition-colors hover:border-stone-400 hover:bg-stone-50"
              >
                <IoDownloadOutline />
                Sample CSV
              </a>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {LETTERS.map((letter) => {
              const count = letterCounts[letter] ?? 0;
              const disabled = count === 0;
              return (
                <button
                  key={letter}
                  type="button"
                  onClick={() => scrollToLetter(letter)}
                  disabled={disabled}
                  className="inline-flex items-center gap-2 rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-700 transition-colors hover:border-stone-400 hover:bg-white disabled:cursor-not-allowed disabled:border-stone-200 disabled:bg-stone-100 disabled:text-stone-400"
                >
                  <span>{letter}</span>
                  <span className="text-[10px] tabular-nums">{count}</span>
                </button>
              );
            })}
          </div>
        </header>

        {loadError ? (
          <section className="mt-8 rounded-3xl border border-rose-200 bg-rose-50 px-6 py-8 text-center">
            <h2 className="text-lg font-semibold text-rose-800">Could not load glossary</h2>
            <p className="mt-2 text-sm text-rose-700">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadData()}
              className="mt-5 inline-flex items-center rounded-2xl bg-rose-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-rose-600"
            >
              Retry
            </button>
          </section>
        ) : (
          <>
            {showEditor && canManage && (
              <section className="mt-8 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-700">
                      {editingEntry ? "Edit term" : "New term"}
                    </p>
                    <h2 className="mt-2 text-xl font-semibold">
                      {editingEntry ? editingEntry.term : "Add a glossary entry"}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={closeEditor}
                    className="text-sm font-medium text-stone-500 transition-colors hover:text-stone-900"
                  >
                    Close
                  </button>
                </div>

                <form className="mt-6 grid gap-5" onSubmit={handleSubmit(onSubmit)}>
                  <div className="grid gap-2">
                    <label htmlFor="glossary-term" className="text-sm font-medium text-stone-700">
                      Term
                    </label>
                    <input
                      id="glossary-term"
                      {...register("term")}
                      className="w-full rounded-2xl border border-stone-300 bg-stone-50 px-4 py-3 text-sm outline-none transition-colors focus:border-primary-500 focus:bg-white"
                      placeholder="e.g. Binary tree"
                    />
                    {errors.term && <p className="text-sm text-rose-600">{errors.term.message}</p>}
                  </div>

                  <div className="grid gap-2">
                    <label htmlFor="glossary-definition" className="text-sm font-medium text-stone-700">
                      Definition
                    </label>
                    <textarea
                      id="glossary-definition"
                      rows={6}
                      {...register("definition")}
                      className="w-full rounded-2xl border border-stone-300 bg-stone-50 px-4 py-3 text-sm outline-none transition-colors focus:border-primary-500 focus:bg-white"
                      placeholder="Write a short plain-text definition"
                    />
                    {errors.definition && <p className="text-sm text-rose-600">{errors.definition.message}</p>}
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={closeEditor}
                      className="rounded-2xl border border-stone-300 px-4 py-2.5 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="rounded-2xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isSaving ? "Saving..." : "Save term"}
                    </button>
                  </div>
                </form>
              </section>
            )}

            <section className="mt-8 space-y-6">
              {groupedEntries.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-stone-300 bg-white px-6 py-14 text-center">
                  <FaBookOpen className="mx-auto text-3xl text-stone-400" />
                  <h2 className="mt-4 text-lg font-semibold">
                    {search ? "No matching terms" : "No glossary entries yet"}
                  </h2>
                  <p className="mt-2 text-sm text-stone-500">
                    {search
                      ? "Try a different search term or clear the search box."
                      : canManage
                        ? "Add the first term to start building the roadmap glossary."
                        : "Your teacher has not added any glossary terms yet."}
                  </p>
                  {canManage && !search && !showEditor && (
                    <button
                      type="button"
                      onClick={openCreateForm}
                      className="mt-5 inline-flex items-center rounded-2xl bg-stone-950 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-stone-800"
                    >
                      Add first term
                    </button>
                  )}
                </div>
              ) : (
                groupedEntries.map((group) => (
                  <article
                    key={group.letter}
                    id={`glossary-letter-${group.letter}`}
                    className="scroll-mt-6 rounded-3xl border border-stone-200 bg-white shadow-sm"
                  >
                    <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-stone-950 text-sm font-semibold text-white">
                          {group.letter}
                        </span>
                        <div>
                          <h2 className="text-lg font-semibold">{group.letter}</h2>
                          <p className="text-xs text-stone-500">{group.items.length} terms</p>
                        </div>
                      </div>
                    </div>

                    <div className="divide-y divide-stone-200">
                      {group.items.map((entry) => (
                        <div key={entry.id} className="px-5 py-4">
                          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                            <div className="min-w-0">
                              <h3 className="text-base font-semibold text-stone-950">{entry.term}</h3>
                              <p className="mt-2 max-w-4xl whitespace-pre-line text-sm leading-6 text-stone-600">
                                {entry.definition}
                              </p>
                            </div>

                            {canManage && (
                              <div className="flex shrink-0 items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openEditForm(entry)}
                                  className="inline-flex items-center gap-2 rounded-2xl border border-stone-300 px-3 py-2 text-sm font-medium text-stone-700 transition-colors hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700"
                                >
                                  <FaRegEdit />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDelete(entry)}
                                  disabled={deletingEntryId === entry.id}
                                  className="inline-flex items-center gap-2 rounded-2xl border border-stone-300 px-3 py-2 text-sm font-medium text-stone-700 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  <IoTrashOutline />
                                  {deletingEntryId === entry.id ? "Deleting..." : "Delete"}
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </article>
                ))
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
