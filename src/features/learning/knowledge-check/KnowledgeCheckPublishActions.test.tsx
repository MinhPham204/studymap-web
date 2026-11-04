import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import KnowledgeCheckPublishActions from "./KnowledgeCheckPublishActions";
import { publicationApi } from "./knowledge-check-publication-api";
import type { KnowledgeCheckDraft } from "./knowledge-check-draft";
vi.mock("./knowledge-check-publication-api",()=>({publicationApi:{approve:vi.fn(),publish:vi.fn()}}));
const draft:KnowledgeCheckDraft={id:"d",editRevision:3,source:{roadmapId:"r",nodeId:"n",kind:"DRAFT",revision:"rev"},items:[{id:"q",type:"SHORT_ANSWER",prompt:"Language?",answer:"Java",explanation:"Lesson",options:[]},{id:"c",type:"FLASHCARD",prompt:"JVM",answer:"VM",explanation:"Lesson",options:[]}]};
afterEach(cleanup);beforeEach(()=>{vi.resetAllMocks();vi.mocked(publicationApi.approve).mockResolvedValue({id:"approval"});});
const mount=(blocked=false)=>render(<MemoryRouter><KnowledgeCheckPublishActions draft={draft} blocked={blocked} /></MemoryRouter>);
async function approved(){fireEvent.click(screen.getByLabelText("I reviewed the questions, answers and explanations."));fireEvent.click(screen.getByRole("button",{name:"Approve saved draft"}));await screen.findByLabelText("Published title");}
it("requires explicit review and required defaults before publish",async()=>{
 mount();expect((screen.getByRole("button",{name:"Approve saved draft"}) as HTMLButtonElement).disabled).toBe(true);expect(publicationApi.approve).not.toHaveBeenCalled();await approved();
 expect(publicationApi.approve).toHaveBeenCalledWith(draft);
 fireEvent.change(screen.getByLabelText("Published title"),{target:{value:"Java review"}});
 expect((screen.getByRole("button",{name:"Publish for learners"}) as HTMLButtonElement).disabled).toBe(true);
 fireEvent.change(screen.getByLabelText("Quiz requirement"),{target:{value:"required"}});fireEvent.change(screen.getByLabelText("Flashcard requirement"),{target:{value:"optional"}});
 vi.mocked(publicationApi.publish).mockResolvedValue({id:"p",draftId:"d",editRevision:3,source:draft.source,publishedAt:"2026-10-27T00:00:00Z",settings:{title:"Java review",durationMinutes:20,maxAttempts:1,quizRequired:true,flashcardRequired:false},quizId:"q1",flashcardSetId:"f1"});
 fireEvent.click(screen.getByRole("button",{name:"Publish for learners"}));await screen.findByText("Published successfully.");
 expect(publicationApi.publish).toHaveBeenCalledWith(draft,{title:"Java review",durationMinutes:20,maxAttempts:1,quizRequired:true,flashcardRequired:false});expect(screen.getByRole("link",{name:"Open published quiz"}).getAttribute("href")).toContain("q1");
});
it("blocks dirty review and keeps failed publication settings for a retry",async()=>{
 const view=mount(true);expect((screen.getByRole("button",{name:"Approve saved draft"}).closest("fieldset") as HTMLFieldSetElement).disabled).toBe(true);
 view.rerender(<MemoryRouter><KnowledgeCheckPublishActions draft={draft} blocked={false} /></MemoryRouter>);await approved();
 fireEvent.change(screen.getByLabelText("Published title"),{target:{value:"Keep title"}});fireEvent.change(screen.getByLabelText("Quiz requirement"),{target:{value:"optional"}});fireEvent.change(screen.getByLabelText("Flashcard requirement"),{target:{value:"optional"}});
 vi.mocked(publicationApi.publish).mockRejectedValue(new Error("private detail"));fireEvent.click(screen.getByRole("button",{name:"Publish for learners"}));await screen.findByRole("alert");
 expect((screen.getByLabelText("Published title") as HTMLInputElement).value).toBe("Keep title");expect(screen.queryByText("Published successfully.")).toBeNull();expect(screen.getByRole("alert").textContent).not.toContain("private detail");
});
it("shows the learner quiz and Done after publication from the quiz modal",async()=>{
 const done=vi.fn(); const quizDraft={...draft,items:[draft.items[0]!]};
 render(<MemoryRouter><KnowledgeCheckPublishActions draft={quizDraft} blocked={false} quizModal onDone={done} /></MemoryRouter>);
 await approved(); fireEvent.change(screen.getByLabelText("Published title"),{target:{value:"Java quiz"}});
 fireEvent.change(screen.getByLabelText("Quiz requirement"),{target:{value:"optional"}});
 vi.mocked(publicationApi.publish).mockResolvedValue({id:"p",draftId:"d",editRevision:3,source:draft.source,publishedAt:"2026-10-27T00:00:00Z",settings:{title:"Java quiz",durationMinutes:20,maxAttempts:1,quizRequired:false,flashcardRequired:null},quizId:"q1",flashcardSetId:null});
 fireEvent.click(screen.getByRole("button",{name:"Publish for learners"}));
 await screen.findByText("Your quiz is now available to learners.");
 expect(screen.getByRole("link",{name:"View quiz"}).getAttribute("href")).toContain("q1");
 fireEvent.click(screen.getByRole("button",{name:"Done"})); expect(done).toHaveBeenCalledOnce();
});
