import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MaterialsWorkspace } from "./LearningMaterialsPage";
import { RoadmapService } from "../service/roadmap.service";
import { knowledgeCheckApi } from "../features/learning/knowledge-check/knowledge-check-api";
import type { KnowledgeCheckDraft, KnowledgeCheckSource } from "../features/learning/knowledge-check/knowledge-check-draft";
import * as sync from "../features/learning/knowledge-check/knowledge-check-sync";
import { KnowledgeCheckClientError } from "../features/learning/knowledge-check/knowledge-check-draft";
vi.mock("../service/roadmap.service",()=>({RoadmapService:{getMyRoadmap:vi.fn(),getRoadmapById:vi.fn(),getRoadmapDraft:vi.fn()}}));
vi.mock("../store/hooks",()=>({useAppSelector:vi.fn()}));
vi.mock("../features/learning/knowledge-check/KnowledgeCheckChoiceEditor",()=>({default:()=>null}));
vi.mock("../features/learning/knowledge-check/knowledge-check-api",()=>({knowledgeCheckApi:{source:vi.fn(),list:vi.fn(),versions:vi.fn(),publish:vi.fn(),quizPreview:vi.fn(),client:{generate:vi.fn(),regenerate:vi.fn(),save:vi.fn(),load:vi.fn(),delete:vi.fn()}}}));
const source:KnowledgeCheckSource={roadmapId:"r",nodeId:"n",kind:"DRAFT",revision:"rev"};
const roadmap={id:"r",name:"Java",permission:"OWNER",nodes:[{nodeId:"n",label:"Old Collections"}]};
const draft={name:"Java Draft",nodes:[{nodeId:"n",label:"Collections"},{nodeId:"new",label:"New Draft lesson"}],edges:[]};
const mixed:KnowledgeCheckDraft={id:"mixed-1",source,items:[{id:"q",type:"SHORT_ANSWER",prompt:"List là gì?",answer:"Danh sách",explanation:"List có thứ tự",options:[]},{id:"f",type:"FLASHCARD",prompt:"Set?",answer:"Không trùng",explanation:"Set loại trùng",options:[]}]};
afterEach(()=>{cleanup();vi.restoreAllMocks();});
beforeEach(()=>{
 vi.resetAllMocks();
 vi.mocked(RoadmapService.getMyRoadmap).mockResolvedValue({code:1000,result:{data:[roadmap],totalPages:1,currentPage:1,pageSize:20,totalElements:1}} as never);
 vi.mocked(RoadmapService.getRoadmapById).mockResolvedValue({code:1000,result:roadmap} as never);
 vi.mocked(RoadmapService.getRoadmapDraft).mockResolvedValue({code:1000,result:draft} as never);
 vi.mocked(knowledgeCheckApi.source).mockResolvedValue(source); vi.mocked(knowledgeCheckApi.versions).mockResolvedValue([]); vi.mocked(knowledgeCheckApi.list).mockResolvedValue([]);
 vi.mocked(knowledgeCheckApi.quizPreview).mockImplementation(async req=>({id:"preview-1",source,items:req.types.map((type,i)=>({id:String(i),type,prompt:"Q",answer:type==="MULTIPLE_CHOICE"||type==="TRUE_FALSE"?"a":"A",explanation:"Why",options:type==="MULTIPLE_CHOICE"||type==="TRUE_FALSE"?[{id:"a",text:"Yes",correct:true},{id:"b",text:"No",correct:false}]:[]}))}));
 vi.mocked(knowledgeCheckApi.client.generate).mockImplementation(async req=>({id:`new-${req.types.join("-")}`,source,items:req.types.map((type,i)=>({id:String(i),type,prompt:"Q",answer:type==="MULTIPLE_CHOICE"||type==="TRUE_FALSE"?"a":"A",explanation:"Why",options:type==="MULTIPLE_CHOICE"||type==="TRUE_FALSE"?[{id:"a",text:"Yes",correct:true},{id:"b",text:"No",correct:false}]:[]}))}));
});
const mount=()=>render(<MemoryRouter initialEntries={["/materials?roadmapId=r&nodeId=n"]}><MaterialsWorkspace /></MemoryRouter>);
it("routes new Quiz AI generation through the transient preview",async()=>{
 mount(); fireEvent.click(await screen.findByRole("button",{name:"New AI quiz"}));
 expect(screen.queryByLabelText("Flashcard")).toBeNull(); expect(screen.getByLabelText("Multiple choice")).toBeTruthy();
 fireEvent.click(screen.getByRole("button",{name:"Generate 3 questions"}));
 await waitFor(()=>expect(knowledgeCheckApi.quizPreview).toHaveBeenCalled());
 expect(vi.mocked(knowledgeCheckApi.quizPreview).mock.calls[0][0].types).toEqual(["MULTIPLE_CHOICE","TRUE_FALSE","SHORT_ANSWER"]);
 expect(knowledgeCheckApi.client.generate).not.toHaveBeenCalled();
 expect(knowledgeCheckApi.client.regenerate).not.toHaveBeenCalled();
});
it("keeps the independent AI Flashcard generation flow unchanged",async()=>{
 render(<MemoryRouter><MaterialsWorkspace embedded kind="FLASHCARD" initialRoadmapId="r" initialNodeId="n" /></MemoryRouter>);
 await screen.findByRole("button",{name:"Generate flashcards"});
 fireEvent.click(screen.getByRole("button",{name:"Generate flashcards"}));
 await waitFor(()=>expect(knowledgeCheckApi.client.generate).toHaveBeenCalledTimes(1));
 expect(vi.mocked(knowledgeCheckApi.client.generate).mock.calls[0][0].types).toEqual(["FLASHCARD"]);
 expect(knowledgeCheckApi.client.regenerate).not.toHaveBeenCalled();
});
it("preserves mixed legacy records and confirms dirty source changes",async()=>{
 vi.mocked(knowledgeCheckApi.list).mockResolvedValue([mixed]); vi.spyOn(window,"confirm").mockReturnValue(false);
 vi.mocked(knowledgeCheckApi.client.save).mockImplementation(async(id,items)=>({id,items,source}));
 mount(); fireEvent.click(await screen.findByRole("button",{name:"Review draft"}));
 fireEvent.change(screen.getByLabelText("Question"),{target:{value:"List mới?"}});
 fireEvent.change(screen.getByLabelText("Lesson"),{target:{value:""}});
 expect(window.confirm).toHaveBeenCalled(); expect((screen.getByLabelText("Lesson") as HTMLSelectElement).value).toBe("n");
 fireEvent.click(screen.getByRole("button",{name:"Save changes"}));
 await waitFor(()=>expect(knowledgeCheckApi.client.save).toHaveBeenCalled());
 expect(vi.mocked(knowledgeCheckApi.client.save).mock.calls[0][1]).toHaveLength(2);
});
it("shows API list failure instead of claiming an empty catalogue",async()=>{
 vi.mocked(knowledgeCheckApi.list).mockRejectedValue(new Error("unavailable")); mount(); await screen.findByRole("alert");
 expect(screen.queryByRole("button",{name:"New AI quiz"})).toBeNull(); expect(knowledgeCheckApi.client.generate).not.toHaveBeenCalled();
});
it("pins list requests to Published",async()=>{
 render(<MemoryRouter initialEntries={["/materials?roadmapId=r&nodeId=n&versionId=v1"]}><MaterialsWorkspace /></MemoryRouter>);
 await waitFor(()=>expect(knowledgeCheckApi.list).toHaveBeenCalledWith("r","n","v1")); expect(knowledgeCheckApi.client.generate).not.toHaveBeenCalled();
});
it("embedded quiz is fixed to its node and exposes no flashcard creation",async()=>{
 render(<MemoryRouter initialEntries={["/roadmap/edt/r"]}><MaterialsWorkspace embedded kind="QUIZ" initialRoadmapId="r" initialNodeId="n" /></MemoryRouter>);
 await screen.findByRole("button",{name:"Generate 3 questions"});
 expect(screen.getByText("Collections")).toBeTruthy();
 expect(screen.queryByLabelText("Roadmap")).toBeNull();
 expect(screen.queryByLabelText("Lesson")).toBeNull();
 expect(screen.queryByRole("button",{name:"New AI flashcards"})).toBeNull();
 expect(knowledgeCheckApi.client.generate).not.toHaveBeenCalled();
});
it("uses transient Quiz preview and hands generated questions to the quiz editor",async()=>{
 const generated=vi.fn();
 render(<MemoryRouter><MaterialsWorkspace embedded quizModal kind="QUIZ" initialRoadmapId="r" initialNodeId="n" onQuizGenerated={generated} /></MemoryRouter>);
 await screen.findByRole("button",{name:"Generate 3 questions"});
 expect(screen.queryByText(/private draft/i)).toBeNull();
 expect(screen.queryByRole("button",{name:/Continue to publish/i})).toBeNull();
 fireEvent.click(screen.getByRole("button",{name:"Generate 3 questions"}));
 await waitFor(()=>expect(knowledgeCheckApi.quizPreview).toHaveBeenCalled());
 expect(knowledgeCheckApi.client.generate).not.toHaveBeenCalled();
 expect(knowledgeCheckApi.list).not.toHaveBeenCalled();
 expect(generated).toHaveBeenCalledWith(expect.objectContaining({id:"preview-1"}),"Collections");
});
it("keeps the transient Quiz generation form open when preview generation fails",async()=>{
 const generated=vi.fn();
 vi.mocked(knowledgeCheckApi.quizPreview).mockRejectedValueOnce(new KnowledgeCheckClientError("AI_TIMEOUT"));
 render(<MemoryRouter><MaterialsWorkspace embedded quizModal kind="QUIZ" initialRoadmapId="r" initialNodeId="n" onQuizGenerated={generated} /></MemoryRouter>);
 fireEvent.click(await screen.findByRole("button",{name:"Generate 3 questions"}));
 expect(await screen.findByRole("alert")).toBeTruthy();
 expect(generated).not.toHaveBeenCalled();
 expect(screen.getByLabelText("Multiple choice count")).toBeTruthy();
});
it("embedded quiz refuses unsaved local HTML before listing or generating", async () => {
 vi.spyOn(sync, "ensureNodePersisted").mockRejectedValueOnce(new KnowledgeCheckClientError("SOURCE_CHANGED"));
 render(<MemoryRouter><MaterialsWorkspace embedded kind="QUIZ" initialRoadmapId="r" initialNodeId="n" nodeContent="unsaved" /></MemoryRouter>);
 expect((await screen.findByRole("alert")).textContent).toContain("Save it");
 expect(knowledgeCheckApi.list).not.toHaveBeenCalled(); expect(knowledgeCheckApi.client.generate).not.toHaveBeenCalled();
});
it("embedded flashcard exposes only flashcard generation and keeps empty old drafts",async()=>{
 vi.mocked(knowledgeCheckApi.list).mockResolvedValue([{id:"empty-old",source,items:[]}]);
 render(<MemoryRouter><MaterialsWorkspace embedded kind="FLASHCARD" initialView="library" initialRoadmapId="r" initialNodeId="n" /></MemoryRouter>);
 await screen.findByRole("button",{name:"Review draft"});
 expect(screen.queryByRole("button",{name:"New AI quiz"})).toBeNull();
 expect(screen.getByRole("button",{name:"Review draft"})).toBeTruthy();
});
it("keeps Saved drafts selected when switching published lesson sources",async()=>{
 const published={...source,kind:"PUBLISHED" as const,versionId:"v1",revision:"published:v1"};
 vi.mocked(knowledgeCheckApi.versions).mockResolvedValue([{versionId:"v1",publishedAt:"2026-10-27T00:00:00Z",draftRevision:1}]);
 vi.mocked(knowledgeCheckApi.source).mockImplementation(async(_r,_n,version)=>version?published:source);
 vi.mocked(knowledgeCheckApi.list).mockImplementation(async(_r,_n,version)=>[{...mixed,source:version?published:source}]);
 render(<MemoryRouter><MaterialsWorkspace embedded kind="QUIZ" initialView="library" initialRoadmapId="r" initialNodeId="n" /></MemoryRouter>);
 await screen.findByRole("button",{name:"Review draft"});
 fireEvent.change(screen.getByLabelText("Lesson source version"),{target:{value:"v1"}});
 await waitFor(()=>expect(knowledgeCheckApi.list).toHaveBeenCalledWith("r","n","v1"));
 await screen.findByRole("button",{name:"Review draft"});
 expect(screen.queryByRole("button",{name:"Generate questions"})).toBeNull();
});
it("loads actual publication receipts separately from lesson source versions",async()=>{
 const api=await import("../features/learning/knowledge-check/knowledge-check-publication-api");
 vi.spyOn(api.publicationApi,"list").mockResolvedValue([{id:"p",draftId:"old-draft",editRevision:2,source:{...source,revision:"older"},publishedAt:"2026-10-27T00:00:00Z",settings:{title:"Published Java",durationMinutes:20,maxAttempts:1,quizRequired:false,flashcardRequired:null},quizId:"published-quiz",flashcardSetId:null}]);
 mount();await screen.findByRole("button",{name:"New AI quiz"});fireEvent.click(screen.getByRole("button",{name:"Published"}));
 await screen.findByText("Published Java");expect(screen.getByRole("link",{name:"Open published quiz"}).getAttribute("href")).toContain("published-quiz");expect(knowledgeCheckApi.client.generate).not.toHaveBeenCalled();
});
it("propagates a successful draft publication to the host quiz list",async()=>{
 const api=await import("../features/learning/knowledge-check/knowledge-check-publication-api");
 vi.spyOn(api.publicationApi,"approve").mockResolvedValue({id:"approval"});
 const receipt={id:"p",draftId:mixed.id,editRevision:0,source,publishedAt:"2026-10-27T00:00:00Z",settings:{title:"New learner quiz",durationMinutes:20,maxAttempts:1,quizRequired:false,flashcardRequired:false},quizId:"new-quiz",flashcardSetId:"new-cards"};
 vi.spyOn(api.publicationApi,"publish").mockResolvedValue(receipt);vi.mocked(knowledgeCheckApi.list).mockResolvedValue([mixed]);const published=vi.fn();
 render(<MemoryRouter><MaterialsWorkspace embedded kind="QUIZ" initialView="library" initialRoadmapId="r" initialNodeId="n" onPublished={published} /></MemoryRouter>);
 fireEvent.click(await screen.findByRole("button",{name:"Review draft"}));fireEvent.click(screen.getByLabelText("I reviewed the questions, answers and explanations."));fireEvent.click(screen.getByRole("button",{name:"Approve saved draft"}));
 fireEvent.change(await screen.findByLabelText("Published title"),{target:{value:"New learner quiz"}});fireEvent.change(screen.getByLabelText("Quiz requirement"),{target:{value:"optional"}});fireEvent.change(screen.getByLabelText("Flashcard requirement"),{target:{value:"optional"}});fireEvent.click(screen.getByRole("button",{name:"Publish for learners"}));
 await waitFor(()=>expect(published).toHaveBeenCalledWith(receipt));
});

it("lists the saved Draft lessons and can select a lesson added in the editor", async () => {
 vi.mocked(knowledgeCheckApi.source).mockImplementation(async (_roadmap, nodeId) => ({ ...source, nodeId }));
 mount();
 const lesson = await screen.findByLabelText("Lesson");
 await screen.findByRole("option", { name: "New Draft lesson" });
 expect(screen.queryByRole("option", { name: "Old Collections" })).toBeNull();
 fireEvent.change(lesson, { target: { value: "new" } });
 await waitFor(() => expect(knowledgeCheckApi.source).toHaveBeenCalledWith("r", "new", undefined));
});

it("shows an error when loading Draft fails without listing lessons from the roadmap detail", async () => {
 vi.mocked(RoadmapService.getRoadmapDraft).mockRejectedValue(new Error("Draft unavailable"));
 mount();
 expect((await screen.findByRole("alert")).textContent).toContain("Unable to load AI drafts");
 expect(screen.queryByRole("option", { name: "Old Collections" })).toBeNull();
 expect(knowledgeCheckApi.source).not.toHaveBeenCalled();
});
