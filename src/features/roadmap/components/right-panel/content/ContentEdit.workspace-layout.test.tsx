import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { NodeData } from "../../../../../types/Node";
import ContentEdit from "./ContentEdit";

vi.mock("../../../hooks/useUpdateNode", () => ({ useUpdateNode: () => vi.fn() }));
vi.mock("../../../../../store/hooks", () => ({ useAppSelector: () => "roadmap-1" }));

const nodeData = { label: "Java Foundations", content: "<p>Draft content</p>" } as NodeData;

describe("ContentEdit in Node Workspace", () => {
  it("prioritizes the editor and keeps import and structure controls on the compact toolbar", async () => {
    const { container } = render(
      <ContentEdit
        id="node-1"
        content={nodeData.content}
        setOpenContent={vi.fn()}
        nodeTitle={nodeData.label}
        nodeData={nodeData}
        workspaceMode
      />,
    );

    expect(screen.queryByRole("heading", { name: "Content" })).toBeNull();
    expect(screen.queryByText("Write like a normal document.")).toBeNull();
    expect(screen.queryByText("Quick sections:")).toBeNull();
    expect(screen.queryByRole("button", { name: /Generate Draft/i })).toBeNull();
    expect(screen.getByRole("combobox", { name: "Insert Structure" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Import file" })).toBeTruthy();
    expect(container.querySelector(".node-workspace-toolbar")).toBeTruthy();

    fireEvent.change(screen.getByRole("combobox", { name: "Insert Structure" }), { target: { value: "overview" } });
    expect(container.querySelector(".ProseMirror")?.textContent).toContain("Introduce the main idea");

    expect(container.querySelector(".node-workspace-content")).toBeTruthy();
    expect(container.querySelector(".node-workspace-content")?.className).toContain("overflow-auto");
  });

  it("keeps less-used media controls under More Tools", () => {
    render(
      <ContentEdit
        id="node-1"
        content={nodeData.content}
        setOpenContent={vi.fn()}
        nodeTitle={nodeData.label}
        nodeData={nodeData}
        workspaceMode
      />,
    );

    expect(screen.queryByRole("button", { name: "Image" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "More tools" }));
    expect(screen.getByRole("button", { name: "Image" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "YouTube" })).toBeTruthy();
  });
});
