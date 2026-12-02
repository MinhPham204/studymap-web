import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import EditorRoadmapPage from "./EditorRoadmapPage";

const mocks = vi.hoisted(() => ({
  selected: { id: null as string | null, type: null as "NODE" | "EDGE" | null },
  getDraft: vi.fn(),
  getPublished: vi.fn(),
}));

vi.mock("../service/roadmap.service", () => ({ RoadmapService: { getRoadmapDraft: mocks.getDraft, getCurrentPublishedRoadmap: mocks.getPublished } }));
vi.mock("react-toastify", () => ({ Bounce: () => null, ToastContainer: () => null, toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));
vi.mock("allotment", () => {
  const Pane = ({ children, visible }: { children: React.ReactNode; visible?: boolean }) => <div data-testid="pane" data-visible={visible === undefined ? "true" : String(visible)}>{children}</div>;
  const Allotment = Object.assign(Pane, { Pane });
  return { Allotment };
});
vi.mock("../components/Header/MainHeader", () => ({ default: () => null }));
vi.mock("../components/Header/EditorHeader", () => ({ default: () => null }));
vi.mock("../features/roadmap/components/editor-toolbar/EditorToolbar", () => ({ default: () => null }));
vi.mock("../features/roadmap/components/DraftStaleReviewDialog", () => ({ default: () => null }));
vi.mock("../features/roadmap/components/right-panel/RightPanel", () => ({ default: () => <div data-testid="edge-inspector" /> }));
vi.mock("../features/roadmap/components/resources/RoadmapKitModal", () => ({ default: () => <div data-testid="roadmap-kit-modal" /> }));
vi.mock("../features/roadmap/components/right-panel/NodeWorkspaceModal", () => ({ default: ({ nodeId, initialSection }: { nodeId: string; initialSection: string }) => <div data-testid="node-workspace-modal">{nodeId}:{initialSection}</div> }));
vi.mock("../features/roadmap/RoadmapEditor", () => ({ default: () => <div data-testid="roadmap-canvas" /> }));
vi.mock("../features/roadmap/context/HocusProvider", () => ({ HocusProvider: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("../features/roadmap/context/HocuspocusContext", () => ({ useHocuspocusContext: () => ({ undoManager: {} }) }));
vi.mock("../features/roadmap/hooks/useUndoRedo", () => ({ useUndoRedo: () => ({ undo: vi.fn(), redo: vi.fn(), canUndo: false, canRedo: false, takeSnapshot: vi.fn() }) }));
vi.mock("../store/hooks", () => ({
  useAppDispatch: () => vi.fn(),
  useAppSelector: (selector: (state: unknown) => unknown) => selector({ roadmap: { editor: { selectedComponent: mocks.selected } } }),
}));

const roadmap = { id: "roadmap-1", roadmapId: "roadmap-1", name: "Roadmap", nodes: [], edges: [], basePublishEventId: "publish-1" };

beforeEach(() => {
  mocks.selected = { id: null, type: null };
  mocks.getDraft.mockResolvedValue({ result: roadmap });
  mocks.getPublished.mockResolvedValue({ result: { publishEventId: "publish-1" } });
});
afterEach(() => { vi.clearAllMocks(); });

describe("Edit Draft Allotment panes", () => {
  it("reserves the right pane for Edge Inspector and does not resize for a selected node", async () => {
    const view = render(<MemoryRouter initialEntries={["/roadmap/edt/roadmap-1"]}><Routes><Route path="/roadmap/edt/:id" element={<EditorRoadmapPage />} /></Routes></MemoryRouter>);
    await waitFor(() => expect(screen.getByTestId("roadmap-canvas")).toBeTruthy());
    expect(screen.getAllByTestId("pane")[2].getAttribute("data-visible")).toBe("false");

    mocks.selected = { id: "node-1", type: "NODE" };
    view.rerender(<MemoryRouter initialEntries={["/roadmap/edt/roadmap-1"]}><Routes><Route path="/roadmap/edt/:id" element={<EditorRoadmapPage />} /></Routes></MemoryRouter>);
    await waitFor(() => expect(screen.getAllByTestId("pane")).toHaveLength(3));
    expect(screen.getAllByTestId("pane")[2].getAttribute("data-visible")).toBe("false");

    mocks.selected = { id: "edge-1", type: "EDGE" };
    view.rerender(<MemoryRouter initialEntries={["/roadmap/edt/roadmap-1"]}><Routes><Route path="/roadmap/edt/:id" element={<EditorRoadmapPage />} /></Routes></MemoryRouter>);
    await waitFor(() => expect(screen.getAllByTestId("pane")).toHaveLength(3));
    expect(screen.getAllByTestId("pane")[2].getAttribute("data-visible")).toBe("true");
  });

  it("restores a Roadmap Kit modal return route from its scoped URL state", async () => {
    render(<MemoryRouter initialEntries={["/roadmap/edt/roadmap-1?roadmapKitOpen=true"]}><Routes><Route path="/roadmap/edt/:id" element={<EditorRoadmapPage />} /></Routes></MemoryRouter>);
    expect(await screen.findByTestId("roadmap-kit-modal")).toBeTruthy();
  });

  it("restores the node and section after returning from an activity route", async () => {
    render(<MemoryRouter initialEntries={["/roadmap/edt/roadmap-1?workspaceNodeId=node-2&workspaceSection=ACTIVITIES"]}><Routes><Route path="/roadmap/edt/:id" element={<EditorRoadmapPage />} /></Routes></MemoryRouter>);
    expect(await screen.findByTestId("node-workspace-modal")).toHaveProperty("textContent", "node-2:ACTIVITIES");
  });
});
