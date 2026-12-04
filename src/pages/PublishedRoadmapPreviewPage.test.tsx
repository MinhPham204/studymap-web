import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PublishedRoadmapPreviewPage from "./PublishedRoadmapPreviewPage";
import { RoadmapService } from "../service/roadmap.service";

vi.mock("../service/roadmap.service", () => ({ RoadmapService: { getCurrentPublishedRoadmap: vi.fn(), getRoadmapDraft: vi.fn() } }));
const session = vi.hoisted(() => ({ subject: "teacher-1" }));
vi.mock("../lib/keycloak-provider", () => ({
  useKeycloak: () => ({ keycloak: { tokenParsed: { sub: session.subject } }, initialized: true }),
}));
vi.mock("../features/roadmap/components/resources/LearningKitPanel", () => ({
  default: ({ canManagePublished }: { canManagePublished?: boolean }) => <div data-testid="learning-kit">{String(canManagePublished)}</div>,
}));
vi.mock("../components/Header/MainHeader", () => ({ default: () => <div data-testid="main-navigation" /> }));
vi.mock("../features/roadmap/RoadmapViewer", () => ({ default: ({ nodes, edges }: { nodes: Array<{ id: string }>; edges: Array<{ id: string }> }) => <div data-testid="published-graph">{nodes.map((node) => node.id).join(",")}|{edges.map((edge) => edge.id).join(",")}</div> }));

function open() {
  return render(<MemoryRouter initialEntries={["/roadmap/r1/published-preview"]}><Routes>
    <Route path="/roadmap/:id/published-preview" element={<PublishedRoadmapPreviewPage />} />
  </Routes></MemoryRouter>);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(RoadmapService.getCurrentPublishedRoadmap).mockResolvedValue({ code: 1000, result: {
    roadmapId: "r1", name: "Published roadmap", checkpointId: "c1", checkpointSequence: 1,
    nodes: [{ nodeId: "n1", label: "Node 1" }, { nodeId: "n2", label: "Node 2" }],
    edges: [{ edgeId: "e1", source: "n1", target: "n2", style: {} }], category: null,
    attachments: [{ logicalActivityId: "a1", assetType: "QUIZ", assetId: "q1", scope: "ROADMAP", position: 0 }],
  } } as never);
  session.subject = "teacher-1";
  vi.mocked(RoadmapService.getRoadmapDraft).mockResolvedValue({ code: 1000, result: { ownerId: "teacher-1" } } as never);
});
afterEach(cleanup);

describe("PublishedRoadmapPreviewPage", () => {
  it("shows only the current Published snapshot and offers a return to the editor", async () => {
    open();
    expect(await screen.findByTestId("main-navigation")).toBeTruthy();
    expect(await screen.findByRole("heading", { name: "Published roadmap" })).toBeTruthy();
    expect(screen.getByTestId("published-graph").textContent).toBe("n1,n2|e1");
    expect(screen.getByText("Published Preview")).toBeTruthy();
    expect(screen.getByText("Changes in Draft won't appear until published.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Learning Kit/i })).toBeNull();
    expect(screen.getByText("1 published activities · 1 at roadmap level · 0 node resources")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to Editor" }).getAttribute("href")).toBe("/roadmap/edt/r1");
    expect(RoadmapService.getCurrentPublishedRoadmap).toHaveBeenCalledWith("r1");
  });

  it.each([["teacher-1", "true"], ["co-editor", "false"]])("lets %s manage Published settings: %s", async (subject, expected) => {
    session.subject = subject;
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Learning Kit" }));
    await waitFor(() => expect(screen.getByTestId("learning-kit").textContent).toBe(expected));
    expect(RoadmapService.getRoadmapDraft).toHaveBeenCalledWith("r1");
  });

  it("keeps owner controls hidden when the owner cannot be loaded", async () => {
    vi.mocked(RoadmapService.getRoadmapDraft).mockRejectedValue(new Error("draft unavailable"));
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Learning Kit" }));
    expect(screen.getByTestId("learning-kit").textContent).toBe("false");
  });

  it("shows an actionable error if there is no readable Published snapshot", async () => {
    vi.mocked(RoadmapService.getCurrentPublishedRoadmap).mockRejectedValue({ response: { status: 403 } });
    open();
    expect(await screen.findByRole("alert")).toBeTruthy();
  });
});
