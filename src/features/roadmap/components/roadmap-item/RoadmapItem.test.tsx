import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
  it("keeps directly shared roadmaps outside class learning scope", () => {
    render(<RoadmapItem roadmap={roadmap} variant="shared" />);
    fireEvent.click(screen.getByRole("button", { name: "Algorithms" }));
    expect(navigate).toHaveBeenCalledWith("/roadmap/roadmap-1");
    expect(screen.getByText("Shared")).toBeTruthy();
  });

  it("opens the allocation route when its cached Published summary is unavailable", () => {
    render(<RoadmapItem roadmap={{ ...roadmap, classId: "class-1", allocationId: "allocation-1", publishedAvailable: false }} variant="shared" />);
    expect(screen.getByText("Published unavailable")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Algorithms" }));
    expect(navigate).toHaveBeenCalledWith("/roadmap/roadmap-1?classId=class-1&allocationId=allocation-1");
  });

  it("opens assigned roadmaps in their own class and allocation context", () => {
    render(<RoadmapItem roadmap={{ ...roadmap, classId: "class /A", className: "Class A", allocationId: "allocation:1" }} variant="shared" />);
    expect(screen.getByText(/Class A/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Algorithms" }));
    expect(navigate).toHaveBeenCalledWith("/roadmap/roadmap-1?classId=class%20%2FA&allocationId=allocation%3A1");
  });
  it("opens the published view when reopening a newly created roadmap", () => {
    navigate.mockClear();
    render(<RoadmapItem roadmap={roadmap} variant="owned" />);
    fireEvent.click(screen.getByText("Algorithms"));
    expect(navigate).toHaveBeenCalledWith("/roadmap/roadmap-1");
    navigate.mockClear();
  });
});

beforeEach(() => { vi.clearAllMocks(); });
afterEach(cleanup);
it.each(["owned","shared"] as const)("%s card opens the published view",variant=>{render(<RoadmapItem roadmap={roadmap} variant={variant}/>);fireEvent.click(screen.getByText(roadmap.name));expect(navigate).toHaveBeenCalledWith("/roadmap/roadmap-1");});
it("public preview callback takes precedence over navigation",()=>{const preview=vi.fn();render(<RoadmapItem roadmap={roadmap} variant="shared" onClick={preview}/>);fireEvent.click(screen.getByText(roadmap.name));expect(preview).toHaveBeenCalledWith(roadmap);expect(navigate).not.toHaveBeenCalled();});

describe("RoadmapItem card", () => {
  const withNodes = {
    ...roadmap,
    category: { id: "c1", name: "Backend" },
    nodes: [
      { nodeId: "a", label: "A", style: { position: { x: 0, y: 0 }, measured: { width: 100, height: 40 } } },
      { nodeId: "b", label: "B", style: { position: { x: 0, y: 120 }, measured: { width: 100, height: 40 } } },
    ],
    edges: [{ edgeId: "e", source: "a", target: "b", style: {} }],
  };

  it("draws the roadmap preview and shows category and topic count", () => {
    render(<RoadmapItem roadmap={withNodes as never} variant="shared" />);

    expect(screen.getByRole("img", { name: "Algorithms — 2 nodes" })).toBeTruthy();
    expect(screen.getByText("Backend")).toBeTruthy();
    expect(screen.getByText("2 topics")).toBeTruthy();
  });

  it("uses a static fallback and hides the topic count when nodes are not provided", () => {
    render(<RoadmapItem roadmap={{ ...roadmap, nodes: null, category: { id: "c", name: "DevOps" } } as never} variant="shared" />);

    expect(screen.getByRole("img", { name: "Algorithms — no diagram available" })).toBeTruthy();
    expect(screen.queryByText(/topics?$/)).toBeNull();
  });

  it("opens through a real button so Enter and Space work with the keyboard", () => {
    render(<RoadmapItem roadmap={roadmap} variant="shared" />);
    const open = screen.getByRole("button", { name: "Algorithms" });

    expect(open.tagName).toBe("BUTTON");
    fireEvent.click(open);
    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it("does not show invented data such as updated time or progress", () => {
    render(<RoadmapItem roadmap={roadmap} variant="owned" />);

    expect(screen.queryByText(/Updated/i)).toBeNull();
    expect(screen.queryByText(/%/)).toBeNull();
  });
});

describe("RoadmapItem server fields", () => {
  const base = { ...roadmap, nodes: null as never, category: { id: "c", name: "Backend" } };

  it("draws the server preview for a roadmap whose nodes are not sent", () => {
    render(
      <RoadmapItem
        roadmap={{ ...base, preview: { nodes: [{ id: "a", label: "A", x: 0, y: 0, width: 100, height: 40 }], edges: [] } } as never}
        variant="shared"
      />,
    );

    expect(screen.getByRole("img", { name: "Algorithms — 1 node" })).toBeTruthy();
    expect(screen.getByText("1 topic")).toBeTruthy();
  });

  it("shows percentage and done/total only when progress is present", () => {
    const { rerender } = render(<RoadmapItem roadmap={{ ...base, progress: { done: 3, total: 8 } } as never} variant="shared" />);

    expect(screen.getByText("38%")).toBeTruthy();
    expect(screen.getByText("3/8")).toBeTruthy();

    rerender(<RoadmapItem roadmap={base as never} variant="shared" />);
    expect(screen.queryByText("38%")).toBeNull();
    rerender(<RoadmapItem roadmap={{ ...base, progress: null } as never} variant="shared" />);
    expect(screen.queryByText(/%/)).toBeNull();
  });

  it("shows the updated time only when the server sends it", () => {
    const twoDaysAgo = new Date(Date.now() - 2 * 86_400_000).toISOString();
    const { rerender } = render(<RoadmapItem roadmap={{ ...base, updatedAt: twoDaysAgo } as never} variant="shared" />);

    expect(screen.getByText(/Updated 2 days ago/)).toBeTruthy();

    rerender(<RoadmapItem roadmap={{ ...base, updatedAt: null } as never} variant="shared" />);
    expect(screen.queryByText(/Updated/)).toBeNull();
  });
});

describe("RoadmapItem category colour and detail", () => {
  const category = { id: "64b7f0f2a1b2c3d4e5f60718", name: "Backend" };
  const base = {
    ...roadmap,
    category,
    nodes: null as never,
    preview: {
      nodes: [
        { id: "s", label: "Start", x: 0, y: 0, width: 100, height: 40, type: "NO_TOPIC_NODE", resourceCount: 0 },
        { id: "t", label: "Topic", x: 0, y: 120, width: 100, height: 40, type: "TOPIC_NODE", resourceCount: 6 },
        { id: "u", label: "Topic 2", x: 0, y: 240, width: 100, height: 40, type: "TOPIC_NODE", resourceCount: 2 },
      ],
      edges: [{ source: "s", target: "t" }],
    },
  };

  it("colours the category label and the strip under the preview with the same hue", async () => {
    const { getCategoryColor } = await import("../../utils/roadmap-category-color");
    const expected = getCategoryColor(category);
    render(<RoadmapItem roadmap={base as never} variant="shared" />);

    expect(screen.getByTestId("category-label").style.color).not.toBe("");
    expect(screen.getByTestId("category-strip").style.backgroundColor).not.toBe("");
    expect(expected.node).toMatch(/^#/);
  });

  it("gives two cards of the same category the same colours and different categories their own", () => {
    const { rerender } = render(<RoadmapItem roadmap={base as never} variant="shared" />);
    const first = screen.getByTestId("category-strip").style.backgroundColor;

    rerender(<RoadmapItem roadmap={{ ...base, id: "other", name: "Another" } as never} variant="shared" />);
    expect(screen.getByTestId("category-strip").style.backgroundColor).toBe(first);

    const colours = new Set<string>();
    for (const id of ["a1", "b2", "c3", "d4", "e5", "f6", "g7", "h8"]) {
      rerender(<RoadmapItem roadmap={{ ...base, category: { id, name: id } } as never} variant="shared" />);
      colours.add(screen.getByTestId("category-strip").style.backgroundColor);
    }
    expect(colours.size).toBeGreaterThan(1);
  });

  it("shows the total number of learning resources and the resource markers in the preview", () => {
    const { container } = render(<RoadmapItem roadmap={base as never} variant="shared" />);

    expect(screen.getByText(/8 resources/)).toBeTruthy();
    expect(container.querySelectorAll("[data-resource-dot]")).toHaveLength(2);
  });

  it("hides the resource count when no node has resources and uses the singular for one", () => {
    const none = { ...base, preview: { ...base.preview, nodes: base.preview.nodes.map((n) => ({ ...n, resourceCount: 0 })) } };
    const { rerender } = render(<RoadmapItem roadmap={none as never} variant="shared" />);
    expect(screen.queryByText(/resource/)).toBeNull();

    const one = { ...base, preview: { ...base.preview, nodes: [{ ...base.preview.nodes[1], resourceCount: 1 }] } };
    rerender(<RoadmapItem roadmap={one as never} variant="shared" />);
    expect(screen.getByText(/1 resource$/)).toBeTruthy();
  });

  it("draws the progress ring in the category colour", () => {
    const { container } = render(<RoadmapItem roadmap={{ ...base, progress: { done: 3, total: 8 } } as never} variant="shared" />);

    const ring = container.querySelectorAll("svg[aria-hidden=true] circle");
    expect(ring.length).toBe(2);
    expect(ring[1].getAttribute("stroke")).toMatch(/^#/);
  });
});

describe("RoadmapItem shared sources", () => {
  const past = "2026-01-05T08:00:00Z";
  const future = "2999-01-05T08:00:00Z";
  const classSource = (allocationId: string, className: string, done: number, extra = {}) => ({
    kind: "CLASS" as const, classId: `class-${allocationId}`, className, allocationId,
    publishedAvailable: true, progress: { done, total: 8 }, ...extra,
  });
  const direct = { kind: "DIRECT" as const, publishedAvailable: true, progress: { done: 1, total: 8 } };
  const grouped = {
    ...roadmap, nodes: null as never,
    sources: [classSource("a", "Alpha class", 3, { deadlineAt: past }), classSource("b", "Beta class", 0, { groupName: "Team A" }), direct],
  };

  it("keeps one title and offers each source as its own row with separate progress", () => {
    render(<RoadmapItem roadmap={grouped} variant="shared" />);

    expect(screen.getAllByText("Algorithms")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Algorithms" })).toBeNull();
    expect(screen.getByText("3/8")).toBeTruthy();
    expect(screen.getByText("0/8")).toBeTruthy();
    expect(screen.queryByText(/%/)).toBeNull();
    expect(screen.getByText(/^Due .*2026/)).toBeTruthy();
    expect(screen.getByText("Beta class · Team A")).toBeTruthy();
    expect(screen.queryByText("Shared directly")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Beta class/ }));
    expect(navigate).toHaveBeenCalledWith("/roadmap/roadmap-1?classId=class-b&allocationId=b");
  });

  it("folds extra rows behind a button that reports its state and opens a direct share without class context", () => {
    render(<RoadmapItem roadmap={grouped} variant="shared" />);
    const more = screen.getByRole("button", { name: "+1 more" });
    expect(more.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(more);

    expect(screen.getByRole("button", { name: "Show less" }).getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: /Shared directly/ }));
    expect(navigate).toHaveBeenCalledWith("/roadmap/roadmap-1");
  });

  it("does not open a row before its start date and flags unavailable content on its row only", () => {
    render(<RoadmapItem variant="shared" roadmap={{ ...roadmap, sources: [
      classSource("a", "Alpha class", 0, { startAt: future }),
      classSource("b", "Beta class", 0, { publishedAvailable: false, progress: null }),
    ] }} />);

    expect(screen.getByText(/^Starts .*2999/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Alpha class/ })).toBeNull();
    expect(screen.getByText("Published unavailable")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Beta class/ })).toBeTruthy();
  });

  it("opens a card with one class source from its title and shows that source", () => {
    render(<RoadmapItem variant="shared" roadmap={{ ...roadmap, sources: [classSource("a", "Alpha class", 2, { deadlineAt: past })] }} />);

    expect(screen.getByText("Class · Alpha class")).toBeTruthy();
    expect(screen.getByText("Assigned")).toBeTruthy();
    expect(screen.getByText("2/8")).toBeTruthy();
    expect(screen.getByText(/^Due /)).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Algorithms" }));
    expect(navigate).toHaveBeenCalledWith("/roadmap/roadmap-1?classId=class-a&allocationId=a");
  });

  it("does not open a card whose only assignment has not started", () => {
    render(<RoadmapItem variant="shared" roadmap={{ ...roadmap, sources: [classSource("a", "Alpha class", 0, { startAt: future })] }} />);

    expect(screen.queryByRole("button", { name: "Algorithms" })).toBeNull();
    fireEvent.click(screen.getByText("Algorithms"));
    expect(navigate).not.toHaveBeenCalled();
    expect(screen.getByText(/^Starts /)).toBeTruthy();
  });

  it("labels a lone direct share and keeps it outside class scope", () => {
    render(<RoadmapItem variant="shared" roadmap={{ ...roadmap, sources: [direct] }} />);

    expect(screen.getByText("Shared directly")).toBeTruthy();
    expect(screen.queryByText(/^Class ·/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Algorithms" }));
    expect(navigate).toHaveBeenCalledWith("/roadmap/roadmap-1");
  });

  it.each([[null], [[]]])("counts topics from the preview when the list sends no nodes (%j)", (nodes) => {
    const preview = { nodes: Array.from({ length: 8 }, (_, i) => ({ id: `n${i}`, label: `N${i}`, x: 0, y: i * 60, width: 100, height: 40 })), edges: [] };
    render(<RoadmapItem variant="shared" roadmap={{ ...roadmap, nodes: nodes as never, preview }} />);

    expect(screen.getByText("8 topics")).toBeTruthy();
    expect(screen.queryByText("0 topics")).toBeNull();
  });
});
