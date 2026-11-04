import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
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
  it("opens the published view when reopening a newly created roadmap", () => {
    navigate.mockClear();
    render(<RoadmapItem roadmap={roadmap} variant="owned" />);
    fireEvent.click(screen.getByText("Algorithms"));
    expect(navigate).toHaveBeenCalledWith("/roadmap/roadmap-1");
    navigate.mockClear();
  });
});
