import { toPng } from "html-to-image";
import { useRef } from "react";
import { toast } from "react-toastify";
import { dataURLtoFile } from "../utils/convert-data";
import { RoadmapService } from "../../../service/roadmap.service";
import { RoadmapSnapshotContext } from "./RoadmapSnapshotContext";
import { useAppSelector } from "../../../store/hooks";
import { uploadRoadmapAsset } from "../utils/roadmap-upload";

export function RoadmapSnapshotProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const viewportRef = useRef<HTMLElement | null>(null);
  const roadmapId = useAppSelector((state) => state.roadmap.editor.roadmapId);

  const registerViewport = (el: HTMLElement | null) => {
    viewportRef.current = el;
  };

  const capture = async () => {
    const viewportElement = viewportRef.current;
    if (!viewportElement || !roadmapId) return;

    const toastId = toast.loading("Uploading roadmap cover image...");

    try {
      const dataUrl = await toPng(viewportElement, {
        backgroundColor: "#ffffff",
        pixelRatio: 2,
      });

      const file = dataURLtoFile(dataUrl, "roadmap.png");
      const upload = await uploadRoadmapAsset(file, `roadmap-${roadmapId}-cover`, roadmapId, 'ROADMAP_IMAGE');

      toast.update(toastId, {
        render: "Saving roadmap cover...",
        isLoading: true,
      });

      const response = await RoadmapService.updateImageOfRoadmap(roadmapId, {
        imageUrl: upload.url,
      });

      if (!response.result?.imageUrl) {
        throw new Error("Roadmap image update did not return an image URL.");
      }

      toast.update(toastId, {
        render: "Roadmap cover updated successfully.",
        type: "success",
        isLoading: false,
        autoClose: 2000,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to update roadmap cover.";

      toast.update(toastId, {
        render: message,
        type: "error",
        isLoading: false,
        autoClose: 3000,
      });
    }
  };

  return (
    <RoadmapSnapshotContext.Provider value={{ registerViewport, capture }}>
      {children}
    </RoadmapSnapshotContext.Provider>
  );
}
