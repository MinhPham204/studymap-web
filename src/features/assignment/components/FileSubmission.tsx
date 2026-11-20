import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { storageService } from "../../../service/storage.service";
import { useSubmission } from "../hooks/useSubmission";

interface FileSubmissionProps {
  assignmentId: string;
  allocationId?: string;
  logicalActivityId?: string;
  assignmentTitle?: string;
  onSubmitSuccess?: () => void;
  onCancel: () => void;
  maxSizeMB?: number;
  allowedTypes?: string[];
  isEditable?: boolean;
  deadlineLabel?: string;
}

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const formatFileSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const getFileKey = (file: File) => `${file.name}-${file.size}-${file.lastModified}`;
const allowedSubmissionExtensions = [
  ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".zip", ".7z", ".rar", ".tar", ".gz",
  ".txt", ".md", ".py", ".java", ".js", ".jsx", ".ts", ".tsx", ".c", ".h", ".cpp",
  ".hpp", ".cs", ".go", ".rs", ".php", ".html", ".css", ".json", ".xml", ".sql", ".sh", ".yml", ".yaml",
];

const getFileColor = (type: string) => {
  if (type.startsWith("image/")) return { bg: "bg-purple-50", text: "text-purple-600" };
  if (type.includes("pdf")) return { bg: "bg-red-50", text: "text-red-600" };
  if (type.includes("word") || type.includes("document")) return { bg: "bg-blue-50", text: "text-blue-600" };
  if (type.includes("excel") || type.includes("spreadsheet")) return { bg: "bg-emerald-50", text: "text-emerald-600" };
  if (type.includes("powerpoint") || type.includes("presentation")) return { bg: "bg-orange-50", text: "text-orange-600" };
  if (type.includes("zip") || type.includes("rar")) return { bg: "bg-amber-50", text: "text-amber-600" };
  return { bg: "bg-ink-100", text: "text-ink-500" };
};

const FileIcon = ({ type, className = "" }: { type: string; className?: string }) => {
  if (type.startsWith("image/"))
    return <svg className={className} fill="none" viewBox="0 0 20 20"><rect x="2" y="2" width="16" height="16" rx="3" stroke="currentColor" strokeWidth="1.3"/><circle cx="7" cy="7" r="1.5" fill="currentColor"/><path d="M2 13l4-4 3 3 3-3 4 4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/></svg>;
  if (type.includes("pdf"))
    return <svg className={className} fill="none" viewBox="0 0 20 20"><rect x="3" y="1" width="14" height="18" rx="2" stroke="currentColor" strokeWidth="1.3"/><path d="M7 7h6M7 10h6M7 13h4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/></svg>;
  return <svg className={className} fill="none" viewBox="0 0 20 20"><rect x="3" y="1" width="14" height="18" rx="2" stroke="currentColor" strokeWidth="1.3"/><path d="M7 7h6M7 10h6M7 13h4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/></svg>;
};

export default function FileSubmission({
  assignmentId,
  allocationId,
  logicalActivityId,
  assignmentTitle,
  onSubmitSuccess,
  onCancel,
  maxSizeMB = 10,
  isEditable = true,
  deadlineLabel,
  allowedTypes = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/zip",
    "application/x-zip-compressed",
    "application/x-7z-compressed",
    "application/vnd.rar",
    "application/x-rar-compressed",
    "application/gzip",
    "application/x-tar",
    "application/octet-stream",
    "text/plain",
    "text/markdown",
    "application/json",
    "application/xml",
    "application/javascript",
    "text/javascript",
  ],
}: FileSubmissionProps) {
  const [dragActive, setDragActive] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [lastUploadedCount, setLastUploadedCount] = useState(0);
  const [downloadingFileUrl, setDownloadingFileUrl] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { submitFile, isSubmitting, uploadProgress, mySubmission, fetchMySubmission } = useSubmission({
    assignmentId,
    allocationId,
    logicalActivityId,
    onSuccess: () => { setIsSuccess(true); onSubmitSuccess?.(); },
    onError: (err) => setError(err.message),
  });

  useEffect(() => { void fetchMySubmission(); }, [fetchMySubmission]);

  const validateFile = useCallback(
    (file: File): string | null => {
      if (file.size > maxSizeMB * 1024 * 1024) return `File size exceeds ${maxSizeMB}MB limit`;
      const extension = `.${file.name.split(".").pop()?.toLowerCase() ?? ""}`;
      if (!allowedSubmissionExtensions.includes(extension)) return "File extension not allowed";
      if (file.type && !allowedTypes.includes(file.type) && !file.type.startsWith("text/")) return "File type not allowed";
      if (extension === ".pdf" && file.type && file.type !== "application/pdf") return "The file type does not match its extension";
      if (extension === ".xlsx" && file.type && file.type !== "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" && file.type !== "application/octet-stream") return "The file type does not match its extension";
      if (extension === ".docx" && file.type && file.type !== "application/vnd.openxmlformats-officedocument.wordprocessingml.document" && file.type !== "application/octet-stream") return "The file type does not match its extension";
      return null;
    },
    [allowedTypes, maxSizeMB],
  );

  const addFiles = useCallback(
    (fileList: FileList | File[]) => {
      const incomingFiles = Array.from(fileList);
      if (incomingFiles.length === 0) return;
      const validFiles: File[] = [];
      const validationErrors: string[] = [];
      incomingFiles.forEach((file) => {
        const err = validateFile(file);
        if (err) { validationErrors.push(`${file.name}: ${err}`); return; }
        validFiles.push(file);
      });
      setIsSuccess(false);
      setError(validationErrors.length > 0 ? validationErrors.join(". ") : null);
      if (validFiles.length === 0) return;
      setSelectedFiles((prev) => {
        const fileMap = new Map(prev.map((f) => [getFileKey(f), f]));
        validFiles.forEach((f) => fileMap.set(getFileKey(f), f));
        return Array.from(fileMap.values());
      });
    },
    [validateFile],
  );

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") setDragActive(true);
    else if (e.type === "dragleave") setDragActive(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setDragActive(false);
      if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
    },
    [addFiles],
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) addFiles(e.target.files);
    if (inputRef.current) inputRef.current.value = "";
  };

  const handleRemoveFile = (fileToRemove: File) => {
    setSelectedFiles((prev) => prev.filter((f) => getFileKey(f) !== getFileKey(fileToRemove)));
    setError(null);
    setIsSuccess(false);
  };

  const handleSubmit = async () => {
    if (selectedFiles.length === 0 || !isEditable) return;
    try {
      const uploadCount = selectedFiles.length;
      await submitFile(selectedFiles);
      setLastUploadedCount(uploadCount);
      setSelectedFiles([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to upload files");
    }
  };

  const handleDownload = async (downloadUrl: string, fileName: string) => {
    setError(null);
    setDownloadingFileUrl(downloadUrl);
    try {
      await storageService.downloadFromUrl(downloadUrl, fileName);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to download submitted file");
    } finally {
      setDownloadingFileUrl(null);
    }
  };

  const totalSize = selectedFiles.reduce((sum, f) => sum + f.size, 0);
  const submittedFiles = mySubmission?.files?.length
    ? mySubmission.files
    : mySubmission?.fileUrl
      ? [{
          fileId: mySubmission.id,
          name: mySubmission.fileName || "Attachment",
          originalName: mySubmission.fileName || "Attachment",
          contentType: "application/octet-stream",
          size: 0,
          downloadUrl: mySubmission.fileUrl,
          createdAt: mySubmission.submittedAt,
        }]
      : [];

  return (
    <div className="bg-[#F8F8F7]">
      {/* Header */}
      <div className="border-b border-black/[0.06] bg-white px-6 py-6 sm:px-8">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-[#F8F8F7] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-500">
          <span className="h-1.5 w-1.5 rounded-full bg-primary-500" />
          File submission
        </span>
        <div className="mt-3 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-ink-950">Upload your work</h2>
            {assignmentTitle && <p className="mt-1 text-sm text-ink-500">{assignmentTitle}</p>}
            {deadlineLabel && (
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                Due {deadlineLabel}
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {["Up to " + maxSizeMB + "MB per file", "Multiple files supported"].map((tag) => (
              <span key={tag} className="rounded-full border border-black/[0.07] bg-white px-3 py-1 text-xs font-medium text-ink-500 shadow-[0_1px_4px_rgba(0,0,0,0.04)]">
                {tag}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-5 px-6 py-6 sm:px-8">
        {!isEditable && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-amber-200/60 bg-amber-50 px-4 py-3 text-sm text-amber-700">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7 6v4M7 3.5v.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/><circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.3"/></svg>
            The deadline has passed. You can still review your latest files, but you can no longer replace them.
          </div>
        )}

        {/* Existing submission */}
        {mySubmission && (
          <div className="rounded-3xl border border-emerald-200/60 bg-emerald-50/80 p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-700">Latest submission</span>
                <h3 className="mt-1.5 text-lg font-bold text-emerald-900">Files on record</h3>
                <p className="mt-0.5 text-sm text-emerald-700">Submitted {formatDate(mySubmission.submittedAt)}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-semibold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {mySubmission.status}
              </span>
            </div>

            {(mySubmission.grade != null || mySubmission.feedback) && (
              <div className="mt-4 rounded-2xl border border-primary-100/60 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary-700">
                      {mySubmission.grade != null ? "Teacher review" : "Teacher feedback"}
                    </p>
                    {mySubmission.grade != null && (
                      <div className="mt-2 flex items-end gap-1.5">
                        <span className="text-3xl font-bold text-primary-700">{mySubmission.grade}</span>
                        <span className="pb-1 text-sm text-ink-400">/ 100</span>
                      </div>
                    )}
                  </div>
                  <span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-medium text-primary-700">Reviewed</span>
                </div>
                {mySubmission.feedback && (
                  <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink-700">{mySubmission.feedback}</p>
                )}
              </div>
            )}

            {submittedFiles.length > 0 && (
              <div className="mt-4 space-y-2">
                {submittedFiles.map((file) => {
                  const fc = getFileColor(file.contentType);
                  return (
                    <div key={file.fileId} className="flex flex-col gap-3 rounded-2xl border border-emerald-100 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className={`flex h-10 w-10 items-center justify-center rounded-2xl ${fc.bg}`}>
                          <FileIcon type={file.contentType} className={`h-4.5 w-4.5 ${fc.text}`} />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink-900">{file.originalName || file.name}</p>
                          <p className="text-xs text-ink-400">{file.size > 0 ? formatFileSize(file.size) : "Uploaded file"}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDownload(file.downloadUrl, file.originalName || file.name)}
                        disabled={downloadingFileUrl === file.downloadUrl}
                        className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-sm font-medium text-emerald-700 transition-all duration-300 hover:bg-emerald-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M6 2v6M3 7l3 3 3-3M2 11h8" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/></svg>
                        {downloadingFileUrl === file.downloadUrl ? "Downloading…" : "Download"}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Upload area */}
        {isEditable && (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px]">
            {/* Dropzone */}
            <div
              className={`rounded-3xl border-2 border-dashed p-10 text-center transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                dragActive
                  ? "border-primary-400 bg-primary-50 shadow-[0_0_0_4px_rgba(139,92,246,0.08)]"
                  : "border-black/[0.12] bg-white hover:border-primary-300 hover:bg-primary-50/30"
              }`}
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
            >
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-[#F8F8F7] text-primary-600 shadow-sm">
                <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
                  <path d="M14 20V10M14 10L9 15M14 10l5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M4 22h20" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
                </svg>
              </div>
              <h3 className="mt-5 text-lg font-bold tracking-tight text-ink-900">Drop files here</h3>
              <p className="mx-auto mt-1.5 max-w-xs text-sm text-ink-400">
                PDFs, Office docs, images, text, or archives — multiple files in one submission.
              </p>
              <input
                ref={inputRef}
                type="file"
                className="hidden"
                onChange={handleFileChange}
          accept={allowedSubmissionExtensions.join(",")}
                multiple
                aria-label="Choose assignment files"
              />
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="group/btn mt-5 inline-flex items-center gap-2 rounded-full border border-ink-900 bg-white px-4 py-2.5 text-sm font-semibold text-ink-900 transition-all duration-300 hover:bg-ink-900 hover:text-white active:scale-[0.98]"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-ink-100 transition-colors duration-300 group-hover/btn:bg-white/15">
                  <svg width="9" height="9" viewBox="0 0 10 10" fill="none"><path d="M5 2V8M2 5H8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
                </span>
                {selectedFiles.length > 0 ? "Add more files" : "Choose files"}
              </button>
            </div>

            {/* Info sidebar */}
            <div className="rounded-3xl border border-black/[0.06] bg-white p-5 shadow-[0_2px_16px_rgba(0,0,0,0.04)]">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-400">Upload notes</p>
              <div className="mt-4 space-y-2.5 text-sm text-ink-600">
                {[
                  `Max ${maxSizeMB}MB per file`,
                  "Duplicate names are merged by last selection",
                  "Supported: PDF, Word, Excel, PPT, images, text, ZIP",
                ].map((note) => (
                  <div key={note} className="flex items-start gap-2 rounded-2xl bg-[#F8F8F7] px-3 py-2.5">
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className="mt-0.5 flex-shrink-0 text-ink-400">
                      <circle cx="6" cy="6" r="5" stroke="currentColor" strokeWidth="1.2"/>
                      <path d="M4.5 6l1 1 2-2" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                    <span>{note}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Error */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="rounded-2xl border border-red-200/60 bg-red-50 px-4 py-3 text-sm text-red-600"
            >
              {error}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Selected files queue */}
        <AnimatePresence>
          {selectedFiles.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-ink-900">
                    {selectedFiles.length} file{selectedFiles.length === 1 ? "" : "s"} ready
                  </p>
                  <p className="text-xs text-ink-400">Total size: {formatFileSize(totalSize)}</p>
                </div>
              </div>
              <div className="mt-3 space-y-2">
                {selectedFiles.map((file) => {
                  const fc = getFileColor(file.type);
                  return (
                    <div key={getFileKey(file)} className="flex flex-col gap-3 rounded-2xl border border-black/[0.06] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className={`flex h-10 w-10 items-center justify-center rounded-2xl ${fc.bg}`}>
                          <FileIcon type={file.type} className={`h-4 w-4 ${fc.text}`} />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink-900">{file.name}</p>
                          <p className="text-xs text-ink-400">{formatFileSize(file.size)}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveFile(file)}
                        disabled={isSubmitting}
                        className="inline-flex flex-shrink-0 items-center gap-1.5 self-start rounded-xl border border-black/[0.08] bg-white px-3 py-1.5 text-xs font-medium text-ink-600 transition-all duration-300 hover:border-red-200 hover:bg-red-50 hover:text-red-600 sm:self-center"
                      >
                        <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2 2L8 8M8 2L2 8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/></svg>
                        Remove
                      </button>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Upload progress */}
        {isSubmitting && (
          <div className="rounded-2xl border border-primary-100/60 bg-primary-50 p-4">
            <div className="mb-2.5 flex items-center justify-between text-sm">
              <span className="font-semibold text-primary-800">Uploading files…</span>
              <span className="font-bold tabular-nums text-primary-700">{uploadProgress}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-primary-100">
              <motion.div
                className="h-1.5 rounded-full bg-primary-600"
                animate={{ width: `${uploadProgress}%` }}
                transition={{ duration: 0.3, ease: "easeOut" }}
              />
            </div>
          </div>
        )}

        {/* Success */}
        <AnimatePresence>
          {isSuccess && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-2.5 rounded-2xl border border-emerald-200/60 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><circle cx="7" cy="7" r="5.5" fill="currentColor" fillOpacity="0.15" stroke="currentColor" strokeWidth="1.3"/><path d="M4.5 7l2 2 3.5-3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/></svg>
              Submitted successfully{lastUploadedCount > 0 ? ` with ${lastUploadedCount} file${lastUploadedCount === 1 ? "" : "s"}` : ""}.
            </motion.div>
          )}
        </AnimatePresence>

        {/* Action buttons */}
        <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-black/[0.1] bg-white px-5 py-2.5 text-sm font-medium text-ink-700 transition-all duration-300 hover:border-black/20 hover:bg-ink-50 disabled:opacity-50 active:scale-[0.98]"
          >
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M6.5 2L3.5 5L6.5 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
            Back
          </button>
          {isEditable && (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={selectedFiles.length === 0 || isSubmitting}
              className="group/btn inline-flex items-center justify-between gap-3 rounded-full bg-ink-900 px-5 py-2.5 text-sm font-semibold text-white transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-ink-800 disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.98]"
            >
              {isSubmitting ? (
                <>
                  <div className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  Uploading…
                </>
              ) : (
                <>
                  {mySubmission ? "Replace submission" : "Submit assignment"}
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 transition-transform duration-300 group-hover/btn:scale-110">
                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M5 2L5 8M2 5L5 8L8 5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  </span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
