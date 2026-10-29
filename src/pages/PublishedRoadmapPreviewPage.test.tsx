import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PublishedRoadmapPreviewPage from "./PublishedRoadmapPreviewPage";
import { RoadmapService } from "../service/roadmap.service";

vi.mock("../service/roadmap.service", () => ({ RoadmapService: { getCurrentPublishedRoadmap: vi.fn() } }));
vi.mock("../features/roadmap/RoadmapViewer", () => ({ default: ({ nodes }: { nodes: unknown[] }) => <div data-testid="published-graph">{nodes.length} nodes</div> }));

function open() {
  return render(<MemoryRouter initialEntries={["/roadmap/r1/published-preview"]}><Routes>
    <Route path="/roadmap/:id/published-preview" element={<PublishedRoadmapPreviewPage />} />
  </Routes></MemoryRouter>);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(RoadmapService.getCurrentPublishedRoadmap).mockResolvedValue({ code: 1000, result: {
    roadmapId: "r1", name: "Published roadmap", checkpointId: "c1", checkpointSequence: 1,
    nodes: [{ nodeId: "n1", label: "Node" }], edges: [], category: null,
    attachments: [{ logicalActivityId: "a1", assetType: "QUIZ", assetId: "q1", scope: "ROADMAP", position: 0 }],
  } } as never);
});
afterEach(cleanup);

describe("PublishedRoadmapPreviewPage", () => {
  it("shows only the current Published snapshot and offers a return to the editor", async () => {
    open();
    expect(await screen.findByRole("heading", { name: "Published roadmap" })).toBeTruthy();
    expect(screen.getByTestId("published-graph").textContent).toBe("1 nodes");
    expect(screen.getByText("Tài nguyên gắn liền: 1")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Quay lại Editor" }).getAttribute("href")).toBe("/roadmap/edt/r1");
    expect(RoadmapService.getCurrentPublishedRoadmap).toHaveBeenCalledWith("r1");
  });

  it("shows an actionable error if there is no readable Published snapshot", async () => {
    vi.mocked(RoadmapService.getCurrentPublishedRoadmap).mockRejectedValue(new Error("not published"));
    open();
    expect(await screen.findByRole("alert")).toBeTruthy();
  });
});
