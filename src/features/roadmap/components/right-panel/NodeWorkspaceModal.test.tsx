import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import NodeWorkspaceModal from "./NodeWorkspaceModal";

const mocks = vi.hoisted(() => ({
  node: { id: "node-1", type: "RECTANGLE_TOPIC", data: { label: "Algebra" }, position: { x: 1, y: 2 }, style: {} },
  state: { persistenceStatus: "saved" as "saved" | "saving" | "error" | "unconfirmed", connectionStatus: "connected" as "connecting" | "connected" | "disconnected", hasPendingLocalChanges: false },
  dispatch: vi.fn(),
}));

vi.mock("@xyflow/react", () => ({
  useStore: (selector: (state: { nodes: typeof mocks.node[] }) => unknown) => selector({ nodes: mocks.node ? [mocks.node] : [] }),
}));
vi.mock("../../context/HocuspocusContext", () => ({
  useHocuspocusContext: () => mocks.state,
}));
vi.mock("../../../../store/hooks", () => ({ useAppDispatch: () => mocks.dispatch }));
vi.mock("./RightNodePanel", () => ({
  default: ({ workspaceSection }: { workspaceSection: string }) => <div data-testid="workspace-content">{workspaceSection}</div>,
}));

afterEach(() => {
  document.body.innerHTML = "";
  mocks.dispatch.mockClear();
  mocks.state.persistenceStatus = "saved";
  mocks.state.connectionStatus = "connected";
  mocks.state.hasPendingLocalChanges = false;
  mocks.node = { id: "node-1", type: "RECTANGLE_TOPIC", data: { label: "Algebra" }, position: { x: 1, y: 2 }, style: {} };
});

describe("NodeWorkspaceModal", () => {
  it("keeps the selected node in a centered accessible dialog while switching sections", () => {
    const onClose = vi.fn();
    render(<NodeWorkspaceModal nodeId="node-1" initialSection="CONTENT" onClose={onClose} />);

    expect(screen.getByRole("dialog", { name: "Algebra" })).toBeTruthy();
    expect(screen.getByTestId("workspace-content").textContent).toBe("CONTENT");
    fireEvent.click(screen.getByRole("button", { name: "Activities" }));
    expect(screen.getByTestId("workspace-content").textContent).toBe("ACTIVITIES");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("collapses to an accessible icon rail and preserves section navigation", () => {
    render(<NodeWorkspaceModal nodeId="node-1" initialSection="CONTENT" onClose={vi.fn()} />);
    const sidebar = screen.getByRole("navigation", { name: "Node workspace sections" });

    expect(sidebar.className).toContain("xl:w-52");
    expect(sidebar.firstElementChild).toBe(screen.getByRole("button", { name: "Collapse sections sidebar" }));
    fireEvent.click(screen.getByRole("button", { name: "Collapse sections sidebar" }));
    expect(sidebar.className).toContain("xl:w-16");
    expect(screen.getByRole("button", { name: "Content" }).getAttribute("aria-current")).toBe("page");

    fireEvent.click(screen.getByRole("button", { name: "Activities" }));
    expect(screen.getByTestId("workspace-content").textContent).toBe("ACTIVITIES");
    expect(screen.getByRole("button", { name: "Expand sections sidebar" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Expand sections sidebar" }));
    expect(sidebar.className).toContain("xl:w-52");
    expect(screen.getByRole("button", { name: "Activities" }).getAttribute("aria-current")).toBe("page");
  });

  it("waits for a durable checkpoint before closing pending edits", async () => {
    mocks.state.persistenceStatus = "saving";
    mocks.state.hasPendingLocalChanges = true;
    const onClose = vi.fn();
    const view = render(<NodeWorkspaceModal nodeId="node-1" onClose={onClose} />);

    fireEvent.click(screen.getByRole("button", { name: "Close node workspace" }));
    expect(screen.getByRole("alertdialog").textContent).toContain("Finishing save");
    expect(onClose).not.toHaveBeenCalled();

    mocks.state.persistenceStatus = "saved";
    mocks.state.hasPendingLocalChanges = false;
    view.rerender(<NodeWorkspaceModal nodeId="node-1" onClose={onClose} />);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it("requires an explicit choice when a pending checkpoint failed", async () => {
    mocks.state.persistenceStatus = "error";
    mocks.state.hasPendingLocalChanges = true;
    const onClose = vi.fn();
    render(<NodeWorkspaceModal nodeId="node-1" onClose={onClose} />);

    fireEvent.keyDown(screen.getByRole("dialog", { name: "Algebra" }), { key: "Escape" });
    expect(screen.getByRole("alertdialog").textContent).toContain("Draft checkpoint is not confirmed");
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Leave anyway" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it("returns focus to the canvas trigger after a safe close", async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return <><button type="button" onClick={() => setOpen(true)}>Edit selected node</button>{open && <NodeWorkspaceModal nodeId="node-1" onClose={() => setOpen(false)} />}</>;
    }
    render(<Harness />);
    const trigger = screen.getByRole("button", { name: "Edit selected node" });
    trigger.focus();
    fireEvent.click(trigger);
    fireEvent.click(await screen.findByRole("button", { name: "Close node workspace" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Algebra" })).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });

  it("closes the pinned session if its node is removed", async () => {
    const onClose = vi.fn();
    const view = render(<NodeWorkspaceModal nodeId="node-1" onClose={onClose} />);
    mocks.node = null as never;
    view.rerender(<NodeWorkspaceModal nodeId="node-1" onClose={onClose} />);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });
});
