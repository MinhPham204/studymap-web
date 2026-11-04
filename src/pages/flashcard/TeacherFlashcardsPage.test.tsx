import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import TeacherFlashcardsPage from "./TeacherFlashcardsPage";
import FlashcardService from "../../service/flashcard.service";
import { RoadmapService } from "../../service/roadmap.service";
vi.mock("../../service/flashcard.service",()=>({default:{getTeacherSets:vi.fn(),createSet:vi.fn(),getAnalytics:vi.fn()}}));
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
