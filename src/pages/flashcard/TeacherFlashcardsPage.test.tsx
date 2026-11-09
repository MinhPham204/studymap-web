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

const lockedSet={id:"set-1",title:"Locked cards",roadmapId:"r",teacherId:"teacher",visible:false,cards:[]};
const openLockedSetAndTypeCard=async()=>{
 vi.mocked(FlashcardService.getTeacherSets).mockResolvedValue({code:1000,result:[lockedSet]} as never);
 vi.mocked(FlashcardService.getAnalytics).mockResolvedValue({code:1000,result:null} as never);
 mount();await screen.findByRole("heading",{name:"Locked cards"});
 fireEvent.change(await screen.findByPlaceholderText("Front"),{target:{value:"HTTP"}});fireEvent.change(screen.getByPlaceholderText("Back"),{target:{value:"Protocol"}});
 fireEvent.click(screen.getByRole("button",{name:"Add card"}));
};
it("tells the teacher to duplicate when the set became immutable (code 3620) and keeps the typed card",async()=>{
 vi.mocked(FlashcardService.addCard).mockRejectedValue({code:3620,message:"This learning asset is attached to Published content or a class allocation. Duplicate it to make changes."});
 await openLockedSetAndTypeCard();
 await waitFor(()=>expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/Duplicate it to make changes/)));
 expect(toast.success).not.toHaveBeenCalled();
 expect((screen.getByPlaceholderText("Front") as HTMLTextAreaElement).value).toBe("HTTP");
 expect((screen.getByPlaceholderText("Back") as HTMLTextAreaElement).value).toBe("Protocol");
});
it("also recognises the shared-enum immutable code (1041) when its message says so",async()=>{
 vi.mocked(FlashcardService.addCard).mockRejectedValue({code:1041,message:"This learning asset is attached to Published content or a class allocation. Duplicate it to make changes."});
 await openLockedSetAndTypeCard();
 await waitFor(()=>expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/Duplicate it to make changes/)));
});
it("does not read code 1041 as immutable when it is the placement-reconciliation error, and keeps the generic message for other failures",async()=>{
 vi.mocked(FlashcardService.addCard).mockRejectedValue({code:1041,message:"Resolve class-only activities on nodes removed from this Draft before publishing."});
 await openLockedSetAndTypeCard();
 await waitFor(()=>expect(toast.error).toHaveBeenCalledWith("Unable to save the card. Unpublish the set before editing it."));
 expect(toast.error).not.toHaveBeenCalledWith(expect.stringMatching(/Duplicate it to make changes/));
});
it("reports a failed set deletion instead of leaving an unhandled rejection",async()=>{
 vi.mocked(FlashcardService.deleteSet).mockRejectedValue({code:3620,message:"x"});
 vi.spyOn(window,"confirm").mockReturnValue(true);
 vi.mocked(FlashcardService.getTeacherSets).mockResolvedValue({code:1000,result:[lockedSet]} as never);
 vi.mocked(FlashcardService.getAnalytics).mockResolvedValue({code:1000,result:null} as never);
 mount();await screen.findByRole("heading",{name:"Locked cards"});
 fireEvent.click(await screen.findByRole("button",{name:/Delete/}));
 await waitFor(()=>expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/Duplicate it to make changes/)));
 expect(FlashcardService.getTeacherSets).toHaveBeenCalledTimes(1);
 expect(screen.getByRole("heading",{name:"Locked cards"})).toBeTruthy();
});
it("adds a card normally when the set is editable: no error toast and the form is cleared",async()=>{
 vi.mocked(FlashcardService.addCard).mockResolvedValue({code:1000,result:{...lockedSet,cards:[{id:"c1",frontContent:"HTTP",backContent:"Protocol",orderIndex:0}]}} as never);
 await openLockedSetAndTypeCard();
 await waitFor(()=>expect(FlashcardService.addCard).toHaveBeenCalledWith("set-1",expect.objectContaining({frontContent:"HTTP",backContent:"Protocol"})));
 await waitFor(()=>expect((screen.getByPlaceholderText("Front") as HTMLTextAreaElement).value).toBe(""));
 expect(toast.error).not.toHaveBeenCalled();
});
