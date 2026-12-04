import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Edge, Node } from "@xyflow/react";
import RoadmapEditor from "./RoadmapEditor";
import { setSelectedComponent } from "../../store/slices/roadmap/editorSlice";

type ReactFlowMockProps = {
  onNodeClick?: (event: React.MouseEvent, node: Node) => void;
  onNodeDrag?: (event: React.MouseEvent, node: Node) => void;
  onNodeDoubleClick?: (event: React.MouseEvent, node: Node) => void;
  onSelectionChange?: (selection: { nodes: Node[]; edges: Edge[] }) => void;
};

const mocks = vi.hoisted(() => ({
  reactFlowProps: null as null | ReactFlowMockProps,
  dispatch: vi.fn(),
  setCenter: vi.fn(),
}));

vi.mock("@xyflow/react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@xyflow/react")>();
  return {
    ...actual,
    ReactFlow: (props: ReactFlowMockProps) => {
      mocks.reactFlowProps = props;
      return <div data-testid="flow" />;
    },
    Background: () => null,
    Controls: () => null,
    MiniMap: () => null,
    useReactFlow: () => ({
      getNode: vi.fn(),
      getNodes: vi.fn(() => []),
      getViewport: vi.fn(() => ({ x: 12, y: 34, zoom: 1 })),
      setCenter: mocks.setCenter,
      screenToFlowPosition: vi.fn((position) => position),
      flowToScreenPosition: vi.fn((position) => position),
    }),
  };
});

vi.mock("../../store/hooks", () => ({
  useAppDispatch: () => mocks.dispatch,
  useAppSelector: () => ({ id: "teacher-1", firstName: "Test", lastName: "Teacher" }),
}));
vi.mock("./context/HocuspocusContext", () => ({
  useHocuspocusContext: () => ({ provider: null, nodesMap: null, edgesMap: null }),
}));
vi.mock("./context/RoadmapSnapshotContext", () => ({
  useRoadmapSnapshot: () => ({ registerViewport: vi.fn() }),
}));
vi.mock("./components/nodes/RectangleNode", () => ({ default: () => null }));
vi.mock("./components/nodes/LabelNode", () => ({ default: () => null }));
vi.mock("./components/nodes/ParagraphNode", () => ({ default: () => null }));
vi.mock("./components/nodes/LabeledGroupNode", () => ({ LabeledGroupNode: () => null }));
vi.mock("./components/nodes/ResourceNode", () => ({ default: () => null }));
vi.mock("./components/edges/Edges", () => ({ StraightEdge: () => null }));
vi.mock("./components/AlignmentGuides", () => ({ AlignmentGuides: () => null }));
vi.mock("./components/cursor/Cursor", () => ({ Cursor: () => null }));
vi.mock("./components/NodeContextMenu", () => ({ NodeContextMenu: () => null }));
vi.mock("./components/NodeSearch", () => ({ NodeSearch: () => null }));
vi.mock("react-toastify", () => ({ toast: { success: vi.fn(), info: vi.fn() } }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.reactFlowProps = null;
});
afterEach(cleanup);

describe("RoadmapEditor node interactions", () => {
  it("selects on single click without changing the viewport", () => {
    const openWorkspace = vi.fn();
    render(<RoadmapEditor roadmapId="roadmap-1" onOpenNodeWorkspace={openWorkspace} />);
    const node = { id: "node-1", type: "rectangle", position: { x: 800, y: 500 }, data: {} };

    act(() => mocks.reactFlowProps?.onNodeClick?.({} as React.MouseEvent, node));
    act(() => mocks.reactFlowProps?.onNodeDrag?.({} as React.MouseEvent, node));

    expect(mocks.dispatch).toHaveBeenCalledWith(setSelectedComponent({ id: "node-1", type: "NODE" }));
    expect(mocks.setCenter).not.toHaveBeenCalled();
    expect(openWorkspace).not.toHaveBeenCalled();
    expect(mocks.reactFlowProps?.onNodeDoubleClick).toBeTypeOf("function");
  });

  it("opens the workspace on double-click and clears stale selection for multi-select", () => {
    const openWorkspace = vi.fn();
    render(<RoadmapEditor roadmapId="roadmap-1" onOpenNodeWorkspace={openWorkspace} />);
    const node = { id: "node-2", type: "rectangle", position: { x: 0, y: 0 }, data: {} };

    act(() => mocks.reactFlowProps?.onNodeDoubleClick?.({} as React.MouseEvent, node));
    act(() => mocks.reactFlowProps?.onSelectionChange?.({ nodes: [node, { ...node, id: "node-3" }], edges: [] }));

    expect(openWorkspace).toHaveBeenCalledWith("node-2", "OVERVIEW");
    expect(mocks.dispatch).toHaveBeenLastCalledWith(setSelectedComponent({ id: null, type: null }));
  });
});
