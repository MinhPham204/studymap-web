import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import RoadmapItem from "./RoadmapItem";
afterEach(cleanup);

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

describe("RoadmapItem duplication action", () => {
  it("offers duplicate for owned roadmaps without opening the card", () => {
    const onDuplicate = vi.fn();
    render(<RoadmapItem roadmap={roadmap} variant="owned" onDuplicate={onDuplicate} />);

    fireEvent.click(screen.getByRole("button", { name: "Duplicate Algorithms" }));

    expect(onDuplicate).toHaveBeenCalledWith(roadmap);
    expect(navigate).not.toHaveBeenCalled();
  });

  it("does not offer duplicate for shared roadmaps", () => {
    render(<RoadmapItem roadmap={roadmap} variant="shared" onDuplicate={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Duplicate Algorithms" })).toBeNull();
  });
});
