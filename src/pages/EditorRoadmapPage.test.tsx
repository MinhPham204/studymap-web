import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import EditorRoadmapPage from "./EditorRoadmapPage";
import { RoadmapService } from "../service/roadmap.service";

const mocks = vi.hoisted(() => ({
  getRoadmapDraft: vi.fn(),
  getCurrentPublishedRoadmap: vi.fn(),
  dispatch: vi.fn(),
  undo: vi.fn(),
  redo: vi.fn(),
  takeSnapshot: vi.fn(),
  toastError: vi.fn(),
  nodesMap: new Map<string, unknown>(),
  edgesMap: new Map<string, unknown>(),
}));

vi.mock("../service/roadmap.service", () => ({
  RoadmapService: {
    getRoadmapDraft: mocks.getRoadmapDraft,
    getCurrentPublishedRoadmap: mocks.getCurrentPublishedRoadmap,
  },
}));
vi.mock("react-toastify", () => ({
  Bounce: () => null,
  ToastContainer: () => null,
  toast: { error: mocks.toastError, success: vi.fn(), info: vi.fn() },
}));
vi.mock("allotment", () => {
  const Pane = ({ children }: { children: React.ReactNode }) => <div>{children}</div>;
  const Allotment = Object.assign(Pane, { Pane });
  return { Allotment };
});
vi.mock("../components/Header/MainHeader", () => ({ default: () => null }));
vi.mock("../components/Header/EditorHeader", () => ({
  default: ({ roadmap }: { roadmap: { nodes: Array<{ nodeId: string }>; edges: Array<{ edgeId: string }> } }) => (
    <div data-testid="draft-graph">
      {roadmap.nodes.map((node) => node.nodeId).join(",")}|{roadmap.edges.map((edge) => edge.edgeId).join(",")}
    </div>
  ),
}));
vi.mock("../features/roadmap/components/editor-toolbar/EditorToolbar", () => ({ default: () => null }));
vi.mock("../features/roadmap/components/DraftStaleReviewDialog", () => ({ default: () => null }));
vi.mock("../features/roadmap/components/right-panel/RightPanel", () => ({ default: () => null }));
vi.mock("../features/roadmap/components/resources/RoadmapKitPanel", () => ({ default: () => null }));
vi.mock("../features/roadmap/RoadmapEditor", () => ({ default: () => <div data-testid="roadmap-canvas" /> }));
vi.mock("../features/roadmap/context/HocusProvider", () => ({
  HocusProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("../features/roadmap/context/HocuspocusContext", () => ({
  useHocuspocusContext: () => ({
    nodesMap: mocks.nodesMap,
    edgesMap: mocks.edgesMap,
    undoManager: {},
  }),
}));
vi.mock("../features/roadmap/hooks/useUndoRedo", () => ({
  useUndoRedo: () => ({
    undo: mocks.undo,
    redo: mocks.redo,
    canUndo: false,
    canRedo: false,
    takeSnapshot: mocks.takeSnapshot,
  }),
}));
vi.mock("../store/hooks", () => ({
  useAppDispatch: () => mocks.dispatch,
  useAppSelector: () => ({ id: null, type: null }),
}));

const draft = {
  id: "roadmap-ai-1",
  roadmapId: "roadmap-ai-1",
  name: "AI roadmap",
  description: "Generated roadmap description",
  nodes: [
    { nodeId: "node-1", label: "First node", content: "One" },
    { nodeId: "node-2", label: "Second node", content: "Two" },
  ],
  edges: [{ edgeId: "edge-1", source: "node-1", target: "node-2", style: {} }],
  basePublishEventId: "initial-publish-event",
};

function ForbiddenRoute() {
  return <div data-testid="forbidden-page">Forbidden</div>;
}

function LocationDisplay() {
  const { pathname } = useLocation();
  return <output data-testid="location">{pathname}</output>;
}

function open() {
  return render(
    <MemoryRouter initialEntries={["/roadmap/edt/roadmap-ai-1"]}>
      <LocationDisplay />
      <Routes>
        <Route path="/roadmap/edt/:id" element={<EditorRoadmapPage />} />
        <Route path="/forbidden" element={<ForbiddenRoute />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.nodesMap.clear();
  mocks.edgesMap.clear();
  mocks.getRoadmapDraft.mockResolvedValue({ result: draft });
  mocks.getCurrentPublishedRoadmap.mockResolvedValue({
    result: { roadmapId: draft.roadmapId, publishEventId: draft.basePublishEventId },
  });
});
afterEach(cleanup);

describe("EditorRoadmapPage Draft loading", () => {
  it("loads the AI graph from Draft for the same roadmap identity", async () => {
    open();

    expect((await screen.findByTestId("draft-graph")).textContent).toBe("node-1,node-2|edge-1");
    expect(RoadmapService.getRoadmapDraft).toHaveBeenCalledWith("roadmap-ai-1");
    expect(RoadmapService.getCurrentPublishedRoadmap).toHaveBeenCalledWith("roadmap-ai-1");
  });

  it("denies the editor route when Draft API returns 403", async () => {
    mocks.getRoadmapDraft.mockRejectedValue({ response: { status: 403 } });
    open();

    expect((await screen.findByTestId("forbidden-page")).textContent).toBe("Forbidden");
    expect(screen.getByTestId("location").textContent).toBe("/forbidden");
  });
});
