import { useRef, useState, useEffect } from "react";
import {
  FaArrowLeft,
  FaBookOpen,
  FaCog,
  FaDownload,
  FaFileCsv,
  FaFileExcel,
  FaSave,
  FaUpload,
  FaChevronDown,
} from "react-icons/fa";

export interface QuizQuestionsHeaderProps {
  quizTitle: string;
  quizDescription: string;
  questionCount: number;
  totalPoints: number;
  isSaving: boolean;
  isPublished: boolean;
  unsavedCount: number;
  onSave: () => void;
  onSettings: () => void;
  onExit: () => void;
  onExportExcel: () => void;
  onExportCsv: () => void;
  onImport: (file: File) => void;
  onTemplateExcel: () => void;
  onTemplateCsv: () => void;
  showSettings?: boolean;
  saveLabel?: string;
}

export default function QuizQuestionsHeader({
  quizTitle,
  quizDescription,
  questionCount,
  totalPoints,
  isSaving,
  isPublished,
  unsavedCount,
  onSave,
  onSettings,
  onExit,
  onExportExcel,
  onExportCsv,
  onImport,
  onTemplateExcel,
  onTemplateCsv,
  showSettings = true,
  saveLabel = "Save questions",
}: QuizQuestionsHeaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);
  const templateRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
      if (templateRef.current && !templateRef.current.contains(e.target as Node)) {
        setTemplateOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImport(file);
      e.target.value = "";
    }
  };

  return (
    <div className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/95 shadow-[0_8px_28px_-20px_rgb(var(--shadow-color)/0.4)] backdrop-blur">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-3 px-6 py-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Left: title + meta */}
        <div className="flex items-start gap-3">
          <button
            onClick={onExit}
            className="mt-0.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-[var(--foreground-muted)] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:bg-[var(--surface-muted)] hover:text-[var(--accent)] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            aria-label="Go back"
          >
            <FaArrowLeft />
          </button>
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
                <FaBookOpen className="text-[11px]" />
                Quiz editor
              </span>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                  isPublished
                    ? "border-success-500/30 bg-success-500/10 text-success-600"
                    : "border-warning-500/30 bg-warning-500/10 text-warning-600"
                }`}
              >
                {isPublished ? "Published" : "Hidden"}
              </span>
              {unsavedCount > 0 && (
                  <span className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--accent)]">
                  {unsavedCount} unsaved
                </span>
              )}
            </div>
            <div>
              <h1 className="text-xl font-semibold text-[var(--foreground)]">{quizTitle}</h1>
              <p className="mt-1 max-w-3xl text-sm leading-5 text-[var(--foreground-muted)]">
                {quizDescription ||
                  "Add a description so students clearly understand the purpose of this quiz."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1 text-xs text-[var(--foreground-muted)]">
                {questionCount} questions
              </span>
              <span className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1 text-xs text-[var(--foreground-muted)]">
                {totalPoints} points
              </span>
            </div>
          </div>
        </div>

        {/* Right: actions */}
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={handleFileChange}
          />

          {/* Template dropdown */}
          <div ref={templateRef} className="relative">
            <button
              onClick={() => {
                setTemplateOpen((v) => !v);
                setExportOpen(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-sm font-medium text-[var(--foreground-muted)] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--primary)] hover:text-[var(--accent)] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              title="Download blank template"
            >
              <FaDownload className="text-xs" />
              Template
              <FaChevronDown className={`text-[10px] transition-transform ${templateOpen ? "rotate-180" : ""}`} />
            </button>
            {templateOpen && (
              <div className="absolute right-0 top-full z-20 mt-1.5 w-44 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xl">
                <button
                  onClick={() => { onTemplateExcel(); setTemplateOpen(false); }}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--accent)]"
                >
                  <FaFileExcel className="text-emerald-500" />
                  Excel (.xlsx)
                </button>
                <button
                  onClick={() => { onTemplateCsv(); setTemplateOpen(false); }}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--accent)]"
                >
                  <FaFileCsv className="text-blue-500" />
                  CSV (.csv)
                </button>
              </div>
            )}
          </div>

          {/* Export dropdown */}
          <div ref={exportRef} className="relative">
            <button
              onClick={() => {
                setExportOpen((v) => !v);
                setTemplateOpen(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-sm font-medium text-[var(--foreground-muted)] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--primary)] hover:text-[var(--accent)] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              title="Export current questions"
            >
              <FaUpload className="text-xs rotate-180" />
              Export
              <FaChevronDown className={`text-[10px] transition-transform ${exportOpen ? "rotate-180" : ""}`} />
            </button>
            {exportOpen && (
              <div className="absolute right-0 top-full z-20 mt-1.5 w-44 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xl">
                <button
                  onClick={() => { onExportExcel(); setExportOpen(false); }}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--accent)]"
                >
                  <FaFileExcel className="text-emerald-500" />
                  Excel (.xlsx)
                </button>
                <button
                  onClick={() => { onExportCsv(); setExportOpen(false); }}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--accent)]"
                >
                  <FaFileCsv className="text-blue-500" />
                  CSV (.csv)
                </button>
              </div>
            )}
          </div>

          {/* Import */}
          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-sm font-medium text-[var(--foreground-muted)] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--primary)] hover:text-[var(--accent)] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            title="Import questions from Excel or CSV"
          >
            <FaUpload className="text-xs" />
            Import
          </button>

          {/* Quiz details */}
          {showSettings && <button
            onClick={onSettings}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-sm font-medium text-[var(--foreground-muted)] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--primary)] hover:text-[var(--accent)] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          >
            <FaCog />
            Edit details
          </button>}

          {/* Save */}
          <button
            onClick={onExit}
            disabled={isSaving}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--surface-muted)] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            onClick={onSave}
            disabled={isSaving}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-[var(--primary-fg)] shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--primary-hover)] hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <FaSave />
            {isSaving ? "Saving..." : saveLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
