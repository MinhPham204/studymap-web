import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import TeacherFlashcardsPage from "./TeacherFlashcardsPage";

function LocationProbe() {
  const location = useLocation();
  return <output>{location.pathname}{location.search}</output>;
}

describe("legacy Flashcards entry route", () => {
  it("opens the Flashcard tab in Content Library instead of the old set workspace", async () => {
    render(<MemoryRouter initialEntries={["/flashcards/teacher"]}><Routes><Route path="/flashcards/teacher" element={<TeacherFlashcardsPage/>}/><Route path="/content-library" element={<LocationProbe/>}/></Routes></MemoryRouter>);
    expect(await screen.findByText("/content-library?kind=FLASHCARD")).toBeTruthy();
  });

  it("opens a requested legacy set in read-only Open", async () => {
    render(<MemoryRouter initialEntries={["/flashcards/teacher?setId=set-9"]}><Routes><Route path="/flashcards/teacher" element={<TeacherFlashcardsPage/>}/><Route path="/content-library/open/FLASHCARD/:setId" element={<LocationProbe/>}/></Routes></MemoryRouter>);
    expect(await screen.findByText("/content-library/open/FLASHCARD/set-9")).toBeTruthy();
  });
});
