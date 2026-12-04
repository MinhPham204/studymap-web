import { createRef } from "react";
import type { Node } from "@xyflow/react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import NodeFloatingToolbar from "./NodeFloatingToolbar";

const mocks = vi.hoisted(() => ({ transform: [0, 0, 1] as [number, number, number] }));

vi.mock("@xyflow/react", () => ({
  useStore: () => mocks.transform,
  useReactFlow: () => ({
    flowToScreenPosition: ({ x, y }: { x: number; y: number }) => ({
      x: x * mocks.transform[2] + mocks.transform[0],
      y: y * mocks.transform[2] + mocks.transform[1],
    }),
  }),
}));

afterEach(cleanup);

describe("NodeFloatingToolbar", () => {
  it("opens the selected node workspace from Edit", () => {
    const hostRef = createRef<HTMLDivElement>();
    const onEdit = vi.fn();
    const node = { id: "node-1", position: { x: 200, y: 200 }, measured: { width: 100, height: 60 } } as Node;
    render(
      <div>
        <div ref={hostRef} />
        <NodeFloatingToolbar node={node} hostRef={hostRef} visible onEdit={onEdit} />
      </div>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Edit selected node" }));
    expect(onEdit).toHaveBeenCalledOnce();
  });

  it("repositions with pan and zoom and clamps to the canvas bounds", () => {
    const hostRef = createRef<HTMLDivElement>();
    const node = { id: "node-1", position: { x: 570, y: 200 }, measured: { width: 100, height: 60 } } as Node;
    const rect = { left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600, x: 0, y: 0, toJSON: () => ({}) };
    const sizedHosts = new WeakSet<HTMLDivElement>();
    const attachHost = (element: HTMLDivElement | null) => {
      if (!element) return;
      if (!sizedHosts.has(element)) {
        Object.defineProperty(element, "getBoundingClientRect", { value: () => rect });
        sizedHosts.add(element);
      }
      (hostRef as { current: HTMLDivElement | null }).current = element;
    };
    const view = render(
      <div>
        <div ref={attachHost} />
        <NodeFloatingToolbar node={node} hostRef={hostRef} visible onEdit={vi.fn()} />
      </div>,
    );

    expect(hostRef.current?.getBoundingClientRect().right).toBe(800);
    expect((screen.getByRole("toolbar") as HTMLDivElement).style.left).toBe("568px");
    expect((screen.getByRole("toolbar") as HTMLDivElement).style.top).toBe("146px");

    mocks.transform = [20, 30, 1.2];
    view.rerender(
      <div>
        <div ref={attachHost} />
        <NodeFloatingToolbar node={node} hostRef={hostRef} visible onEdit={vi.fn()} />
      </div>,
    );

    expect((screen.getByRole("toolbar") as HTMLDivElement).style.left).toBe("688px");
    expect((screen.getByRole("toolbar") as HTMLDivElement).style.top).toBe("216px");
  });
});
