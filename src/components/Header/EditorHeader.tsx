import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { FaRegEdit } from "react-icons/fa";
import { FiDownload, FiUpload } from "react-icons/fi";
import { IoEyeOutline } from "react-icons/io5";
import { PiDotsThreeBold } from "react-icons/pi";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import Access from "../../features/roadmap/components/access/Access";
import EditRoadmapInfoModal from "../../features/roadmap/components/form/EditRoadmapInfoModal";
import type { RoadmapInfo, RoadmapResponse } from "../../types/dto/roadmap.dto";
import { useHocuspocusContext } from "../../features/roadmap/context/HocuspocusContext";
import {
  buildRoadmapExportFile,
  buildRoadmapFromImport,
  downloadRoadmapJsonFile,
  parseRoadmapImportText,
} from "../../features/roadmap/utils/roadmap-import";

interface EditorHeaderProps {
  roadmap: RoadmapResponse;
  setRoadmap: (roadmap: RoadmapResponse) => void;
}

function EditorHeader({ roadmap, setRoadmap }: EditorHeaderProps) {
  const navigate = useNavigate();
  const [openAcess, setOpenAcess] = useState(false);
  const [openEditorInfor, setOpenEditorInfor] = useState(false);
  const [openLiveViewModal, setOpenLiveViewModal] = useState(false);
  const [isLiveViewReady, setIsLiveViewReady] = useState(false);
  const [roadmapInfo, setRoadmapInfo] = useState<RoadmapInfo | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const { provider, nodesMap, edgesMap, roadmapInfoMap } =
    useHocuspocusContext();


  const handleExportRoadmap = useCallback(() => {
    if (!nodesMap || !edgesMap) {
      toast.error("The roadmap editor is still loading. Please try again in a moment.");
      return;
    }

    const currentRoadmapInfo = {
      name: roadmapInfo?.name ?? roadmap.name,
      description: roadmapInfo?.description ?? roadmap.description ?? "",
    };

    const exportFile = buildRoadmapExportFile({
      roadmapInfo: currentRoadmapInfo,
      nodes: Array.from(nodesMap.values()),
      edges: Array.from(edgesMap.values()),
    });

    downloadRoadmapJsonFile(exportFile, currentRoadmapInfo.name);
    toast.success("Roadmap exported to JSON successfully.");
  }, [edgesMap, nodesMap, roadmap.description, roadmap.name, roadmapInfo]);

  const handleOpenLiveView = useCallback(() => {
    setIsLiveViewReady(false);
    setOpenLiveViewModal(true);
  }, []);

  const handleConfirmLiveView = useCallback(() => {
    setOpenLiveViewModal(false);
    navigate(`/roadmap/${roadmap.id}`);
  }, [navigate, roadmap.id]);

  const handleImportRoadmap = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];

      if (!file) {
        return;
      }

      try {
        if (!provider || !nodesMap || !edgesMap || !roadmapInfoMap) {
          throw new Error(
            "The roadmap editor is still loading. Please try again in a moment.",
          );
        }

        if (
          (nodesMap.size > 0 || edgesMap.size > 0) &&
          !window.confirm(
            "Importing a file will replace the current roadmap canvas. Continue?",
          )
        ) {
          return;
        }

        const importedFile = parseRoadmapImportText(await file.text());
        const importedRoadmap = buildRoadmapFromImport(importedFile, {
          category: roadmapInfo?.category ?? roadmap.category,
        });

        provider.document.transact(() => {
          nodesMap.clear();
          edgesMap.clear();

          importedRoadmap.nodes.forEach((node) => {
            nodesMap.set(node.nodeId, node);
          });
          importedRoadmap.edges.forEach((edge) => {
            edgesMap.set(edge.edgeId, edge);
          });
          roadmapInfoMap.set("roadmapInfo", importedRoadmap.roadmapInfo);
        });

        setRoadmap({
          ...roadmap,
          name: importedRoadmap.roadmapInfo.name,
          description: importedRoadmap.roadmapInfo.description,
          nodes: importedRoadmap.nodes,
          edges: importedRoadmap.edges,
        });

        toast.success(
          `Imported ${importedRoadmap.nodes.length} nodes and ${importedRoadmap.edges.length} edges from ${file.name}.`,
        );
      } catch (error) {
        console.error("Failed to import roadmap file:", error);
        toast.error(
          error instanceof Error
            ? error.message
            : "Failed to import the roadmap file.",
        );
      } finally {
        event.target.value = "";
      }
    },
    [
      provider,
      nodesMap,
      edgesMap,
      roadmapInfoMap,
      roadmapInfo?.category,
      roadmap,
      setRoadmap,
    ],
  );

  useEffect(() => {
    if (!openLiveViewModal) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setIsLiveViewReady(true);
    }, 3000);

    return () => {
      window.clearTimeout(timer);
    };
  }, [openLiveViewModal]);

  useEffect(() => {
    if (!roadmapInfoMap) return;

    const roadmapInfoObserver = () => {
      setRoadmapInfo(roadmapInfoMap.get("roadmapInfo") ?? null);
    };

    roadmapInfoObserver();

    roadmapInfoMap.observe(roadmapInfoObserver);

    return () => {
      roadmapInfoMap.unobserve(roadmapInfoObserver);
    };
  }, [roadmapInfoMap]);

  return (
    <div className="py-3 px-4 bg-white border-b border-ink-200 flex flex-row justify-between items-center flex-wrap shadow-sm">
      {openAcess && (
        <div
          className="fixed inset-0 bg-black/50 z-[199]"
          onClick={() => setOpenAcess(false)}
        ></div>
      )}
      {openAcess && (
        <div className="fixed z-[200] inset-0 flex items-center justify-center">
          <Access
            roadmapId={roadmap.id}
            setOpen={setOpenAcess}
          />
        </div>
      )}
      <div className="flex flex-col gap-0.5">
        <div className="flex flex-row gap-2 items-center">
          <h1 className="font-bold text-lg text-ink-800">
            {roadmapInfo?.name || "Untitled Roadmap"}
          </h1>
          <button
            className="p-1.5 rounded-lg hover:bg-ink-100 transition-colors"
            onClick={() => setOpenEditorInfor(!openEditorInfor)}
          >
            <FaRegEdit className="w-4 h-4 text-ink-500" />
          </button>
          <button className="p-1.5 rounded-lg hover:bg-ink-100 transition-colors">
            <PiDotsThreeBold className="w-4 h-4 text-ink-500" />
          </button>
        </div>
        <p className="text-sm text-ink-500 line-clamp-1 max-w-md">
          {roadmapInfo?.description && roadmapInfo.description.length > 80
            ? roadmapInfo?.description.slice(0, 80) + "..."
            : roadmapInfo?.description || "No description"}
        </p>
      </div>
      <div className="flex flex-row gap-3 items-center">
        <input
          ref={importInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={handleImportRoadmap}
        />
        <button
          onClick={handleExportRoadmap}
          className="flex items-center gap-2 px-4 py-2 border border-emerald-200 text-emerald-700 text-sm font-medium rounded-lg hover:bg-emerald-50 transition-colors shadow-sm"
        >
          <FiDownload className="w-4 h-4" />
          Export JSON
        </button>
        <button
          onClick={() => importInputRef.current?.click()}
          className="flex items-center gap-2 px-4 py-2 border border-primary-200 text-primary-700 text-sm font-medium rounded-lg hover:bg-primary-50 transition-colors shadow-sm"
        >
          <FiUpload className="w-4 h-4" />
          Import JSON
        </button>
        <button
          onClick={handleOpenLiveView}
          className="flex items-center gap-2 px-4 py-2 border border-ink-900 text-ink-900 text-sm font-medium rounded-lg hover:bg-ink-900 hover:text-white transition-colors shadow-sm"
        >
          <IoEyeOutline className="w-4 h-4" />
          Live View
        </button>
      </div>
      {openLiveViewModal && (
        <>
          <div
            className="fixed inset-0 bg-black/50 z-[209]"
            onClick={() => setOpenLiveViewModal(false)}
          ></div>
          <div className="fixed inset-0 z-[210] flex items-center justify-center px-4">
            <div className="w-full max-w-md rounded-2xl border border-ink-200 bg-white p-6 shadow-xl">
              <div className="flex items-start gap-3">
                <div className="rounded-full bg-amber-50 p-2 text-amber-700">
                  <IoEyeOutline className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-ink-900">Preparing Live View</h2>
                  <p className="mt-2 text-sm leading-relaxed text-ink-600">
                    Recent edits are syncing to the server. Please wait 3 seconds,
                    then click the button to open the roadmap view.
                  </p>
                </div>
              </div>
              {/* Progress bar */}
              <div className="mt-5">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink-100">
                  {!isLiveViewReady && (
                    <div
                      className="h-full rounded-full bg-amber-400"
                      style={{
                        animation: "liveview-progress 3s linear forwards",
                      }}
                    />
                  )}
                  {isLiveViewReady && (
                    <div className="h-full w-full rounded-full bg-emerald-400" />
                  )}
                </div>
                <p className="mt-1.5 text-right text-xs text-ink-400">
                  {isLiveViewReady ? "Ready!" : "Syncing…"}
                </p>
              </div>

              <div className="mt-4 flex justify-end gap-3">
                <button
                  onClick={() => setOpenLiveViewModal(false)}
                  className="rounded-lg border border-ink-200 px-4 py-2 text-sm font-medium text-ink-700 transition-colors hover:bg-ink-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmLiveView}
                  disabled={!isLiveViewReady}
                  className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors ${
                    isLiveViewReady
                      ? "bg-ink-900 hover:bg-ink-800"
                      : "cursor-not-allowed bg-ink-300"
                  }`}
                >
                  {!isLiveViewReady && (
                    <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  )}
                  {isLiveViewReady ? "Open Live View" : "Please wait…"}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
      {openEditorInfor && (
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[120]">
          <EditRoadmapInfoModal
            roadmapInfo={roadmapInfo}
            roadmapInfoMap={roadmapInfoMap}
            setOpen={setOpenEditorInfor}
          />
        </div>
      )}
      {openEditorInfor && (
        <div
          className="fixed inset-0 bg-black/50 z-[119]"
          onClick={() => setOpenEditorInfor(false)}
        ></div>
      )}
    </div>
  );
}

export default EditorHeader;
