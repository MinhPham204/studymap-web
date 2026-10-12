import { useState, useRef } from "react";
import { FiUpload, FiDownload, FiX } from "react-icons/fi";
import {
  downloadTemplate,
  type ImportColumnConfig,
} from "../../utils/excelUtils";

interface ExcelImportDialogProps {
  open: boolean;
  onClose: () => void;
  onUpload: (file: File) => void;
  title: string;
  columns: ImportColumnConfig[];
  templateFileName: string;
}

function ExcelImportDialog({
  open,
  onClose,
  onUpload,
  title,
  columns,
  templateFileName,
}: ExcelImportDialogProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleReset = () => {
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleClose = () => {
    handleReset();
    onClose();
  };

  const handleConfirm = () => {
    if (selectedFile) {
      onUpload(selectedFile);
      handleReset();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (
      !file.name.endsWith(".xlsx") &&
      !file.name.endsWith(".xls")
    ) return;
    setSelectedFile(file);
  };

  const handleDownloadTemplate = () => {
    downloadTemplate(columns, templateFileName);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={handleClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-[500px] max-h-[80vh] flex flex-col z-10">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200">
          <h3 className="text-lg font-semibold text-ink-800">{title}</h3>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-lg hover:bg-ink-100 transition-colors"
          >
            <FiX className="w-5 h-5 text-ink-500" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-auto px-6 py-4">
          {!selectedFile ? (
            <div>
              {/* Upload zone */}
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                className="border-2 border-dashed border-ink-300 rounded-xl p-8 text-center hover:border-primary-400 transition-colors cursor-pointer"
                onClick={() => fileInputRef.current?.click()}
              >
                <FiUpload className="w-10 h-10 mx-auto text-ink-400 mb-3" />
                <p className="text-ink-600 font-medium">
                  Click or drag an Excel file here
                </p>
                <p className="text-ink-400 text-sm mt-1">
                  Supports .xlsx and .xls files (max 5MB)
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  className="hidden"
                  onChange={handleFileChange}
                />
              </div>

              {/* Template download */}
              <div className="mt-4 text-center">
                <button
                  onClick={handleDownloadTemplate}
                  className="inline-flex items-center gap-1.5 text-primary-600 hover:text-primary-700 text-sm font-medium"
                >
                  <FiDownload className="w-4 h-4" />
                  Download Template
                </button>
              </div>
            </div>
          ) : (
            <div>
              {/* Selected file */}
              <div className="border border-ink-200 rounded-xl p-4">
                <p className="font-medium text-ink-800 mb-1">{selectedFile.name}</p>
                <p className="text-sm text-ink-500">
                  {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                </p>
              </div>

              <button
                onClick={handleReset}
                className="mt-3 w-full text-sm text-primary-600 hover:text-primary-700 font-medium"
              >
                Upload Different File
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-ink-200">
          <button
            onClick={handleClose}
            className="px-4 py-2 text-sm font-medium text-ink-600 border border-ink-200 rounded-lg hover:bg-ink-50 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={!selectedFile}
            className="px-4 py-2 text-sm font-medium border border-ink-900 text-ink-900 rounded-lg hover:bg-ink-900 hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {selectedFile ? "Upload & Import" : "Select a file"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ExcelImportDialog;
