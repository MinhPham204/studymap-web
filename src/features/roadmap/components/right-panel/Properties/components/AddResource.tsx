import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { FaCloudUploadAlt, FaFile, FaCheck, FaTimes } from "react-icons/fa";

import { toast } from "react-toastify";
import { inferRoadmapAssetType } from "../../../../utils/roadmap-upload";

export type ResourceResult = {
  file: File | null;
  url?: string;
  title: string;
  kind: string;
  purpose: string;
  required: boolean;
};

type AddResourceModalProps = {
  open: boolean;
  onClose: () => void;
  onSubmit: (result: ResourceResult) => void;
  accept?: string; // application/pdf"
  initialTitle?: string;
  okLabel?: string;
  cancelLabel?: string;
  isUploading?: boolean;
  uploadProgress?: number;
  heading?: string;
  subheading?: string;
  allowExternalUrl?: boolean;
};

export default function AddResourceModal({
  open,
  onClose,
  onSubmit,
  accept = "",
  initialTitle = "",
  okLabel = "Upload",
  cancelLabel = "Cancel",
  isUploading = false,
  uploadProgress,
  heading = "Add Resource",
  subheading = "Upload a file to this node",
  allowExternalUrl = false,
}: AddResourceModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState<string>(initialTitle);
  const [kind, setKind] = useState("PDF");
  const [purpose, setPurpose] = useState("LESSON");
  const [required, setRequired] = useState(true);
  const [externalUrl, setExternalUrl] = useState("");
  const [sourceMode, setSourceMode] = useState<"file" | "url">("file");
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const dialogTitleId = useId();

  useEffect(() => {
    if (open) {
      previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setFile(null);
      setTitle(initialTitle);
      setKind("PDF");
      setPurpose("LESSON");
      setRequired(true);
      setExternalUrl("");
      setSourceMode("file");
      // focus title after small delay
      setTimeout(() => titleInputRef.current?.focus(), 50);
      // lock scroll
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
      if (previousFocusRef.current?.isConnected) previousFocusRef.current.focus();
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open, initialTitle]);

  const handleSubmit = useCallback(() => {
    if (sourceMode === "file" && !file) {
      toast.error("Please choose a file.");
      return;
    }
    if (sourceMode === "url") {
      try {
        const parsed = new URL(externalUrl);
        if (!(["http:", "https:"].includes(parsed.protocol))) throw new Error();
      } catch {
        toast.error("Enter a valid http or https link.");
        return;
      }
    }
    if (!title.trim()) {
      toast.error("Please enter a name for the file.");
      titleInputRef.current?.focus();
      return;
    }
    onSubmit({ file: sourceMode === "file" ? file : null, url: sourceMode === "url" ? externalUrl.trim() : undefined, title: title.trim(), kind, purpose, required });
    // Don't call onClose() here - let parent handle closing after upload completes
  }, [externalUrl, file, kind, onSubmit, purpose, required, sourceMode, title]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!open) return;
      const dialogs = document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"]');
      if (dialogs.item(dialogs.length - 1) !== overlayRef.current) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        if (!isUploading) onClose();
        return;
      }
      if (e.key === "Tab") {
        const focusable = Array.from(overlayRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])') ?? []).filter((element) => element.offsetParent !== null);
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!first) { e.preventDefault(); return; }
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
      if (isUploading) return;
      if (
        e.key === "Enter" &&
        (e.ctrlKey || e.metaKey === false) &&
        document.activeElement !== fileInputRef.current
      ) {
        // if Enter pressed outside file input, submit (optional)
        e.preventDefault();
        handleSubmit();
      }
    }
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [open, title, file, handleSubmit, isUploading, onClose]);

  const handleChooseFile = () => {
    fileInputRef.current?.click();
  };

  const selectFile = (selectedFile: File | null) => {
    setFile(selectedFile);
    if (!selectedFile) return;

    const assetType = inferRoadmapAssetType(selectedFile.type, selectedFile.name).toUpperCase();
    if (["PDF", "DOCX", "IMAGE", "VIDEO"].includes(assetType)) {
      setKind(assetType);
    }

    if (!title) {
      const name = selectedFile.name.replace(/\.[^/.]+$/, "");
      setTitle(name);
      setTimeout(() => titleInputRef.current?.focus(), 50);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) {
      selectFile(f);
    }
  };

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files && e.target.files[0] ? e.target.files[0] : null;
    selectFile(f);
  };

  const handleOverlayClick = (e: React.MouseEvent) => {
    if (e.target === overlayRef.current && !isUploading) onClose();
  };

  if (!open) return null;

  return (
    <div
      ref={overlayRef}
      onMouseDown={handleOverlayClick}
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/50 backdrop-blur-sm"
      aria-modal="true"
      role="dialog"
      aria-labelledby={dialogTitleId}
    >
      <div className="bg-white rounded-xl shadow-lg w-full max-w-md mx-4 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-ink-100">
          <h3 id={dialogTitleId} className="text-ink-900 font-semibold text-base">{heading}</h3>
          {subheading && <p className="mt-1 text-sm text-ink-500">{subheading}</p>}
        </div>

        <div className="p-6 space-y-5">
          {allowExternalUrl && <div className="flex gap-2" role="group" aria-label="Resource source">
            <button type="button" aria-pressed={sourceMode === "file"} onClick={() => { setSourceMode("file"); setKind("PDF"); }} className="rounded-lg border border-ink-200 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">Upload file</button>
            <button type="button" aria-pressed={sourceMode === "url"} onClick={() => { setSourceMode("url"); setKind("REFERENCE"); }} className="rounded-lg border border-ink-200 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">External URL</button>
          </div>}
          {sourceMode === "file" ? <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={handleChooseFile}
            className={`relative border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all duration-300 ${
              isDragging
                ? "border-primary-500 bg-primary-50 scale-[1.02]"
                : file
                ? "border-green-400 bg-green-50"
                : "border-ink-300 bg-ink-50 hover:border-primary-400 hover:bg-primary-50/50"
            }`}
          >
            {file ? (
              <div className="flex flex-col items-center gap-3">
                <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center">
                  <FaCheck className="w-6 h-6 text-green-500" />
                </div>
                <div>
                  <p className="font-medium text-ink-800">{file.name}</p>
                  <p className="text-sm text-ink-500">{(file.size / 1024).toFixed(1)} KB</p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFile(null);
                  }}
                  className="text-sm text-red-500 hover:text-red-600 flex items-center gap-1"
                >
                  <FaTimes className="w-3 h-3" />
                  Remove file
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3">
                <div className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors ${
                  isDragging ? "bg-primary-100" : "bg-ink-200"
                }`}>
                  <FaCloudUploadAlt className={`w-7 h-7 transition-colors ${
                    isDragging ? "text-primary-500" : "text-ink-400"
                  }`} />
                </div>
                <div>
                  <p className="font-medium text-ink-700">
                    {isDragging ? "Drop your file here" : "Drag & drop your file here"}
                  </p>
                  <p className="text-sm text-ink-500 mt-1">or click to browse</p>
                </div>
                <span className="px-3 py-1 bg-ink-200 text-ink-600 text-xs rounded-full">
                  Supported file types
                </span>
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={onFileChange}
              accept={accept}
            />
          </div> : <label className="block text-sm font-medium text-ink-700">External URL<input type="url" value={externalUrl} onChange={(event) => setExternalUrl(event.target.value)} placeholder="https://example.com/resource" className="mt-2 w-full rounded-xl border border-ink-200 p-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500" /></label>}

          {/* Title Input */}
          <div>
            <label className="block text-sm font-medium text-ink-700 mb-2">
              Resource Name
            </label>
            <div className="relative">
              <FaFile className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-400" />
              <input
                ref={titleInputRef}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={isUploading}
                className="w-full pl-10 pr-4 py-3 border border-ink-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all disabled:bg-ink-100 disabled:cursor-not-allowed"
                placeholder="Enter a name for this resource"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium text-ink-700">Resource type
              <select aria-label="Resource type" value={kind} onChange={(event) => setKind(event.target.value)} className="mt-1 w-full rounded-lg border border-ink-200 bg-white p-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
                <option value="PDF">PDF</option><option value="DOCX">DOCX</option><option value="IMAGE">Image</option><option value="VIDEO">Video</option><option value="REFERENCE">Reference</option>
              </select>
            </label>
            <label className="text-sm font-medium text-ink-700">Purpose
              <select aria-label="Resource purpose" value={purpose} onChange={(event) => setPurpose(event.target.value)} className="mt-1 w-full rounded-lg border border-ink-200 bg-white p-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
                <option value="LESSON">Lesson</option><option value="PRACTICE">Practice</option><option value="REFERENCE">Reference</option>
              </select>
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm text-ink-700">
            <input type="checkbox" checked={required} onChange={(event) => setRequired(event.target.checked)} className="rounded border-ink-300 text-primary-600 focus-visible:ring-2 focus-visible:ring-primary-500" />
            Required learning material
          </label>

          {/* Upload Progress */}
          {isUploading && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-ink-600" role="status">Uploading...</span>
                {typeof uploadProgress === "number" && <span className="text-primary-600 font-medium">{uploadProgress}%</span>}
              </div>
              <div className="h-2 bg-ink-200 rounded-full overflow-hidden" role="progressbar" aria-label="Resource upload progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={typeof uploadProgress === "number" ? uploadProgress : undefined}>
                <div
                  className={`h-full bg-primary-500 rounded-full transition-all duration-300 relative ${typeof uploadProgress === "number" ? "" : "w-1/3 animate-pulse"}`}
                  style={typeof uploadProgress === "number" ? { width: `${uploadProgress}%` } : undefined}
                >
                  {typeof uploadProgress === "number" && <div className="absolute inset-0 bg-white/30 animate-shimmer"></div>}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-ink-50 border-t border-ink-100 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isUploading}
            className="px-5 py-2.5 rounded-xl text-sm font-medium text-ink-700 bg-white border border-ink-200 hover:bg-ink-100 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isUploading || (sourceMode === "file" ? !file : !externalUrl.trim())}
            className="px-5 py-2.5 rounded-xl text-sm font-medium border border-ink-900 text-ink-900 hover:bg-ink-900 hover:text-white transition-all shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
                {isUploading ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                Uploading...
              </>
            ) : (
              <>
                <FaCloudUploadAlt className="w-4 h-4" />
                {okLabel}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
