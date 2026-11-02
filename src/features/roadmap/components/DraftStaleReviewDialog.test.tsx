import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import DraftStaleReviewDialog from "./DraftStaleReviewDialog";
import type { RoadmapResponse, RoadmapPublishedResponse } from "../../../types/dto/roadmap.dto";

const draft: RoadmapResponse = {
  id: "roadmap-1",
  name: "Draft title",
  description: "Draft description",
  nodes: [
    { nodeId: "same", label: "Draft title", content: "Updated" },
    { nodeId: "new", label: "New node", content: "New content" },
  ] as never,
  edges: [{ edgeId: "draft-edge", source: "same", target: "new" }] as never,
  scope: "GROUP",
  category: null,
  ownerId: "teacher-1",
  totalStar: 0,
};

const published: RoadmapPublishedResponse = {
  roadmapId: "roadmap-1",
  publishEventId: "publish-event-2",
  checkpointId: "checkpoint-2",
  checkpointSequence: 2,
  name: "Published title",
  nodes: [
    { nodeId: "same", label: "Old title", content: "Old content" },
    { nodeId: "removed", label: "Removed node", content: "Old node" },
  ] as never,
  edges: [{ edgeId: "published-edge", source: "same", target: "removed" }] as never,
  category: null,
  publishedBy: "teacher-1",
  publishedAt: "2026-10-25T10:00:00.000Z",
};

afterEach(() => cleanup());

describe("DraftStaleReviewDialog", () => {
  it("shows baseline differences and requires an explicit continue decision", () => {
    const onContinue = vi.fn();
    const onLeave = vi.fn();
    render(
      <DraftStaleReviewDialog
        roadmap={draft}
        baselinePublishEventId={null}
        currentPublishEventId={published.publishEventId!}
        latestPublished={published}
        onContinue={onContinue}
        onLeave={onLeave}
      />,
    );

    expect(screen.getByRole("dialog", { name: /Published baseline needs review/i })).toBeTruthy();
    expect(screen.getByText(/Baseline event unknown/)).toBeTruthy();
    expect(screen.getByText(/Nodes: 1 added · 1 removed · 1 content\/title changed/)).toBeTruthy();
    expect(screen.getByText(/Connections: 1 added · 1 removed/)).toBeTruthy();
    expect(onContinue).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Continue with saved Draft" }));
    expect(onContinue).toHaveBeenCalledOnce();
  });

  it("leaves without continuing when Escape is pressed", () => {
    const onLeave = vi.fn();
    render(
      <DraftStaleReviewDialog
        roadmap={draft}
        baselinePublishEventId="publish-event-1"
        currentPublishEventId={published.publishEventId!}
        latestPublished={published}
        onContinue={vi.fn()}
        onLeave={onLeave}
      />,
    );

    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onLeave).toHaveBeenCalledOnce();
  });

  it("does not let the teacher continue when the comparison snapshot failed to load", () => {
    render(
      <DraftStaleReviewDialog
        roadmap={draft}
        baselinePublishEventId="publish-event-1"
        currentPublishEventId={published.publishEventId!}
        onContinue={vi.fn()}
        onLeave={vi.fn()}
      />,
    );

    expect(screen.getByRole("alert").textContent).toContain("differences cannot be verified");
    expect((screen.getByRole("button", { name: "Continue with saved Draft" }) as HTMLButtonElement).disabled).toBe(true);
  });
});
