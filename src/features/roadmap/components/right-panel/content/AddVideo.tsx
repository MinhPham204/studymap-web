import type { Editor } from "@tiptap/core";
import { useRef, useState } from "react";
import { toast } from "react-toastify";
import { uploadRoadmapAsset } from "../../../utils/roadmap-upload";
import { useAppSelector } from "../../../../../store/hooks";

function AddVideo({ editor }: { editor: Editor }) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const roadmapId = useAppSelector((state) => state.roadmap.editor.roadmapId);

  const handleVideoChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";

    if (!file) return;

    setIsUploading(true);
    const toastId = toast.loading("Uploading video...");

    try {
      const upload = await uploadRoadmapAsset(file, undefined, roadmapId ?? undefined, 'NODE_INLINE_MEDIA');
      editor.commands.setVideo({
        src: upload.url,
        controls: true,
        width: "33.33%",
        align: "center",
      });

      toast.update(toastId, {
        render: "Video uploaded successfully.",
        type: "success",
        isLoading: false,
        autoClose: 2000,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Video upload failed.";

      toast.update(toastId, {
        render: message,
        type: "error",
        isLoading: false,
        autoClose: 3000,
      });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div>
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
        style={{ display: "none" }}
        onChange={handleVideoChange}
      />

      <button
        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-ink-700 transition-colors hover:bg-primary-50 hover:text-primary-600 disabled:cursor-not-allowed disabled:opacity-60"
        disabled={isUploading}
        onClick={() => {
          fileInputRef.current?.click();
        }}
      >
        {isUploading ? "Uploading..." : "Video"}
      </button>
    </div>
  );
}

export default AddVideo;
