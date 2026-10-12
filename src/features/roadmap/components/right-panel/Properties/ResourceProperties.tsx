import type { XYPosition } from "@xyflow/react";
import { useState, type CSSProperties } from "react";
import { toast } from "react-toastify";
import type { NodeData, Resource } from "../../../../../types/Node";
import { useUpdateNode } from "../../../hooks/useUpdateNode";
import BackgroundNode from "./BackgroundNode";
import BorderNode from "./BorderNode";
import AddResourceModal, {
  type ResourceResult,
} from "./components/AddResource";
import TextAlign from "./components/TextAlign";
import TextColor from "./components/TextColor";
import Dimension from "./Dimension";
import TextSize from "./TextSize";
import { FaFilePdf, FaPlus, FaTrash, FaExternalLinkAlt } from "react-icons/fa";
import { HiOutlineDocumentText } from "react-icons/hi";
import { uploadRoadmapAsset } from "../../../utils/roadmap-upload";
import { useAppSelector } from "../../../../../store/hooks";

interface PropertiesProps {
  id: string;
  data: NodeData;
  position: XYPosition;
  measured?: { width?: number; height?: number };
  style: CSSProperties | undefined;
}

function ResourceProperties({
  id,
  data,
  position,
  measured,
  style,
}: PropertiesProps) {
  const updateNode = useUpdateNode();
  const roadmapId = useAppSelector((state) => state.roadmap.editor.roadmapId);
  const [tempLabel, setTempLabel] = useState(data?.label ?? "");
  const [prevLabel, setPreLabel] = useState(data?.label ?? "");

  const [openResource, setOpenResource] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const handlePositionChange = (position: { x: number; y: number }) => {
    updateNode(id, (node) => ({
      ...node,
      position: {
        x: position.x ?? node.position.x,
        y: position.y ?? node.position.y,
      },
    }));
  };

  const handleSetBgColor = (color: string) => {
    console.log("background-node: ", color);
    updateNode(id, (node) => ({
      ...node,
      style: {
        ...node.style,
        backgroundColor: color,
      },
    }));
  };
  const handleSetBorderColor = (color: string) => {
    updateNode(id, (node) => ({
      ...node,
      style: {
        ...node.style,
        borderColor: color,
      },
    }));
  };
  const handleSetTextSize = (size: string | number) => {
    updateNode(id, (node) => ({
      ...node,
      style: {
        ...node.style,
        fontSize: size,
      },
    }));
  };
  const handleSetTextAlign = (
    align: "left" | "center" | "right" | "justify",
  ) => {
    updateNode(id, (node) => ({
      ...node,
      style: {
        ...node.style,
        textAlign: align,
      },
    }));
  };
  const handleSetTextColor = (color: string) => {
    updateNode(id, (node) => ({
      ...node,
      style: {
        ...node.style,
        color: color,
      },
    }));
  };
  const handleMeasuredChange = (measured: { w: number; h: number }) => {
    updateNode(id, (node) => ({
      ...node,
      measured: {
        width: measured.w ?? node.measured?.width,
        height: measured.h ?? node.measured?.height,
      },
    }));
  };
  const handleAddFile = async (resource: ResourceResult) => {
    if (!resource.file) return;

    const toastId = toast.loading("Uploading node resource...");
    let progressInterval: ReturnType<typeof setInterval> | null = null;

    try {
      setIsUploading(true);
      setUploadProgress(0);

      progressInterval = setInterval(() => {
        setUploadProgress((prev) => {
          if (prev >= 90) {
            if (progressInterval) {
              clearInterval(progressInterval);
            }
            return prev;
          }
          return prev + 10;
        });
      }, 200);

      const upload = await uploadRoadmapAsset(resource.file, undefined, roadmapId ?? undefined, 'NODE_RESOURCE');

      if (progressInterval) {
        clearInterval(progressInterval);
      }

      setUploadProgress(100);

      const newResource = {
        title: resource.title,
        url: upload.url,
      } as Resource;

      updateNode(id, (node) => {
        const currentResources = (node.data?.resources || []) as Resource[];
        return {
          ...node,
          data: {
            ...node.data,
            resources: [...currentResources, newResource],
          },
        };
      });

      toast.update(toastId, {
        render: "Node resource uploaded successfully.",
        type: "success",
        isLoading: false,
        autoClose: 2000,
      });

      setTimeout(() => {
        setIsUploading(false);
        setUploadProgress(0);
        setOpenResource(false);
      }, 300);
    } catch (err) {
      if (progressInterval) {
        clearInterval(progressInterval);
      }

      const message =
        err instanceof Error ? err.message : "Node resource upload failed.";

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

  function removeResource(id: string, index: number) {
    updateNode(id, (node) => {
      const resources = ((node.data.resources || []) as Resource[]).filter(
        (_, i) => i !== index,
      );
      return {
        ...node,
        data: {
          ...node.data,
          resources,
        },
      };
    });
  }

  const safeTextAlign = ((): "left" | "center" | "right" | "justify" => {
    const a = style?.textAlign as string | undefined;
    if (a === "left" || a === "center" || a === "right" || a === "justify") {
      return a;
    }
    return "center";
  })();

  return (
    <div className="flex flex-col gap-4">
      <div>
        <div>
          <div className="font-thin text-sm text-ink-600 text-[14px]">
            LABEL
          </div>
          <input
            value={tempLabel}
            onChange={(e) => {
              setTempLabel(e.target.value);
            }}
            onBlur={() => {
              const v = tempLabel.trim();
              if (!v) {
                setTempLabel(prevLabel);
                return;
              }
              updateNode(id, (node) => ({
                ...node,
                data: { ...node.data, label: v },
              }));
            }}
            onFocus={() => {
              setPreLabel(tempLabel);
            }}
            className="w-full p-2 border border-ink-300 rounded-md mt-1"
          />
        </div>
      </div>

      <Dimension
        measured={measured}
        position={position}
        onPositionChange={handlePositionChange}
        onMeasuredChange={handleMeasuredChange}
      />
      <div>
        <div className="font-thin text-sm text-ink-600 text-[14px] mb-2">
          RESOURCES
        </div>
        <div className="space-y-2">
          {data.resources && data.resources.length > 0 ? (
            data.resources.map((r, i) => (
              <div
                key={i}
                className="group flex items-center gap-3 p-3 bg-ink-50 border border-ink-200 rounded-xl hover:border-primary-300 hover:shadow-sm transition-all duration-200"
              >
                <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <FaFilePdf className="w-5 h-5 text-red-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-medium text-ink-800 hover:text-primary-600 transition-colors truncate block"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {r.title}
                  </a>
                  <p className="text-xs text-ink-400">PDF Document</p>
                </div>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 text-ink-400 hover:text-primary-500 hover:bg-primary-50 rounded-lg transition-colors"
                    onClick={(e) => e.stopPropagation()}
                    title="Open in new tab"
                  >
                    <FaExternalLinkAlt className="w-3.5 h-3.5" />
                  </a>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      removeResource(id, i);
                    }}
                    className="p-2 text-ink-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                    type="button"
                    title="Remove resource"
                  >
                    <FaTrash className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="flex flex-col items-center justify-center py-6 text-center bg-ink-50 rounded-xl border-2 border-dashed border-ink-200">
              <HiOutlineDocumentText className="w-10 h-10 text-ink-300 mb-2" />
              <p className="text-sm text-ink-500">No resources yet</p>
              <p className="text-xs text-ink-400">
                Add PDF files to this node
              </p>
            </div>
          )}
        </div>
      </div>
      <BackgroundNode
        color={style?.backgroundColor || "#fbbf24"}
        onChange={handleSetBgColor}
      />
      <BorderNode
        color={style?.borderColor || "#000000"}
        onChange={handleSetBorderColor}
      />
      <TextColor
        color={style?.color || "#000000"}
        onChange={handleSetTextColor}
      />
      <TextSize
        textSize={style?.fontSize || 14}
        onTextSizeChange={handleSetTextSize}
      />
      <TextAlign textAlign={safeTextAlign} onChange={handleSetTextAlign} />

      {/* Add resource */}
      <div>
        <button
          onClick={() => setOpenResource(true)}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-ink-900 text-white font-medium hover:bg-ink-800 transition-all shadow-md hover:shadow-lg"
        >
          <FaPlus className="w-4 h-4" />
          Add Resource
        </button>

        <AddResourceModal
          open={openResource}
          onClose={() => {
            if (!isUploading) {
              setOpenResource(false);
            }
          }}
          onSubmit={handleAddFile}
          accept="application/pdf"
          initialTitle=""
          heading="Add Node Resource"
          subheading="Upload a file and store its access link on this node"
          isUploading={isUploading}
          uploadProgress={uploadProgress}
        />
      </div>
    </div>
  );
}

export default ResourceProperties;
