import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import RoadmapItem from "./RoadmapItem";

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return { ...actual, useNavigate: () => navigate };
});
vi.mock("../../../../components/StarButton/StarDisplay", () => ({ default: () => <span>Stars</span> }));

const roadmap = {
  id: "roadmap-1",
  name: "Algorithms",
  description: "Learn algorithms",
  nodes: [],
  edges: [],
  scope: "GROUP",
  category: null,
  ownerId: "teacher-1",
  totalStar: 0,
};

describe("RoadmapItem navigation", () => {
  afterEach(() => { cleanup(); navigate.mockClear(); });

  it("opens an assigned roadmap in its class allocation and identifies the class", () => {
    render(<RoadmapItem roadmap={{ ...roadmap, classId: "class-1", className: "Algorithms class", allocationId: "allocation-1" }} variant="shared" />);
    fireEvent.click(screen.getByText("Algorithms"));
    expect(navigate).toHaveBeenCalledWith("/roadmap/roadmap-1?classId=class-1&allocationId=allocation-1");
    expect(screen.getByText("Assigned")).toBeTruthy();
    expect(screen.getByText("Class: Algorithms class")).toBeTruthy();
  });

  it("keeps directly shared roadmaps outside class learning scope", () => {
    render(<RoadmapItem roadmap={roadmap} variant="shared" />);
    fireEvent.click(screen.getByText("Algorithms"));
    expect(navigate).toHaveBeenCalledWith("/roadmap/roadmap-1");
    expect(screen.getByText("Shared")).toBeTruthy();
  });

  it("lets an allocation open its own route even when the cached Published summary is unavailable", () => {
    render(<RoadmapItem roadmap={{ ...roadmap, classId: "class-1", allocationId: "allocation-1", publishedAvailable: false }} variant="shared" />);
    expect(screen.getByText("Published unavailable")).toBeTruthy();
    fireEvent.click(screen.getByText("Algorithms"));
    expect(navigate).toHaveBeenCalledWith("/roadmap/roadmap-1?classId=class-1&allocationId=allocation-1");
  });
  it("opens the published view when reopening a newly created roadmap", () => {
    navigate.mockClear();
    render(<RoadmapItem roadmap={roadmap} variant="owned" />);
    fireEvent.click(screen.getByText("Algorithms"));
    expect(navigate).toHaveBeenCalledWith("/roadmap/roadmap-1");
    navigate.mockClear();
  });
});
