import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, useParams } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ContentLibraryPage from "./ContentLibraryPage";
import { ContentLibraryService } from "../service/content-library.service";
import { RoadmapService } from "../service/roadmap.service";
import { classroomService } from "../features/classes/class.service";

vi.mock("../service/content-library.service", () => ({ ContentLibraryService: { list: vi.fn(), preview: vi.fn(), setListed: vi.fn() } }));
vi.mock("../service/roadmap.service", () => ({ RoadmapService: { getMyRoadmap: vi.fn(), getRoadmapDraft: vi.fn(), attachActivityToDraft: vi.fn(), createAndAttachDraftActivity: vi.fn(), getAssetUsage: vi.fn(), replaceDraftActivity: vi.fn(), getCurrentPublishedRoadmap: vi.fn(), replacePublishedActivity: vi.fn() } }));
vi.mock("../features/classes/class.service", () => ({ classroomService: { list: vi.fn(), get: vi.fn(), addPlacement: vi.fn(), overrideSharedActivity: vi.fn(), replacePlacement: vi.fn(), requestRedo: vi.fn() } }));

const assets = {
  ASSIGNMENT: [{ id: "a1", title: "Assignment one", description: "Instructions", assetType: "ASSIGNMENT", listed: true }],
  QUIZ: [{ id: "q1", title: "Quiz one", description: "Questions", assetType: "QUIZ", listed: true }],
  FLASHCARD: [{ id: "f1", title: "Flashcard one", description: "Terms", assetType: "FLASHCARD", listed: true }],
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(RoadmapService.getMyRoadmap).mockResolvedValue({ code: 1000, result: { data: [
    { id: "r1", name: "Roadmap one", nodes: [], edges: [], scope: "GROUP", category: null, ownerId: "teacher", totalStar: 0 },
    { id: "r2", name: "Roadmap two", nodes: [], edges: [], scope: "GROUP", category: null, ownerId: "teacher", totalStar: 0 },
  ] } } as never);
  vi.mocked(RoadmapService.getRoadmapDraft).mockImplementation(async (roadmapId: string) => ({ code: 1000, result: { id: roadmapId, roadmapId, name: `Draft ${roadmapId}`, nodes: [{ nodeId: "n1", label: "Node one" }], edges: [], scope: "GROUP", category: null, ownerId: "teacher", totalStar: 0, checkpointSequence: 1 } } as never));
  vi.mocked(RoadmapService.attachActivityToDraft).mockResolvedValue({ code: 1000 } as never);
  vi.mocked(RoadmapService.getAssetUsage).mockResolvedValue({ code: 1000, result: [] } as never);
  vi.mocked(ContentLibraryService.list).mockImplementation(async (kind) => ({ code: 1000, result: { data: assets[kind], page: 0, size: 50, totalElements: assets[kind].length, totalPages: 1 } } as never));
  vi.mocked(classroomService.list).mockResolvedValue([] as never);
});
afterEach(cleanup);

function QuizRouteProbe() {
  const location = useLocation();
  const { quizId } = useParams();
  return <output data-testid="quiz-route">{`${quizId}|${location.search}`}</output>;
}

async function selectLibraryKind(label: string, title: string) {
  render(<MemoryRouter><ContentLibraryPage /></MemoryRouter>);
  if (label !== "Assignments") fireEvent.click(screen.getByRole("button", { name: new RegExp(label) }));
  await screen.findByText(title);
}

async function openAttach(title: string) {
  fireEvent.click(screen.getByRole("button", { name: "Attach" }));
  await screen.findByRole("dialog", { name: `Attach ${title}` });
  await screen.findByRole("option", { name: "Roadmap one" });
}

describe("ContentLibraryPage attachment scope", () => {
  it("opens a Quiz in the shared editor and keeps the Library return route", async () => {
    render(<MemoryRouter initialEntries={["/content-library"]}><Routes>
      <Route path="/content-library" element={<ContentLibraryPage />} />
      <Route path="/quizzes/:quizId/questions" element={<QuizRouteProbe />} />
    </Routes></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: /Quizzes/ }));
    await screen.findByText("Quiz one");
    fireEvent.click(screen.getByRole("button", { name: "Open Quiz one" }));
    await waitFor(() => expect(screen.getByTestId("quiz-route").textContent).toBe("q1|?returnTo=%2Fcontent-library"));
  });

  it("attaches Assignment at roadmap scope without asking for a node", async () => {
    await selectLibraryKind("Assignments", "Assignment one");
    await openAttach("Assignment one");
    expect(screen.queryByLabelText("Draft node")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Confirm attachment" }));
    await waitFor(() => expect(RoadmapService.attachActivityToDraft).toHaveBeenCalledWith("r1", {
      assetType: "ASSIGNMENT", assetId: "a1", scope: "ROADMAP", nodeId: null, position: 0,
    }));
  });

  it("attaches Flashcards at roadmap scope without asking for a node", async () => {
    await selectLibraryKind("Flashcards", "Flashcard one");
    await openAttach("Flashcard one");
    expect(screen.queryByLabelText("Draft node")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Confirm attachment" }));
    await waitFor(() => expect(RoadmapService.attachActivityToDraft).toHaveBeenCalledWith("r1", expect.objectContaining({
      assetType: "FLASHCARD", assetId: "f1", scope: "ROADMAP", nodeId: null,
    })));
  });

  it("allows a Quiz to be attached at roadmap level or a selected node", async () => {
    await selectLibraryKind("Quizzes", "Quiz one");
    await openAttach("Quiz one");
    fireEvent.change(screen.getByLabelText("Attach at"), { target: { value: "ROADMAP" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm attachment" }));
    await waitFor(() => expect(RoadmapService.attachActivityToDraft).toHaveBeenCalledWith("r1", expect.objectContaining({ assetType: "QUIZ", assetId: "q1", scope: "ROADMAP", nodeId: null })));

    await openAttach("Quiz one");
    fireEvent.change(screen.getByLabelText("Attach at"), { target: { value: "NODE" } });
    await screen.findByRole("option", { name: "Node one" });
    fireEvent.change(screen.getByLabelText("Draft node"), { target: { value: "n1" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm attachment" }));
    await waitFor(() => expect(RoadmapService.attachActivityToDraft).toHaveBeenLastCalledWith("r1", expect.objectContaining({ assetType: "QUIZ", assetId: "q1", scope: "NODE", nodeId: "n1" })));
  });

  it("reuses one asset on more than one roadmap with independent attachments", async () => {
    await selectLibraryKind("Assignments", "Assignment one");
    await openAttach("Assignment one");
    fireEvent.click(screen.getByRole("button", { name: "Confirm attachment" }));
    await waitFor(() => expect(RoadmapService.attachActivityToDraft).toHaveBeenCalledTimes(1));
    await openAttach("Assignment one");
    fireEvent.change(screen.getByLabelText("Roadmap"), { target: { value: "r2" } });
    await waitFor(() => expect(RoadmapService.getRoadmapDraft).toHaveBeenLastCalledWith("r2"));
    fireEvent.click(screen.getByRole("button", { name: "Confirm attachment" }));
    await waitFor(() => expect(RoadmapService.attachActivityToDraft).toHaveBeenCalledTimes(2));
    expect(RoadmapService.attachActivityToDraft).toHaveBeenNthCalledWith(2, "r2", expect.objectContaining({ assetType: "ASSIGNMENT", assetId: "a1", scope: "ROADMAP" }));
  });

  it("replaces one Draft roadmap attachment without changing its scope", async () => {
    vi.mocked(RoadmapService.getAssetUsage).mockResolvedValue({ code: 1000, result: [{
      state: "DRAFT", roadmapId: "r1", roadmapName: "Roadmap one", logicalActivityId: "logical-a1",
      scope: "ROADMAP", checkpointId: "checkpoint-1", checkpointSequence: 3,
    }] } as never);
    vi.mocked(RoadmapService.replaceDraftActivity).mockResolvedValue({ code: 1000 } as never);
    render(<MemoryRouter initialEntries={[{ pathname: "/content-library", state: {
      replaceSource: { id: "a1", title: "Assignment one", kind: "ASSIGNMENT" }, replacementAssetId: "a2",
    } }]}><ContentLibraryPage /></MemoryRouter>);

    await screen.findByRole("heading", { name: "Where “Assignment one” is used" });
    fireEvent.click(screen.getByRole("button", { name: "Replace attachment" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm replacement" }));
    await waitFor(() => expect(RoadmapService.replaceDraftActivity).toHaveBeenCalledWith("r1", "logical-a1", expect.objectContaining({
      expectedAssetId: "a1", assetType: "ASSIGNMENT", newAssetId: "a2", expectedCheckpointId: "checkpoint-1", expectedCheckpointSequence: 3,
    })));
  });
});
