import { useCallback, useEffect, useState } from "react";
import {
  FaExternalLinkAlt,
  FaFilePdf,
  FaPlus,
  FaRegImage,
  FaTrash,
  FaVideo,
} from "react-icons/fa";
import { HiOutlineDocumentText } from "react-icons/hi";
import { toast } from "react-toastify";
import { RoadmapService } from "../../../../service/roadmap.service";
import type { RoadmapResourceResponse } from "../../../../types/dto/roadmap.dto";
import AddResourceModal, {
  type ResourceResult,
} from "../right-panel/Properties/components/AddResource";
import { uploadRoadmapAsset } from "../../utils/roadmap-upload";

type RoadmapResourcesPanelProps = {
  roadmapId: string;
  canManage?: boolean;
  className?: string;
};

function RoadmapResourcesPanel({
  roadmapId,
  canManage = false,
  className = "",
}: RoadmapResourcesPanelProps) {
  const [resources, setResources] = useState<RoadmapResourceResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [openAddModal, setOpenAddModal] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const loadResources = useCallback(async (showErrorToast = false) => {
    setIsLoading(true);
    setLoadError(null);

    try {
      const response = await RoadmapService.getResources(roadmapId);
      setResources(response.result || []);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to load roadmap resources.";
      setLoadError(message);
      if (showErrorToast) {
        toast.error(message);
      }
    } finally {
      setIsLoading(false);
    }
  }, [roadmapId]);

  useEffect(() => {
    void loadResources();
  }, [loadResources]);

  const handleAddResource = async (resource: ResourceResult) => {
    if (!resource.file) return;

    const toastId = toast.loading("Uploading roadmap resource...");
    let progressInterval: ReturnType<typeof setInterval> | null = null;

    try {
      setIsUploading(true);
      setUploadProgress(0);

      progressInterval = setInterval(() => {
        setUploadProgress((prev) => {
          if (prev >= 70) {
            return prev;
          }
          return prev + 10;
        });
      }, 200);

      let upload;
      try {
        upload = await uploadRoadmapAsset(resource.file, undefined, roadmapId, 'ROADMAP_RESOURCE');
      } catch (error) {
        throw error instanceof Error
          ? error
          : new Error("Failed to upload roadmap resource file.");
      }

      if (progressInterval) {
        clearInterval(progressInterval);
      }

      setUploadProgress(85);
      toast.update(toastId, {
        render: "Saving roadmap resource...",
        isLoading: true,
      });

      const response = await RoadmapService.addResource(roadmapId, {
        url: upload.url,
        title: resource.title,
        type: upload.type,
        fileId: upload.fileId,
      });

      if (!response.result) {
        throw new Error("Roadmap resource persistence failed.");
      }

      setResources((prev) => [response.result as RoadmapResourceResponse, ...prev]);
      setUploadProgress(100);

      toast.update(toastId, {
        render: "Roadmap resource added successfully.",
        type: "success",
        isLoading: false,
        autoClose: 2000,
      });

      setTimeout(() => {
        setIsUploading(false);
        setUploadProgress(0);
        setOpenAddModal(false);
      }, 300);
    } catch (error) {
      if (progressInterval) {
        clearInterval(progressInterval);
      }

      const message =
        error instanceof Error
          ? error.message
          : "Failed to add roadmap resource.";

      toast.update(toastId, {
        render: message,
        type: "error",
        isLoading: false,
        autoClose: 3000,
      });

      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleRemoveResource = async (resourceId: string) => {
    const toastId = toast.loading("Removing roadmap resource...");
    setRemovingId(resourceId);

    try {
      await RoadmapService.removeResource(roadmapId, resourceId);
      setResources((prev) => prev.filter((resource) => resource.id !== resourceId));

      toast.update(toastId, {
        render: "Roadmap resource removed successfully.",
        type: "success",
        isLoading: false,
        autoClose: 2000,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to remove roadmap resource.";

      toast.update(toastId, {
        render: message,
        type: "error",
        isLoading: false,
        autoClose: 3000,
      });
    } finally {
      setRemovingId(null);
    }
  };

  const renderIcon = (type?: string) => {
    if (type === "pdf") {
      return <FaFilePdf className="w-4 h-4 text-red-500" />;
    }

    if (type === "image") {
      return <FaRegImage className="w-4 h-4 text-emerald-500" />;
    }

    if (type === "video") {
      return <FaVideo className="w-4 h-4 text-primary-500" />;
    }

    return <HiOutlineDocumentText className="w-4 h-4 text-ink-500" />;
  };

  return (
    <section className={`rounded-2xl border border-ink-200 bg-white shadow-sm ${className}`}>
      <div className="flex flex-col gap-4 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-ink-900">Roadmap Resources</h2>
            <p className="text-sm text-ink-500">
              Upload files to storage-service, then persist only their access links on the roadmap.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadResources(true)}
              className="rounded-xl border border-ink-200 px-3 py-2 text-sm font-medium text-ink-600 transition-colors hover:bg-ink-50"
            >
              Refresh
            </button>
            {canManage && (
              <button
                type="button"
                onClick={() => setOpenAddModal(true)}
                className="flex items-center gap-2 rounded-xl border border-ink-900 px-4 py-2 text-sm font-medium text-ink-900 transition-colors hover:bg-ink-900 hover:text-white"
              >
                <FaPlus className="w-3.5 h-3.5" />
                Add Resource
              </button>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="rounded-xl border border-dashed border-ink-200 bg-ink-50 px-4 py-8 text-center text-sm text-ink-500">
            Loading roadmap resources...
          </div>
        ) : loadError ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-6 text-sm text-red-600">
            {loadError}
          </div>
        ) : resources.length === 0 ? (
          <div className="rounded-xl border border-dashed border-ink-200 bg-ink-50 px-4 py-8 text-center">
            <HiOutlineDocumentText className="mx-auto mb-3 h-10 w-10 text-ink-300" />
            <p className="text-sm font-medium text-ink-600">No roadmap resources yet</p>
            <p className="mt-1 text-xs text-ink-400">
              {canManage
                ? "Upload files to attach reusable resources at the roadmap level."
                : "This roadmap does not have any shared resources yet."}
            </p>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {resources.map((resource) => (
              <div
                key={resource.id}
                className="flex items-start gap-3 rounded-xl border border-ink-200 bg-ink-50 p-4 transition-colors hover:border-ink-300"
              >
                <div className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-lg bg-white shadow-sm">
                  {renderIcon(resource.type)}
                </div>
                <div className="min-w-0 flex-1">
                  <a
                    href={resource.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block truncate text-sm font-semibold text-ink-800 transition-colors hover:text-primary-600"
                  >
                    {resource.title || resource.url}
                  </a>
                  <p className="mt-1 text-xs uppercase tracking-wide text-ink-400">
                    {resource.type || "file"}
                  </p>
                  {resource.addedAt && (
                    <p className="mt-2 text-xs text-ink-400">
                      Added {new Date(resource.addedAt).toLocaleDateString()}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <a
                    href={resource.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg p-2 text-ink-400 transition-colors hover:bg-primary-50 hover:text-primary-500"
                    title="Open resource"
                  >
                    <FaExternalLinkAlt className="h-3.5 w-3.5" />
                  </a>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => void handleRemoveResource(resource.id)}
                      disabled={removingId === resource.id}
                      className="rounded-lg p-2 text-ink-400 transition-colors hover:bg-red-50 hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-50"
                      title="Remove resource"
                    >
                      <FaTrash className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <AddResourceModal
        open={openAddModal}
        onClose={() => {
          if (!isUploading) {
            setOpenAddModal(false);
          }
        }}
        onSubmit={handleAddResource}
        initialTitle=""
        heading="Add Roadmap Resource"
        subheading="Upload to storage-service, then save the access link on this roadmap"
        isUploading={isUploading}
        uploadProgress={uploadProgress}
      />
    </section>
  );
}

export default RoadmapResourcesPanel;