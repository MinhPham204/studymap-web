import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation, useParams } from "react-router-dom";
import AIPreviewRoadmapPage from "./AIPreviewRoadmapPage";
import { RoadmapService } from "../service/roadmap.service";
import { toast } from "react-toastify";

const mocks = vi.hoisted(() => ({
  getJobStatus: vi.fn(),
  saveGeneratedRoadmap: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  dispatch: vi.fn(),
  undo: vi.fn(),
  redo: vi.fn(),
  takeSnapshot: vi.fn(),
  sendData: vi.fn(),
  nodesMap: new Map<string, unknown>(),
  edgesMap: new Map<string, unknown>(),
}));

vi.mock("../service/generation.service", () => ({
  GenerationJobService: { getJobStatus: mocks.getJobStatus },
}));
vi.mock("../service/roadmap.service", () => ({
  RoadmapService: { saveGeneratedRoadmap: mocks.saveGeneratedRoadmap },
}));
vi.mock("react-toastify", () => ({
  Bounce: () => null,
  ToastContainer: () => null,
  toast: { success: mocks.toastSuccess, error: mocks.toastError, info: vi.fn() },
}));
vi.mock("allotment", () => {
  const Pane = ({ children }: { children: React.ReactNode }) => <div>{children}</div>;
  const Allotment = Object.assign(Pane, { Pane });
  return { Allotment };
});
vi.mock("../features/roadmap/context/HocusProvider", () => ({
  HocusProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("../features/roadmap/context/HocuspocusContext", () => ({
  useHocuspocusContext: () => ({
    nodesMap: mocks.nodesMap,
    edgesMap: mocks.edgesMap,
    undoManager: {},
    provider: {},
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
vi.mock("../features/roadmap/hooks/useWebRTC", () => ({
  useWebRTC: () => ({ message: "", sendData: mocks.sendData }),
}));
vi.mock("../features/roadmap/RoadmapEditor", () => ({ default: () => <div data-testid="roadmap-canvas" /> }));
vi.mock("../features/roadmap/components/chat/ChatIcon", () => ({ default: () => null }));
vi.mock("../features/roadmap/components/editor-toolbar/EditorToolbar", () => ({ default: () => null }));
vi.mock("../features/roadmap/components/right-panel/RightPanel", () => ({ default: () => null }));
vi.mock("../store/hooks", () => ({
  useAppDispatch: () => mocks.dispatch,
  useAppSelector: () => ({ id: null, type: null }),
}));

const generatedRoadmap = {
  name: "AI roadmap",
  description: "Generated roadmap description",
  nodes: [
    { nodeId: "node-1", label: "First node", content: "One", nodeType: "TOPIC_NODE", style: {} },
    { nodeId: "node-2", label: "Second node", content: "Two", nodeType: "TOPIC_NODE", style: {} },
  ],
  edges: [{ edgeId: "edge-1", source: "node-1", target: "node-2", style: {} }],
};

function EditorRoute() {
  const { id } = useParams();
  return <div data-testid="editor-route">Editor {id}</div>;
}

function LocationDisplay() {
  const { pathname } = useLocation();
  return <output data-testid="location">{pathname}</output>;
}

function open() {
  return render(
    <MemoryRouter initialEntries={["/ai-preview/job-1"]}>
      <LocationDisplay />
      <Routes>
        <Route path="/ai-preview/:id" element={<AIPreviewRoadmapPage />} />
        <Route path="/roadmap/edt/:id" element={<EditorRoute />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.nodesMap.clear();
  mocks.edgesMap.clear();
  mocks.getJobStatus.mockResolvedValue({
    result: { status: "COMPLETED", data: generatedRoadmap },
  });
});
afterEach(cleanup);

describe("AIPreviewRoadmapPage Apply & Edit", () => {
  it("opens the editor only after the API returns the created roadmap id", async () => {
    mocks.saveGeneratedRoadmap.mockResolvedValue({ result: { id: "roadmap-ai-1" } });
    open();

    fireEvent.click(await screen.findByRole("button", { name: "Apply & Edit" }));

    expect((await screen.findByTestId("editor-route")).textContent).toContain("roadmap-ai-1");
    expect(screen.getByTestId("location").textContent).toBe("/roadmap/edt/roadmap-ai-1");
    expect(RoadmapService.saveGeneratedRoadmap).toHaveBeenCalledWith(expect.objectContaining({
      nodes: generatedRoadmap.nodes,
      edges: expect.arrayContaining([expect.objectContaining({ edgeId: "edge-1" })]),
    }));
    expect(toast.success).toHaveBeenCalledWith("Roadmap saved! Opening editor...");
  });

  it("keeps the teacher on Apply when saving fails", async () => {
    mocks.saveGeneratedRoadmap.mockRejectedValue(new Error("save failed"));
    open();

    fireEvent.click(await screen.findByRole("button", { name: "Apply & Edit" }));

    expect(await screen.findByRole("button", { name: "Apply & Edit" })).toBeTruthy();
    expect(screen.getByTestId("location").textContent).toBe("/ai-preview/job-1");
    expect(screen.queryByTestId("editor-route")).toBeNull();
    expect(toast.error).toHaveBeenCalledWith("Failed to save roadmap. Please try again.");
  });

  it("does not navigate when the API response has no roadmap id", async () => {
    mocks.saveGeneratedRoadmap.mockResolvedValue({ result: {} });
    open();

    fireEvent.click(await screen.findByRole("button", { name: "Apply & Edit" }));

    expect(await screen.findByRole("button", { name: "Apply & Edit" })).toBeTruthy();
    expect(screen.getByTestId("location").textContent).toBe("/ai-preview/job-1");
    expect(screen.queryByTestId("editor-route")).toBeNull();
    expect(toast.error).toHaveBeenCalledWith("Save failed. Please try again.");
  });
});
