import { FaTrash } from "react-icons/fa";
import { TbArrowNarrowRight } from "react-icons/tb";
import { useReactFlow, type Edge } from "@xyflow/react";
import { toast } from "react-toastify";
import { useAppDispatch } from "../../../../store/hooks";
import { setSelectedComponent } from "../../../../store/slices/roadmap/editorSlice";
import { useHocuspocusContext } from "../../context/HocuspocusContext";
import { useUndoRedoContext } from "../../context/UndoRedoContext";
import EdgeProperties from "./Properties/EdgeProperties";

type RightEdgePanelProps = {
  id: string;
  edge?: Edge;
};

export default function RightEdgePanel(prop: RightEdgePanelProps) {
  const { setEdges, getNode } = useReactFlow();
  const { edgesMap } = useHocuspocusContext();
  const { takeSnapshot } = useUndoRedoContext();
  const dispatch = useAppDispatch();

  const handleDeleteEdge = () => {
    if (!edgesMap) {
      setEdges((edges) => edges.filter((edge) => edge.id !== prop.id));
    } else {
      takeSnapshot();
      edgesMap.delete(prop.id);
    }

    dispatch(setSelectedComponent({ id: null, type: null }));
    toast.success("Edge removed successfully.");
  };

  const currentEdge = prop.edge;
  const sourceNode = currentEdge ? getNode(currentEdge.source) : null;
  const targetNode = currentEdge ? getNode(currentEdge.target) : null;

  const sourceLabel = (sourceNode?.data?.label as string) || "Unknown";
  const targetLabel = (targetNode?.data?.label as string) || "Unknown";

  return (
    <div className="h-full w-full overflow-y-auto custom-scrollbar">
      <div className="h-full w-full p-5 flex flex-col">
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-ink-800 mb-1">
            Edge Properties
          </h2>
          <p className="text-sm text-ink-500">Customize connection style</p>
        </div>

        {/* Connection Info Card */}
        <div className="mb-4 p-3 bg-ink-50 rounded-xl">
          <p className="text-xs font-semibold text-ink-500 uppercase tracking-wide mb-2">
            Connection Info
          </p>
          <div className="flex items-center gap-2 bg-white rounded-lg p-3 border border-ink-100">
            <div className="flex-1 min-w-0">
              <span className="text-[10px] text-ink-400 uppercase tracking-wide">
                From
              </span>
              <p
                className="text-xs font-medium text-ink-700 truncate"
                title={sourceLabel}
              >
                {sourceLabel}
              </p>
            </div>
            <TbArrowNarrowRight className="w-5 h-5 text-ink-400 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <span className="text-[10px] text-ink-400 uppercase tracking-wide">
                To
              </span>
              <p
                className="text-xs font-medium text-ink-700 truncate"
                title={targetLabel}
              >
                {targetLabel}
              </p>
            </div>
          </div>
        </div>

        {/* Edge Properties */}
        <EdgeProperties id={prop.id} edge={currentEdge} />

        {/* Delete Button */}
        <div className="mt-4 pt-4 border-t border-ink-200">
          <button
            onClick={handleDeleteEdge}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-red-600 text-white text-sm font-medium rounded-xl hover:bg-red-700 transition-all duration-200"
          >
            <FaTrash className="w-4 h-4" />
            Delete Edge
          </button>
        </div>
      </div>
    </div>
  );
}
