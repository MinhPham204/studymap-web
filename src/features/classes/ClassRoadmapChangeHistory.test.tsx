import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ClassRoadmapChangeHistory from "./ClassRoadmapChangeHistory";

const { changeHistory } = vi.hoisted(() => ({ changeHistory: vi.fn() }));
vi.mock("./class.service", () => ({ classroomService: { changeHistory }, classError: () => "Unable to load change history." }));

describe("ClassRoadmapChangeHistory", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    changeHistory.mockResolvedValue([{ eventId: "event-1", publishedEventId: "publish-1", createdAt: "2026-10-29T00:00:00Z", deliveryStatus: "SENT", changes: [{ type: "ACTIVITY_UPDATED", titleBefore: "Quiz old", titleAfter: "Quiz new" }] }]);
  });

  it("shows a safe update summary and links to this allocation's current roadmap", async () => {
    render(<MemoryRouter><ClassRoadmapChangeHistory classId="class-1" allocationId="allocation-1" roadmapId="roadmap-1" audience="student" /></MemoryRouter>);
    expect(await screen.findByText(/Quiz new/)).toBeTruthy();
    expect(screen.getByText("Notification sent")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Open current class roadmap" }).getAttribute("href"))
      .toContain("classId=class-1&allocationId=allocation-1");
    expect(changeHistory).toHaveBeenCalledWith("class-1", "allocation-1", "student");
  });
});
