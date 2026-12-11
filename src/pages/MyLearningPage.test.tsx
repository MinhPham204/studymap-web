import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import MyLearningPage from "./MyLearningPage";
import { MyLearningService } from "../service/my-learning.service";

const account = vi.hoisted(() => ({ uid: "u" }));
vi.mock("../store/hooks", () => ({ useAppSelector: () => account.uid }));
vi.mock("../service/my-learning.service", () => ({ MyLearningService: {
  getLearningRoadmaps: vi.fn(), getClassLearningRoadmaps: vi.fn(), getItems: vi.fn(), getLegacyNotes: vi.fn(), saveState: vi.fn(), deleteItem: vi.fn(),
} }));
const result = (items: unknown[]) => ({ code: 1000, result: items } as never);
const mount = () => render(<MemoryRouter><MyLearningPage /></MemoryRouter>);
beforeEach(() => {
  account.uid = "u";
  vi.clearAllMocks();
  vi.mocked(MyLearningService.getLearningRoadmaps).mockResolvedValue(result([]));
  vi.mocked(MyLearningService.getClassLearningRoadmaps).mockResolvedValue(result([]));
  vi.mocked(MyLearningService.getItems).mockResolvedValue({ code: 1000, result: { data: [], currentPage: 1, pageSize: 20, totalPages: 0, totalElements: 0 } });
  vi.mocked(MyLearningService.getLegacyNotes).mockResolvedValue({ code: 1000, result: { data: [], currentPage: 1, pageSize: 20, totalPages: 0, totalElements: 0 } });
});
afterEach(cleanup);

it("loads personal roadmap progress and class roadmaps separately", async () => {
  vi.mocked(MyLearningService.getLearningRoadmaps).mockResolvedValueOnce(result([
    { id: "p1", roadmapId: "personal", name: "Public path", imageUrl: "/cover.png", categoryName: "Science", available: true, completedNodes: 1, totalNodes: 2 },
    { id: "p2", roadmapId: null, name: null, imageUrl: null, available: false, completedNodes: 0, totalNodes: 0 },
  ]));
  vi.mocked(MyLearningService.getClassLearningRoadmaps).mockResolvedValueOnce(result([
    { roadmapId: "r", classId: "c", allocationId: "a1", className: "Biology", name: "Cell study", started: false, completedNodes: 1, totalNodes: 4 },
  ]));
  mount();
  expect(screen.getByRole("status", { name: "Loading personal roadmaps" })).toBeTruthy();
  expect(screen.getByRole("status", { name: "Loading class roadmaps" })).toBeTruthy();
  const personal = await screen.findByRole("region", { name: "Personal Learning" });
  const classes = screen.getByRole("region", { name: "Class Roadmaps" });
  expect(await screen.findByText("Public path")).toBeTruthy();
  expect(personal.textContent).toContain("1 of 2 nodes completed · 50%");
  expect(screen.getByAltText("Public path thumbnail").getAttribute("src")).toBe("/cover.png");
  expect(personal.textContent).toContain("Unavailable roadmap");
  expect(screen.getByText("Unavailable roadmap").parentElement?.textContent).not.toContain("Science");
  expect(classes.textContent).toContain("Biology · Assigned");
  expect(classes.textContent).toContain("1 of 4 nodes completed · 25%");
  expect(classes.querySelector("a")?.getAttribute("href")).toBe("/roadmap/r?classId=c&allocationId=a1");
  expect(MyLearningService.getItems).toHaveBeenCalled();
  expect(MyLearningService.getLegacyNotes).toHaveBeenCalled();
});

it("routes every class allocation separately and labels started roadmaps as learning", async () => {
  vi.mocked(MyLearningService.getClassLearningRoadmaps).mockResolvedValueOnce(result([
    { roadmapId: "r", classId: "c", allocationId: "a1", className: "Biology", name: "Cell study", started: false, completedNodes: 0, totalNodes: 4 },
    { roadmapId: "r", classId: "c", allocationId: "a2", className: "Biology", name: "Cell study", started: true, completedNodes: 2, totalNodes: 4 },
  ]));
  mount();
  const classes = await screen.findByRole("region", { name: "Class Roadmaps" });
  expect(classes.textContent).toContain("Assigned");
  expect(classes.textContent).toContain("Learning");
  expect(classes.querySelectorAll("a")[0].getAttribute("href")).toBe("/roadmap/r?classId=c&allocationId=a1");
  expect(classes.querySelectorAll("a")[1].getAttribute("href")).toBe("/roadmap/r?classId=c&allocationId=a2");
});

it("shows empty states for both kinds of learning", async () => {
  mount();
  expect(await screen.findByText("No personal learning roadmaps yet.")).toBeTruthy();
  expect(await screen.findByText("No class roadmaps assigned yet.")).toBeTruthy();
});

it("keeps personal and class errors separate and retries each source", async () => {
  vi.mocked(MyLearningService.getLearningRoadmaps).mockRejectedValueOnce(Error("offline"));
  vi.mocked(MyLearningService.getClassLearningRoadmaps).mockRejectedValueOnce(Error("offline"));
  mount();
  await waitFor(() => expect(screen.getAllByRole("alert")).toHaveLength(2));
  vi.mocked(MyLearningService.getLearningRoadmaps).mockResolvedValueOnce(result([]));
  vi.mocked(MyLearningService.getClassLearningRoadmaps).mockResolvedValueOnce(result([]));
  fireEvent.click(within(screen.getByRole("region", { name: "Personal Learning" })).getByRole("button", { name: "Try again" }));
  fireEvent.click(within(screen.getByRole("region", { name: "Class Roadmaps" })).getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("No personal learning roadmaps yet.")).toBeTruthy();
  expect(await screen.findByText("No class roadmaps assigned yet.")).toBeTruthy();
});

it("clears the previous account's roadmap names while the next account loads", async () => {
  vi.mocked(MyLearningService.getLearningRoadmaps).mockResolvedValueOnce(result([
    { id: "p1", roadmapId: "personal", name: "Private path", available: true, completedNodes: 0, totalNodes: 2 },
  ]));
  const view = mount();
  expect(await screen.findByText("Private path")).toBeTruthy();
  vi.mocked(MyLearningService.getLearningRoadmaps).mockReturnValue(new Promise(() => {}));
  account.uid = "other";
  view.rerender(<MemoryRouter><MyLearningPage /></MemoryRouter>);
  expect(screen.queryByText("Private path")).toBeNull();
});

it("shows saved items and roadmap notes beside both roadmap sections", async () => {
  vi.mocked(MyLearningService.getItems).mockResolvedValue({ code: 1000, result: {
    data: [{ id: "item", targetType: "NODE", roadmapId: "r", roadmapName: "Roadmap", nodeId: "n", nodeLabel: "Topic", bookmarked: true, needsReview: true, note: "My private note", updatedAt: "", sourceStatus: "AVAILABLE" }],
    currentPage: 1, pageSize: 20, totalPages: 1, totalElements: 1,
  } });
  vi.mocked(MyLearningService.getLegacyNotes).mockResolvedValue({ code: 1000, result: {
    data: [{ id: "old", roadmapId: "r", note: "Old roadmap note", updatedAt: "" }],
    currentPage: 1, pageSize: 20, totalPages: 1, totalElements: 1,
  } });
  mount();
  const saved = await screen.findByRole("region", { name: "Saved Items" });
  expect(await within(saved).findByText("My private note")).toBeTruthy();
  expect(within(saved).getByText("Old roadmap note")).toBeTruthy();
  fireEvent.click(within(saved).getByRole("button", { name: "Needs review" }));
  await waitFor(() => expect(MyLearningService.getItems).toHaveBeenLastCalledWith({ filter: "NEEDS_REVIEW", q: undefined, page: 1 }));
  expect(screen.getByRole("region", { name: "Personal Learning" })).toBeTruthy();
  expect(screen.getByRole("region", { name: "Class Roadmaps" })).toBeTruthy();
});

it("saves an edited private note using the saved item's allocation context", async () => {
  const item = { id: "item", targetType: "NODE" as const, roadmapId: "r", roadmapName: "Roadmap", nodeId: "n", nodeLabel: "Topic", classId: "c", allocationId: "a", bookmarked: true, needsReview: false, note: "Before", updatedAt: "", sourceStatus: "AVAILABLE" as const };
  vi.mocked(MyLearningService.getItems).mockResolvedValue({ code: 1000, result: { data: [item], currentPage: 1, pageSize: 20, totalPages: 1, totalElements: 1 } });
  vi.mocked(MyLearningService.saveState).mockResolvedValue({ code: 1000, result: item });
  mount();
  fireEvent.click(await screen.findByRole("button", { name: "Edit note" }));
  fireEvent.change(screen.getByLabelText("Edit private note"), { target: { value: "After" } });
  fireEvent.click(screen.getByRole("button", { name: "Save note" }));
  await waitFor(() => expect(MyLearningService.saveState).toHaveBeenCalledWith({ roadmapId: "r", nodeId: "n", allocationId: "a", note: "After" }));
});
