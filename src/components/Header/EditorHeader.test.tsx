import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import EditorHeader from "./EditorHeader";
import { useHocuspocusContext } from "../../features/roadmap/context/HocuspocusContext";
import { RoadmapService } from "../../service/roadmap.service";
import { classroomService } from "../../features/classes/class.service";
import { toast } from "react-toastify";

vi.mock("../../features/roadmap/context/HocuspocusContext", () => ({
  useHocuspocusContext: vi.fn(),
}));
vi.mock("react-toastify", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("../../features/classes/class.service", () => ({ classroomService: { get: vi.fn(), requestRedo: vi.fn() } }));
const session = vi.hoisted(() => ({ subject: "teacher-1" as string | undefined }));
vi.mock("../../lib/keycloak-provider", () => ({
  useKeycloak: () => ({ keycloak: { tokenParsed: session.subject ? { sub: session.subject } : undefined }, initialized: true }),
}));

const roadmap = {
  id: "roadmap-1",
  name: "Draft roadmap",
  nodes: [],
  edges: [],
  scope: "PUBLIC",
  category: null,
  ownerId: "teacher-1",
  totalStar: 0,
};

describe("EditorHeader Draft and Publish status", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    session.subject = "teacher-1";
    vi.mocked(useHocuspocusContext).mockReturnValue({
      provider: null,
      nodesMap: null,
      edgesMap: null,
      roadmapInfoMap: null,
      undoManager: null,
      persistenceStatus: "saving",
      connectionStatus: "connected",
      hasPendingLocalChanges: false,
      savedCheckpoint: null,
    });
    vi.spyOn(RoadmapService, "getPublishConflicts").mockResolvedValue({ result: [] } as never);
    vi.spyOn(RoadmapService, "getPublishPlacementImpacts").mockResolvedValue({ result: [] } as never);
    vi.spyOn(RoadmapService, "getRoadmapDraft").mockResolvedValue({ result: { attachments: [] } } as never);
    vi.spyOn(RoadmapService, "getCurrentPublishedRoadmap").mockResolvedValue({ result: { attachments: [] } } as never);
    vi.mocked(classroomService.get).mockResolvedValue({ classId: "class-1", students: [] } as never);
    vi.stubGlobal("crypto", { randomUUID: () => "publish-request-1" });
    vi.stubGlobal("confirm", vi.fn(() => true));
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("hides Publish from a shared editor, explains why and keeps Draft tools", () => {
    session.subject = "co-editor";
    render(<MemoryRouter><EditorHeader roadmap={roadmap} setRoadmap={vi.fn()} /></MemoryRouter>);

    expect(screen.queryByRole("button", { name: "Publish" })).toBeNull();
    expect(screen.getByText("Only the roadmap owner can publish")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Import JSON" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Preview Published Roadmap" })).toBeTruthy();
  });

  it.each([
    ["owner is unknown", "", "teacher-1", false],
    ["session subject is unknown", "teacher-1", undefined, true],
  ])("does not offer Publish while the %s", (_label, ownerId, subject, showsNotice) => {
    session.subject = subject;
    render(<MemoryRouter><EditorHeader roadmap={{ ...roadmap, ownerId }} setRoadmap={vi.fn()} /></MemoryRouter>);

    expect(screen.queryByRole("button", { name: "Publish" })).toBeNull();
    expect(screen.queryByText("Only the roadmap owner can publish") !== null).toBe(showsNotice);
  });

  it("shows an in-app Publish confirmation when there are no redo candidates", async () => {
    const publish = vi.spyOn(RoadmapService, "publishRoadmap").mockResolvedValue({
      result: { roadmapId: "roadmap-1", publishEventId: "publish-event-4" },
    } as never);
    render(<MemoryRouter><EditorHeader roadmap={roadmap} setRoadmap={vi.fn()} /></MemoryRouter>);

    expect(screen.getByRole("status").textContent).toContain("Saving Draft");
    expect(screen.queryByRole("button", { name: "Live View" })).toBeNull();
    expect(screen.getByRole("button", { name: "Preview Published Roadmap" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));
    expect(await screen.findByRole("dialog", { name: "Publish roadmap?" })).toBeTruthy();
    expect(screen.getByText("Publish the saved Draft as the current roadmap. Students will see the update after it is published.")).toBeTruthy();
    expect(publish).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Confirm Publish" }));
    await waitFor(() => expect(publish).toHaveBeenCalledWith("roadmap-1", "publish-request-1", {}, {}));
    expect(window.confirm).not.toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith("The current Published roadmap has been updated.");
  });

  it("allows first publish when no current Published version exists", async () => {
    vi.mocked(RoadmapService.getCurrentPublishedRoadmap).mockRejectedValue({response:{status:404,data:{code:1039}}});
    const publish=vi.spyOn(RoadmapService,"publishRoadmap").mockResolvedValue({result:{roadmapId:"roadmap-1",publishEventId:"first"}} as never);
    render(<MemoryRouter><EditorHeader roadmap={roadmap} setRoadmap={vi.fn()}/></MemoryRouter>);
    fireEvent.click(screen.getByRole("button",{name:"Publish"}));fireEvent.click(await screen.findByRole("button",{name:"Confirm Publish"}));
    await waitFor(()=>expect(publish).toHaveBeenCalledWith("roadmap-1","publish-request-1",{},{}));
  });
  it.each([{status:403,data:{code:1009}},{status:404,data:{code:9999}},{status:500,data:{code:1039}}])("does not ignore other Published errors: %j", async response => {
    vi.mocked(RoadmapService.getCurrentPublishedRoadmap).mockRejectedValue({response});const publish=vi.spyOn(RoadmapService,"publishRoadmap").mockResolvedValue({} as never);
    render(<MemoryRouter><EditorHeader roadmap={roadmap} setRoadmap={vi.fn()}/></MemoryRouter>);fireEvent.click(screen.getByRole("button",{name:"Publish"}));await waitFor(()=>expect(toast.error).toHaveBeenCalled());expect(publish).not.toHaveBeenCalled();expect(screen.queryByRole("button",{name:"Confirm Publish"})).toBeNull();
  });

  it("reports checkpoint timeout/failure and ends the pending state", async () => {
    vi.spyOn(RoadmapService, "publishRoadmap").mockRejectedValue(new Error("checkpoint timeout"));
    render(<MemoryRouter><EditorHeader roadmap={roadmap} setRoadmap={vi.fn()} /></MemoryRouter>);

    fireEvent.click(screen.getByRole("button", { name: "Publish" }));
    fireEvent.click(await screen.findByRole("button", { name: "Confirm Publish" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(
      "Publish failed. Check your connection and review the Draft before trying again.",
    ));
    expect((screen.getByRole("button", { name: "Publish" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("leaves redo choices unchecked until a student is selected in the Publish confirmation", async () => {
    vi.spyOn(RoadmapService, "getRoadmapDraft").mockResolvedValue({ result: { attachments: [
      { logicalActivityId: "activity-1", assetType: "QUIZ", assetId: "quiz-new", scope: "NODE", nodeId: "node-1" },
    ] } } as never);
    vi.spyOn(RoadmapService, "getCurrentPublishedRoadmap").mockResolvedValue({ result: { attachments: [
      { logicalActivityId: "activity-1", assetType: "QUIZ", assetId: "quiz-old", scope: "NODE", nodeId: "node-1" },
    ] } } as never);
    vi.spyOn(RoadmapService, "getAssetUsage").mockResolvedValue({ result: [{ state: "ALLOCATION_SHARED", classId: "class-1", allocationId: "allocation-1" }] } as never);
    vi.mocked(classroomService.get).mockResolvedValue({ classId: "class-1", name: "Biology", students: [{ userId: "student-1", displayName: "Student One" }] } as never);
    vi.mocked(classroomService.requestRedo).mockResolvedValue([] as never);
    const publish = vi.spyOn(RoadmapService, "publishRoadmap").mockResolvedValue({
      result: { roadmapId: "roadmap-1", publishEventId: "publish-event-4" },
    } as never);
    render(<MemoryRouter><EditorHeader roadmap={roadmap} setRoadmap={vi.fn()} /></MemoryRouter>);

    fireEvent.click(screen.getByRole("button", { name: "Publish" }));
    expect(await screen.findByRole("dialog", { name: "Review redo requests before Publish" })).toBeTruthy();
    expect((screen.getByLabelText("Student One") as HTMLInputElement).checked).toBe(false);
    fireEvent.click(screen.getByLabelText("Student One"));
    fireEvent.change(screen.getByLabelText("Reason for redo"), { target: { value: "Question corrected" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm Publish" }));

    await waitFor(() => expect(publish).toHaveBeenCalled());
    await waitFor(() => expect(classroomService.requestRedo).toHaveBeenCalledWith("class-1", "allocation-1", {
      logicalActivityId: "activity-1", changeEventId: "publish-event-4", assetType: "QUIZ", assetId: "quiz-new",
      studentIds: ["student-1"], reason: "Question corrected",
    }));
  });

  it("keeps Publish usable to retry after a checkpoint failure", () => {
    vi.mocked(useHocuspocusContext).mockReturnValue({
      provider: null,
      nodesMap: null,
      edgesMap: null,
      roadmapInfoMap: null,
      undoManager: null,
      persistenceStatus: "error",
      connectionStatus: "connected",
      hasPendingLocalChanges: true,
      savedCheckpoint: null,
    });
    render(<MemoryRouter><EditorHeader roadmap={roadmap} setRoadmap={vi.fn()} /></MemoryRouter>);

    expect((screen.getByRole("button", { name: "Publish" }) as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByRole("status").textContent).toContain("Draft save failed");
  });
});
