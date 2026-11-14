import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import RoadmapPreview from "./RoadmapPreview";
import { buildPreviewGraph } from "../../utils/roadmap-preview";
import { CATEGORY_COLORS, DEFAULT_CATEGORY_COLOR } from "../../utils/roadmap-category-color";

afterEach(cleanup);

const node = (id: string, x: number, y: number) =>
  ({
    nodeId: id,
    label: `Topic ${id}`,
    style: { position: { x, y }, measured: { width: 140, height: 40 } },
  }) as never;

const graphOf = (count: number, layout: (index: number) => [number, number]) =>
  buildPreviewGraph({
    nodes: Array.from({ length: count }, (_, index) => node(`n${index}`, ...layout(index))),
    edges: Array.from({ length: Math.max(0, count - 1) }, (_, index) => ({
      source: `n${index}`,
      target: `n${index + 1}`,
    })) as never,
  });

describe("RoadmapPreview", () => {
  it("draws a horizontal roadmap with labels and a descriptive label", () => {
    const { container } = render(
      <RoadmapPreview name="Web" graph={graphOf(4, (i) => [i * 200, 0])} />,
    );

    expect(screen.getByRole("img", { name: "Web — 4 nodes" })).toBeTruthy();
    expect(container.querySelectorAll("rect")).toHaveLength(4);
    expect(container.querySelectorAll("path")).toHaveLength(3);
    expect(screen.getByText("Topic n0")).toBeTruthy();
  });

  it("keeps all 8 nodes of a tall zigzag roadmap inside the viewBox", () => {
    const { container } = render(
      <RoadmapPreview name="Zigzag" graph={graphOf(8, (i) => [(i % 2) * 260, i * 150])} />,
    );

    const svg = container.querySelector("svg") as SVGSVGElement;
    const [vx, vy, vw, vh] = svg.getAttribute("viewBox")!.split(" ").map(Number);
    const rects = Array.from(container.querySelectorAll("rect"));

    expect(rects).toHaveLength(8);
    for (const rect of rects) {
      const x = Number(rect.getAttribute("x"));
      const y = Number(rect.getAttribute("y"));
      expect(x).toBeGreaterThanOrEqual(vx);
      expect(y).toBeGreaterThanOrEqual(vy);
      expect(x + Number(rect.getAttribute("width"))).toBeLessThanOrEqual(vx + vw);
      expect(y + Number(rect.getAttribute("height"))).toBeLessThanOrEqual(vy + vh);
    }
  });

  it("hides labels on a 60-node roadmap but still draws every node", () => {
    const { container } = render(
      <RoadmapPreview name="Huge" graph={graphOf(60, (i) => [(i % 6) * 200, Math.floor(i / 6) * 100])} />,
    );

    expect(container.querySelectorAll("rect")).toHaveLength(60);
    expect(container.querySelectorAll("text")).toHaveLength(0);
  });

  it("shows a static fallback with the label when there is no diagram data", () => {
    const { container } = render(
      <RoadmapPreview name="Empty" graph={buildPreviewGraph({ nodes: [], edges: [] })} fallbackLabel="Backend" />,
    );

    expect(container.querySelector("svg")).toBeNull();
    expect(screen.getByRole("img", { name: "Empty — no diagram available" })).toBeTruthy();
    expect(screen.getByText("Backend")).toBeTruthy();
  });

  it("falls back for roadmaps whose nodes have no position", () => {
    const graph = buildPreviewGraph({
      nodes: [{ nodeId: "a", label: "A", style: undefined } as never],
    });
    render(<RoadmapPreview name="No position" graph={graph} />);

    expect(screen.getByRole("img", { name: "No position — no diagram available" })).toBeTruthy();
  });

  describe("category colour and node detail", () => {
    const richGraph = buildPreviewGraph({
      nodes: [
        { nodeId: "start", label: "Course", nodeType: "NO_TOPIC_NODE", resources: [], style: { position: { x: 0, y: 0 }, measured: { width: 140, height: 40 } } },
        { nodeId: "t1", label: "HTML basics", nodeType: "TOPIC_NODE", resources: [{ resourceId: "r1" }, { resourceId: "r2" }], style: { position: { x: 0, y: 150 }, measured: { width: 140, height: 40 } } },
        { nodeId: "t2", label: "CSS", nodeType: "TOPIC_NODE", resources: [], style: { position: { x: 300, y: 150 }, measured: { width: 140, height: 40 } } },
      ] as never,
      edges: [{ source: "start", target: "t1" }, { source: "start", target: "t2" }] as never,
    });
    const teal = CATEGORY_COLORS.find((c) => c.key === "teal")!;

    it("paints the preview background, connections and node borders with the category colour", () => {
      const { container } = render(<RoadmapPreview name="Web" graph={richGraph} color={teal} />);

      const svg = container.querySelector("svg") as SVGSVGElement;
      expect(svg.style.backgroundColor).not.toBe("");
      expect(container.querySelector("g[fill=none]")?.getAttribute("stroke")).toBe(teal.line);
      const topicRect = container.querySelector('g[data-kind="topic"] rect');
      expect(topicRect?.getAttribute("stroke")).toBe(teal.node);
      expect(topicRect?.getAttribute("fill")).toBe("#ffffff");
    });

    it("draws start and end nodes as solid pills and topic nodes as white cards", () => {
      const { container } = render(<RoadmapPreview name="Web" graph={richGraph} color={teal} />);

      const title = container.querySelector('g[data-kind="title"] rect') as SVGRectElement;
      expect(title.getAttribute("fill")).toBe(teal.strong);
      expect(Number(title.getAttribute("rx"))).toBe(Number(title.getAttribute("height")) / 2);
      const topic = container.querySelector('g[data-kind="topic"] rect') as SVGRectElement;
      expect(Number(topic.getAttribute("rx"))).toBeLessThan(Number(topic.getAttribute("height")) / 2);
    });

    it("marks only topic nodes that have learning resources", () => {
      const { container } = render(<RoadmapPreview name="Web" graph={richGraph} color={teal} />);

      const dots = container.querySelectorAll("[data-resource-dot]");
      expect(dots).toHaveLength(1);
      expect(dots[0].getAttribute("fill")).toBe(teal.dot);
      expect(container.querySelector('g[data-kind="title"] [data-resource-dot]')).toBeNull();
    });

    it("shows text-like placeholder lines instead of tiny labels when the drawing is shrunk", () => {
      const tall = buildPreviewGraph({
        nodes: Array.from({ length: 8 }, (_, i) => ({
          nodeId: "n" + i,
          label: "Topic number " + i,
          nodeType: "TOPIC_NODE",
          style: { position: { x: (i % 2) * 260, y: i * 150 }, measured: { width: 140, height: 40 } },
        })) as never,
      });
      const { container } = render(<RoadmapPreview name="Tall" graph={tall} color={teal} />);

      expect(container.querySelectorAll("text")).toHaveLength(0);
      expect(container.querySelectorAll("line")).toHaveLength(8);
      expect(container.querySelectorAll("rect")).toHaveLength(8);
    });

    it("keeps real labels, and no placeholder lines, when the drawing is small enough to read", () => {
      const { container } = render(<RoadmapPreview name="Web" graph={richGraph} color={teal} />);

      expect(container.querySelectorAll("text").length).toBeGreaterThan(0);
      expect(container.querySelectorAll("line")).toHaveLength(0);
    });

    it("uses the brand colour when no category colour is given and tints the fallback frame", () => {
      const { container, rerender } = render(<RoadmapPreview name="Web" graph={richGraph} />);
      expect(container.querySelector('g[data-kind="title"] rect')?.getAttribute("fill")).toBe(DEFAULT_CATEGORY_COLOR.strong);

      rerender(<RoadmapPreview name="Web" graph={buildPreviewGraph(null)} color={teal} fallbackLabel="Backend" />);
      const frame = screen.getByRole("img", { name: "Web — no diagram available" });
      expect(frame.style.backgroundColor).not.toBe("");
      expect(screen.getByText("Backend").style.color).not.toBe("");
    });
  });
});
