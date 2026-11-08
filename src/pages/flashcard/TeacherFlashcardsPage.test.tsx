import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import TeacherFlashcardsPage from "./TeacherFlashcardsPage";
import FlashcardService from "../../service/flashcard.service";
import { RoadmapService } from "../../service/roadmap.service";
import { toast } from "react-toastify";
vi.mock("../../service/flashcard.service",()=>({default:{getTeacherSets:vi.fn(),createSet:vi.fn(),getAnalytics:vi.fn(),addCard:vi.fn(),deleteSet:vi.fn()}}));
vi.mock("../../service/roadmap.service",()=>({RoadmapService:{getMyRoadmap:vi.fn()}}));
vi.mock("../LearningMaterialsPage",()=>({MaterialsWorkspace:(props:{kind:string;initialRoadmapId:string;onActivityChange:(active:boolean)=>void;onPublished?:(p:{source:{roadmapId:string};flashcardSetId:string})=>void})=><section aria-label="AI workspace">{props.kind}:{props.initialRoadmapId}<button onClick={()=>props.onActivityChange(true)}>Giả lập đang sửa</button><button onClick={()=>props.onPublished?.({source:{roadmapId:"r"},flashcardSetId:"new-set"})}>Publish cards stub</button></section>}));
vi.mock("react-toastify",()=>({toast:{success:vi.fn(),error:vi.fn()}}));
afterEach(()=>{cleanup();vi.restoreAllMocks();});
beforeEach(()=>{vi.clearAllMocks();vi.mocked(FlashcardService.getTeacherSets).mockResolvedValue({code:1000,result:[]});vi.mocked(FlashcardService.createSet).mockResolvedValue({code:1000});vi.mocked(RoadmapService.getMyRoadmap).mockResolvedValue({code:1000,result:{data:[{id:"r",name:"Java"}],totalPages:1}} as never);});
const mount=()=>render(<MemoryRouter initialEntries={["/flashcards/teacher?roadmapId=r"]}><TeacherFlashcardsPage /></MemoryRouter>);
it("embeds flashcard AI in Create set and does not create an empty legacy set",async()=>{
 mount(); fireEvent.click(await screen.findByRole("button",{name:/Create set/}));fireEvent.click(screen.getByLabelText("AI-assisted"));
 expect(screen.getByLabelText("AI workspace").textContent).toContain("FLASHCARD:r");expect(FlashcardService.createSet).not.toHaveBeenCalled();
 vi.spyOn(window,"confirm").mockReturnValue(false);fireEvent.click(screen.getByText("Giả lập đang sửa"));fireEvent.click(screen.getByRole("button",{name:"Close"})); expect(screen.getByRole("dialog")).toBeTruthy();
});
it("manual Create set keeps the existing API and visible false",async()=>{
 mount(); fireEvent.click(await screen.findByRole("button",{name:/Create set/}));fireEvent.change(screen.getByLabelText("Set title"),{target:{value:"Java cards"}});
 const buttons=screen.getAllByRole("button",{name:/Create set/});fireEvent.click(buttons[buttons.length-1]);
 await waitFor(()=>expect(FlashcardService.createSet).toHaveBeenCalledWith(expect.objectContaining({title:"Java cards",roadmapId:"r",visible:false})));
});
it("opens AI drafts directly from the Flashcards toolbar",async()=>{
 mount(); fireEvent.click(await screen.findByRole("button",{name:"AI drafts"}));
 expect(screen.getByLabelText("AI workspace").textContent).toContain("FLASHCARD:r");
 expect(FlashcardService.createSet).not.toHaveBeenCalled();
});
it("refreshes normal flashcard list and selects newly published cards",async()=>{
 vi.mocked(FlashcardService.getAnalytics).mockResolvedValue({code:1000,result:null} as never);
 mount();fireEvent.click(await screen.findByRole("button",{name:"AI drafts"}));
 vi.mocked(FlashcardService.getTeacherSets).mockResolvedValue({code:1000,result:[{id:"old-set",title:"Existing cards",roadmapId:"r",teacherId:"teacher",visible:true,cards:[],cardCount:0},{id:"new-set",title:"Published cards",roadmapId:"r",teacherId:"teacher",visible:true,cards:[],cardCount:0}]} as never);
 fireEvent.click(screen.getByText("Publish cards stub"));await screen.findByRole("heading",{name:"Published cards"});expect(screen.queryByRole("dialog")).toBeNull();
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
