import { useState, useEffect } from "react";
import type { Editor } from "@tiptap/react";
import { toast } from "react-toastify";
import { uploadRoadmapAsset } from "../../../utils/roadmap-upload";
import { useAppSelector } from "../../../../../store/hooks";

// Interface cho props của component
interface AddImageProps {
  editor: Editor | null;
  onClose: (close: boolean) => void;
}

interface PreviewImage {
  id: string;
  src: string;
  file: File;
}

function AddImage({ editor, onClose }: AddImageProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [previewImages, setPreviewImages] = useState<PreviewImage[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const roadmapId = useAppSelector((state) => state.roadmap.editor.roadmapId);

  const [isAnimating, setIsAnimating] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    setIsAnimating(true);
  }, []);

  if (!editor) return null;

  const handleFiles = (files: FileList) => {
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith("image/")) return;

      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          const newImage: PreviewImage = {
            id: `img-${Date.now()}-${Math.random()}`, // Tạo ID duy nhất
            src: reader.result,
            file: file,
          };
          setPreviewImages((prev) => [...prev, newImage]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  };

  // Xử lý sự kiện chọn file từ input
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files.length > 0) {
      handleFiles(e.target.files);
      // Reset input để có thể chọn lại file giống nhau
      e.target.value = "";
    }
  };

  //  Xóa 1 ảnh xem trước
  const handleRemoveImage = (idToRemove: string) => {
    setPreviewImages((prev) => prev.filter((image) => image.id !== idToRemove));
  };

  const handleClose = () => {
    if (isClosing || isUploading) return;

    setIsClosing(true);
    setPreviewImages([]);
    setIsAnimating(false);

    setTimeout(() => {
      onClose(false);
    }, 300);
  };

  const handleSubmit = async () => {
    if (previewImages.length === 0) {
      handleClose();
      return;
    }

    setIsUploading(true);
    const toastId = toast.loading(
      previewImages.length > 1 ? "Uploading images..." : "Uploading image...",
    );

    let insertPos = editor.state.selection.from;
    let uploadedCount = 0;
    let failedCount = 0;

    for (const image of previewImages) {
      try {
        const upload = await uploadRoadmapAsset(image.file, undefined, roadmapId ?? undefined, 'NODE_INLINE_MEDIA');
        editor
          .chain()
          .focus()
          .insertContentAt(insertPos, {
            type: "imageNode",
            attrs: {
              id: image.id,
              src: upload.url,
              width: "50%",
              caption: upload.originalName,
            },
          })
          .run();

        insertPos = insertPos + 1;
        uploadedCount += 1;
      } catch (err) {
        failedCount += 1;
        console.error(err);
      }
    }

    if (failedCount === 0) {
      toast.update(toastId, {
        render:
          uploadedCount > 1
            ? `Uploaded ${uploadedCount} images successfully.`
            : "Image uploaded successfully.",
        type: "success",
        isLoading: false,
        autoClose: 2000,
      });
      setIsUploading(false);
      handleClose();
      return;
    }

    toast.update(toastId, {
      render:
        uploadedCount > 0
          ? `Uploaded ${uploadedCount} image(s), but ${failedCount} upload(s) failed.`
          : "Image upload failed.",
      type: uploadedCount > 0 ? "warning" : "error",
      isLoading: false,
      autoClose: 3000,
    });
    setIsUploading(false);
  };

  const handleCancel = () => {
    handleClose();
  };

  return (
    // Lớp nền mờ cho modal
    <div
      className={`
        fixed inset-0 z-50 flex items-start mt-5 justify-center
        transition-opacity duration-300 ease-in-out
        ${isAnimating ? "opacity-100" : "opacity-0"}
      `}
      onClick={handleCancel}
    >
      <div
        className={`
          relative bg-white rounded-lg shadow-xl transition-all w-full max-w-lg
          duration-300 ease-out
          ${
            isAnimating
              ? "opacity-100 translate-y-0"
              : "opacity-0 -translate-y-20"
          }
        `}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drop zone */}
        <div
          className={`p-6 border-2 border-dashed rounded-t-lg text-center transition-colors
                     ${
                       isDragging
                         ? "border-purple-500 bg-purple-50"
                         : "border-ink-300"
                     }`}
          onDragEnter={(e: React.DragEvent<HTMLDivElement>) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(true);
          }}
          onDragOver={(e: React.DragEvent<HTMLDivElement>) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onDragLeave={(e: React.DragEvent<HTMLDivElement>) => {
            e.preventDefault();
            e.stopPropagation();
            if (e.currentTarget.contains(e.relatedTarget as Node)) {
              return;
            }
            setIsDragging(false);
          }}
          onDrop={handleDrop}
        >
          <input
            type="file"
            accept="image/*"
            className="hidden"
            id="file-upload"
            onChange={handleFileSelect}
            multiple // Allow multiple file selection
          />
          <label htmlFor="file-upload" className="cursor-pointer">
            <p className="text-ink-700">Drag and drop images here</p>
            <p className="text-sm text-ink-500">or</p>
            <span className="font-medium text-purple-600">
              Click to select files
            </span>
          </label>
        </div>

        {/* Preview area */}
        {previewImages.length > 0 && (
          <div className="p-4 border-t border-ink-200 max-h-60 overflow-y-auto">
            <p className="font-semibold mb-2">Selected images:</p>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
              {previewImages.map((image) => (
                <div key={image.id} className="relative aspect-square">
                  <img
                    src={image.src}
                    alt="Preview"
                    className="w-full h-full object-cover rounded shadow-sm"
                  />
                  <button
                    onClick={() => handleRemoveImage(image.id)}
                    disabled={isUploading}
                    className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full 
                               w-5 h-5 flex items-center justify-center text-xs font-bold
                               hover:bg-red-700 transition-colors disabled:bg-red-300"
                    title="Remove image"
                  >
                    X
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Action buttons */}
        <div className="flex justify-end gap-3 p-4 bg-ink-50 rounded-b-lg">
          <button
            type="button"
            className="px-4 py-2 border border-ink-300 text-ink-800 rounded-md text-sm
                       hover:border-ink-900 hover:text-ink-900 transition-colors disabled:opacity-50"
            onClick={handleCancel}
            disabled={isUploading}
          >
            Cancel
          </button>
          <button
            type="button"
            className="px-4 py-2 border border-ink-900 text-ink-900 rounded-md text-sm
                       hover:bg-ink-900 hover:text-white transition-colors
                       disabled:border-ink-300 disabled:text-ink-400 disabled:cursor-not-allowed"
            onClick={handleSubmit}
            disabled={previewImages.length === 0 || isUploading}
          >
            {isUploading ? "Uploading..." : "OKE"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default AddImage;
