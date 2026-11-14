import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const updateNodeMock = vi.fn();
vi.mock("../../../../../store/hooks", () => ({ useAppSelector: () => "roadmap-1" }));
vi.mock("../../../hooks/useUpdateNode", () => ({ useUpdateNode: () => updateNodeMock }));
vi.mock("./BackgroundNode", () => ({ default: () => null }));
vi.mock("./BorderNode", () => ({ default: () => null }));
vi.mock("./TextAlign", () => ({ default: () => null }));
vi.mock("./TextColor", () => ({ default: () => null }));
vi.mock("./Dimension", () => ({ default: () => null }));
vi.mock("./TextSize", () => ({ default: () => null }));

import ResourceProperties from "./ResourceProperties";
import type { Resource } from "../../../../../types/Node";

afterEach(() => { cleanup(); updateNodeMock.mockReset(); });

describe("Draft node resource properties", () => {
  const resources: Resource[] = [
    { resourceId: "a", title: "A", fileId: "file-a", url: "/a", kind: "PDF", purpose: "LESSON", required: true, order: 0 },
    { resourceId: "b", title: "B", fileId: "file-b", url: "/b", kind: "DOCX", purpose: "PRACTICE", required: false, order: 1 },
  ];
  const renderPanel = () => render(<ResourceProperties id="node-1" data={{ label: "Node", resources }} position={{ x: 0, y: 0 }} style={{}} />);
  const applyLastUpdate = () => {
    const [nodeId, updater] = updateNodeMock.mock.calls.at(-1)!;
    return (updater as (node: { id: string; data: { resources: Resource[] } }) => { data: { resources: Resource[] } })({ id: nodeId as string, data: { resources } });
  };

  it("edits titles and persists the moved order through the Draft node updater", () => {
    renderPanel();
    const title = screen.getByLabelText("Resource title: A") as HTMLInputElement;
    fireEvent.focus(title);
    fireEvent.change(title, { target: { value: "A revised" } });
    fireEvent.blur(title);
    expect(applyLastUpdate().data.resources[0].title).toBe("A revised");

    fireEvent.change(screen.getByLabelText("Type: A"), { target: { value: "DOCX" } });
    expect(applyLastUpdate().data.resources[0].kind).toBe("DOCX");
    fireEvent.change(screen.getByLabelText("Purpose: A"), { target: { value: "PRACTICE" } });
    expect(applyLastUpdate().data.resources[0].purpose).toBe("PRACTICE");

    fireEvent.click(screen.getByRole("button", { name: "Move B up" }));
    const reordered = applyLastUpdate().data.resources;
    expect(reordered.map((item) => item.resourceId)).toEqual(["b", "a"]);
    expect(reordered.map((item) => item.order)).toEqual([0, 1]);
  });

  it("removes only the selected Draft reference", () => {
    renderPanel();
    fireEvent.click(screen.getByRole("button", { name: "Remove A" }));
    expect(applyLastUpdate().data.resources.map((item) => item.resourceId)).toEqual(["b"]);
  });
});
