import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CreateQuizModal } from "./CreateQuizModal";
vi.mock("../../../../pages/LearningMaterialsPage",()=>({MaterialsWorkspace:(props:{kind:string;initialRoadmapId:string;initialNodeId:string;onActivityChange:(active:boolean)=>void;onQuizGenerated?:(result:{id:string;source:unknown;items:never[]})=>void})=><section aria-label="AI workspace">{props.kind}:{props.initialRoadmapId}:{props.initialNodeId}<button onClick={()=>props.onActivityChange(true)}>Giả lập đang sửa</button><button onClick={()=>props.onQuizGenerated?.({id:"preview-1",source:{},items:[]})}>Handoff preview</button></section>}));
afterEach(()=>{cleanup();vi.restoreAllMocks();});
const create=vi.fn().mockResolvedValue(undefined); const close=vi.fn();
beforeEach(()=>{vi.clearAllMocks();});
const mount=()=>render(<CreateQuizModal isOpen onClose={close} onCreate={create} isCreating={false} aiSource={{roadmapId:"r",nodeId:"n",nodeContent:"saved"}} />);
it("keeps manual creation private and preserves the existing callback",async()=>{
 mount(); fireEvent.change(screen.getByPlaceholderText("e.g. Quiz 1 – Data Structures"),{target:{value:"Java quiz"}});
 fireEvent.click(screen.getByRole("button",{name:"Create & add questions"}));
 await waitFor(()=>expect(create).toHaveBeenCalledWith(expect.objectContaining({title:"Java quiz",visible:false,durationMinutes:20,passingScore:80})));
});
it("AI mode receives fixed node and never creates an empty legacy quiz",()=>{
 mount(); fireEvent.click(screen.getByLabelText("AI-assisted"));
 expect(screen.getByLabelText("AI workspace").textContent).toContain("QUIZ:r:n");
 expect(screen.queryByPlaceholderText("e.g. Quiz 1 – Data Structures")).toBeNull(); expect(create).not.toHaveBeenCalled();
});
it("hands transient generated questions to the caller with quiz settings",()=>{
 const onAiGenerated=vi.fn();
 render(<CreateQuizModal isOpen onClose={close} onCreate={create} isCreating={false} aiSource={{roadmapId:"r",nodeId:"n"}} onAiGenerated={onAiGenerated} />);
 fireEvent.change(screen.getByPlaceholderText("e.g. Quiz 1 – Data Structures"),{target:{value:"Collections quiz"}});
 fireEvent.click(screen.getByLabelText("AI-assisted"));
 fireEvent.click(screen.getByRole("button",{name:"Handoff preview"}));
 expect(onAiGenerated).toHaveBeenCalledWith(expect.objectContaining({title:"Collections quiz",durationMinutes:20,passingScore:80,visible:false}),expect.objectContaining({id:"preview-1"}));
 expect(create).not.toHaveBeenCalled();
});
it("submits a configured passing score", async()=>{
 mount();
 fireEvent.change(screen.getByPlaceholderText("e.g. Quiz 1 – Data Structures"),{target:{value:"Limited quiz"}});
 fireEvent.change(screen.getByLabelText("Passing score (%)"),{target:{value:"65"}});
 fireEvent.click(screen.getByRole("button",{name:"Create & add questions"}));
 await waitFor(()=>expect(create).toHaveBeenCalledWith(expect.objectContaining({passingScore:65})));
});
it("Escape and mode changes ask before discarding AI edits",()=>{
 vi.spyOn(window,"confirm").mockReturnValue(false); mount(); fireEvent.click(screen.getByLabelText("AI-assisted"));
 fireEvent.click(screen.getByText("Giả lập đang sửa")); fireEvent.keyDown(document,{key:"Escape"});
 expect(window.confirm).toHaveBeenCalled(); expect(close).not.toHaveBeenCalled();
 fireEvent.click(screen.getByLabelText("Manual")); expect(screen.getByLabelText("AI workspace")).toBeTruthy();
});
it("starts in Manual each time it opens and keeps the same dialog height when switching modes",()=>{
 const props={onClose:close,onCreate:create,isCreating:false,aiSource:{roadmapId:"r",nodeId:"n",nodeContent:"saved"}};
 const view=render(<CreateQuizModal {...props} isOpen />);
 expect(screen.getByLabelText("Manual")).toHaveProperty("checked",true);
 const dialog=screen.getByRole("dialog",{name:"Create quiz"});
 expect(dialog.className).toContain("h-[min(760px,90dvh)]");
 fireEvent.click(screen.getByLabelText("AI-assisted"));
 expect(screen.getByRole("dialog",{name:"Create quiz"})).toBe(dialog);
 expect(dialog.className).toContain("h-[min(760px,90dvh)]");
 view.rerender(<CreateQuizModal {...props} isOpen={false} />);
 view.rerender(<CreateQuizModal {...props} isOpen />);
 expect(screen.getByLabelText("Manual")).toHaveProperty("checked",true);
 expect(screen.queryByLabelText("AI workspace")).toBeNull();
});
