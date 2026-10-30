import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import StudentFlashcardsPage from "./StudentFlashcardsPage";
import FlashcardStudyPage from "./FlashcardStudyPage";
import FlashcardService from "../../service/flashcard.service";
import type { FlashcardSession, FlashcardSet } from "../../types/dto/flashcard";
import useStudyHeartbeat from "../../features/classes/useStudyHeartbeat";

vi.mock("../../service/flashcard.service", () => ({ default: Object.fromEntries(["getAvailableSets", "startSession", "getSession", "rateCard", "completeSession"].map(key => [key, vi.fn()])) }));
vi.mock("../../features/classes/useStudyHeartbeat", () => ({ default: vi.fn() }));
vi.mock("react-toastify", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const scope = { classId: "c1", allocationId: "a1", versionId: "v1", contentId: "cards" };
const set: FlashcardSet = { id: "cards", title: "Java cards", teacherId: "teacher", roadmapId: "roadmap", roadmapName: "Java", visible: true,
  className: "Class One", scope, cards: [{ id: "card", frontContent: "Question", backContent: "Answer", orderIndex: 0 }], cardCount: 1 };
const session: FlashcardSession = { id: "session", setId: "a1:v1:cards", studentId: "student", status: "IN_PROGRESS", currentIndex: 0, scope,
  progress: [], flashcardSet: set };
function Destination() { const location = useLocation(); return <p data-testid="location">{location.pathname}</p>; }
beforeEach(() => { vi.resetAllMocks(); });
afterEach(cleanup);

describe("assigned cards use the existing flashcard screens", () => {
  it("lists each class separately and starts the selected snapshot scope", async () => {
    const second = { ...set, className: "Class Two", scope: { ...scope, classId: "c2", allocationId: "a2" } };
    vi.mocked(FlashcardService.getAvailableSets).mockResolvedValue({ code: 1000, result: [set, second] });
    vi.mocked(FlashcardService.startSession).mockResolvedValue({ code: 1000, result: { ...session, id: "second-session", scope: second.scope } });
    render(<MemoryRouter><StudentFlashcardsPage /><Destination /></MemoryRouter>);
    const article = (await screen.findByText(/Lớp Class Two/)).closest("article")!;
    fireEvent.click(within(article).getByRole("button", { name: "Start studying" }));
    await waitFor(() => expect(FlashcardService.startSession).toHaveBeenCalledWith("cards", second.scope));
    await waitFor(() => expect(screen.getByTestId("location").textContent).toBe("/flashcards/study/second-session"));
  });
  it("resumes an assigned session in the existing study route without creating another one", async () => {
    vi.mocked(FlashcardService.getAvailableSets).mockResolvedValue({ code: 1000, result: [{ ...set, progress: { started: true, completed: false, reviewedCards: 0, rememberedCards: 0, activeSessionId: "active-session" } }] });
    render(<MemoryRouter><StudentFlashcardsPage /><Destination /></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: "Continue studying" }));
    expect(screen.getByTestId("location").textContent).toBe("/flashcards/study/active-session");
    expect(FlashcardService.startSession).not.toHaveBeenCalled();
  });
  it("rates and completes scoped cards using the common study screen APIs", async () => {
    vi.mocked(FlashcardService.getSession).mockResolvedValue({ code: 1000, result: session });
    vi.mocked(FlashcardService.rateCard).mockResolvedValue({ code: 1000, result: { ...session, progress: [{ cardId: "card", rating: "REMEMBERED", reviewCount: 1 }] } });
    vi.mocked(FlashcardService.completeSession).mockResolvedValue({ code: 1000, result: { ...session, status: "COMPLETED" } });
    render(<MemoryRouter initialEntries={["/flashcards/study/session"]}><Routes><Route path="/flashcards/study/:sessionId" element={<FlashcardStudyPage />} /><Route path="/flashcards/student" element={<p>Flashcard tab</p>} /></Routes></MemoryRouter>);
    await screen.findByText("Question");
    expect((screen.getByRole("button", { name: "Complete" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByText("Question"));
    fireEvent.click(screen.getByRole("button", { name: "Remembered" }));
    await waitFor(() => expect(FlashcardService.rateCard).toHaveBeenCalledWith("session", "card", "REMEMBERED", 0));
    await waitFor(() => expect((screen.getByRole("button", { name: "Complete" }) as HTMLButtonElement).disabled).toBe(false));
    expect(useStudyHeartbeat).toHaveBeenCalledWith(scope, "FLASHCARD:cards", true, expect.any(Function), undefined, expect.any(Function));
    fireEvent.click(screen.getByRole("button", { name: "Complete" }));
    await screen.findByText("Flashcard tab");
    expect(FlashcardService.completeSession).toHaveBeenCalledWith("session");
  });
  it("shows the actual heartbeat error and clears it after recovery", async () => {
    vi.mocked(FlashcardService.getSession).mockResolvedValue({ code: 1000, result: session });
    render(<MemoryRouter initialEntries={["/flashcards/study/session"]}><Routes>
      <Route path="/flashcards/study/:sessionId" element={<FlashcardStudyPage />} />
    </Routes></MemoryRouter>);
    await screen.findByText("Question");
    const args = vi.mocked(useStudyHeartbeat).mock.lastCall!;
    act(() => args[5]?.({ code: 1062, message: "Teacher must configure learning activities first" }));
    expect(screen.getByRole("alert").textContent).toBe("Teacher must configure learning activities first");
    act(() => args[3]?.({ openedAt: null, confirmedAt: null, readingMillis: 0, coveredSeconds: 0, satisfied: false }));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
