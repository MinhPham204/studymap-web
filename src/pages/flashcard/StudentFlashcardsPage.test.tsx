import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import StudentFlashcardsPage from "./StudentFlashcardsPage";
const { getAvailableSets, startSession, navigate } = vi.hoisted(() => ({ getAvailableSets: vi.fn(), startSession: vi.fn(), navigate: vi.fn() }));
vi.mock("../../service/flashcard.service", () => ({ default: { getAvailableSets, startSession } }));
vi.mock("react-router-dom", async (original) => ({ ...await original<typeof import("react-router-dom")>(), useNavigate: () => navigate }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it("shows the same set in two classes and starts it using the selected allocation", async () => {
  const set = { id: "set", title: "Java cards", roadmapId: "roadmap", roadmapName: "Java course", cards: [], cardCount: 12 };
  getAvailableSets.mockResolvedValue({ result: [
    { ...set, allocationId: "a1", classId: "c1", className: "First class" },
    { ...set, allocationId: "a2", classId: "c2", className: "Second class" },
  ] });
  startSession.mockResolvedValue({ result: { id: "session-a2" } });
  render(<MemoryRouter><StudentFlashcardsPage /></MemoryRouter>);
  await screen.findByText(/Second class/);
  expect(screen.getAllByText("Java cards")).toHaveLength(2);
  fireEvent.click(screen.getAllByRole("button", { name: "Start studying" })[1]);
  await waitFor(() => expect(startSession).toHaveBeenCalledWith("set", "a2", undefined));
  expect(navigate).toHaveBeenCalledWith("/flashcards/study/session-a2");
});
