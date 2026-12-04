import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@xyflow/react", () => ({
  Handle: () => null,
  NodeResizer: () => null,
  Position: { Top: "top", Left: "left", Right: "right", Bottom: "bottom" },
  useStore: (selector: (state: { nodes: unknown[] }) => unknown) => selector({ nodes: [] }),
}));

import ResourceNode from "./ResourceNode";
import { getResourceHref } from "./resource-link";
import type { NodeData, Resource } from "../../../../types/Node";
import type { Node, NodeProps } from "@xyflow/react";

afterEach(cleanup);

describe("Published node resources", () => {
  it("rejects unsafe legacy URLs while preserving HTTP(S) references", () => {
    expect(getResourceHref({ title: "Unsafe", url: "javascript:alert(1)" })).toBeNull();
    expect(getResourceHref({ title: "Guide", url: "https://example.org/guide" })).toBe("https://example.org/guide");
    expect(getResourceHref({ title: "Local", url: "//example.org/guide" })).toBeNull();
  });

  it("renders resources in metadata order and routes unsupported office files to download", () => {
    const resources: Resource[] = [
      { resourceId: "doc", fileId: "file-doc", title: "Notes", kind: "DOCX", order: 1 },
      { resourceId: "pdf", fileId: "file-pdf", title: "Lesson", kind: "PDF", order: 0 },
      { resourceId: "other", fileId: "file-other", title: "Workbook", kind: "REFERENCE", order: 2 },
    ];
    const props = { id: "n1", data: { label: "Study", resources } as NodeData, selected: false } as NodeProps<Node>;
    render(<ResourceNode {...props} />);

    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("aria-label"))).toEqual(["Open Lesson", "Download Notes", "Download Workbook"]);
    expect(links[0].getAttribute("href")).toMatch(/\/storage\/file\/file-pdf\/access$/);
    expect(links[1].getAttribute("href")).toMatch(/\/storage\/file\/file-doc\/download$/);
    expect(links[2].getAttribute("href")).toMatch(/\/storage\/file\/file-other\/download$/);
    expect(links[0].getAttribute("target")).toBe("_blank");
    expect(links[0].getAttribute("rel")).toContain("noopener");
  });
});
