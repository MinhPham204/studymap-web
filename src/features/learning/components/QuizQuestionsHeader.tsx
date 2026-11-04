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
    <div className="border-b border-blue-100 bg-white shadow-sm">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-3 px-6 py-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Left: title + meta */}
        <div className="flex items-start gap-3">
          <button
            onClick={onExit}
            className="mt-0.5 rounded-xl border border-slate-200 p-2.5 text-slate-500 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600"
            aria-label="Go back"
          >
            <FaArrowLeft />
          </button>
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-blue-600">
                <FaBookOpen className="text-[11px]" />
                Quiz editor
              </span>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                  isPublished
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-amber-200 bg-amber-50 text-amber-700"
                }`}
              >
                {isPublished ? "Published" : "Hidden"}
              </span>
              {unsavedCount > 0 && (
                <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-600">
                  {unsavedCount} unsaved
                </span>
              )}
            </div>
            <div>
              <h1 className="text-xl font-semibold text-slate-900">{quizTitle}</h1>
              <p className="mt-1 max-w-3xl text-sm leading-5 text-slate-500">
                {quizDescription ||
                  "Add a description so students clearly understand the purpose of this quiz."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs text-blue-600">
                {questionCount} questions
              </span>
              <span className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs text-blue-600">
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-transparent px-3.5 py-2.5 text-sm font-medium text-slate-500 transition-colors hover:border-blue-400 hover:text-blue-600"
              title="Download blank template"
            >
              <FaDownload className="text-xs" />
              Template
              <FaChevronDown className={`text-[10px] transition-transform ${templateOpen ? "rotate-180" : ""}`} />
            </button>
            {templateOpen && (
              <div className="absolute right-0 top-full z-20 mt-1.5 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
                <button
                  onClick={() => { onTemplateExcel(); setTemplateOpen(false); }}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-slate-700 hover:bg-blue-50 hover:text-blue-600"
                >
                  <FaFileExcel className="text-emerald-500" />
                  Excel (.xlsx)
                </button>
                <button
                  onClick={() => { onTemplateCsv(); setTemplateOpen(false); }}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-slate-700 hover:bg-blue-50 hover:text-blue-600"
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-transparent px-3.5 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:border-blue-400 hover:text-blue-600"
              title="Export current questions"
            >
              <FaUpload className="text-xs rotate-180" />
              Export
              <FaChevronDown className={`text-[10px] transition-transform ${exportOpen ? "rotate-180" : ""}`} />
            </button>
            {exportOpen && (
              <div className="absolute right-0 top-full z-20 mt-1.5 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
                <button
                  onClick={() => { onExportExcel(); setExportOpen(false); }}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-slate-700 hover:bg-blue-50 hover:text-blue-600"
                >
                  <FaFileExcel className="text-emerald-500" />
                  Excel (.xlsx)
                </button>
                <button
                  onClick={() => { onExportCsv(); setExportOpen(false); }}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-slate-700 hover:bg-blue-50 hover:text-blue-600"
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-transparent px-3.5 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:border-blue-400 hover:text-blue-600"
            title="Import questions from Excel or CSV"
          >
            <FaUpload className="text-xs" />
            Import
          </button>

          {/* Settings */}
          {showSettings && <button
            onClick={onSettings}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-transparent px-3.5 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:border-blue-400 hover:text-blue-600"
          >
            <FaCog />
            Settings
          </button>}

          {/* Save */}
          <button
            onClick={onSave}
            disabled={isSaving}
            className="inline-flex items-center gap-2 rounded-xl border border-blue-500 bg-transparent px-5 py-2.5 text-sm font-semibold text-blue-600 transition-all hover:bg-blue-50 disabled:opacity-60"
          >
            <FaSave />
            {isSaving ? "Saving..." : saveLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
