import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import QuestionDisplay from "./QuestionDisplay";
const imageHook=vi.hoisted(()=>({useAuthenticatedImage:vi.fn((sourceUrl?:string)=>sourceUrl
 ? {sourceUrl,status:"loaded" as const,objectUrl:`blob:${sourceUrl}`}
 : {sourceUrl,status:"idle" as const})}));
vi.mock("../hooks/useAuthenticatedImage",()=>({useAuthenticatedImage:(...args:Parameters<typeof imageHook.useAuthenticatedImage>)=>imageHook.useAuthenticatedImage(...args)}));
afterEach(cleanup);
it("renders short-answer input without requiring choice options",()=>{
 const change=vi.fn();render(<QuestionDisplay question={{id:"q",questionText:"Language?",questionType:"SHORT_ANSWER",options:[],orderIndex:0,points:1}} questionNumber={1} totalQuestions={1} isFlagged={false} selectedOptionId="Java" onSelectAnswer={change} onToggleFlag={()=>{}} onPrevious={()=>{}} onNext={()=>{}} />);
 expect((screen.getByLabelText("Your answer") as HTMLTextAreaElement).value).toBe("Java");fireEvent.change(screen.getByLabelText("Your answer"),{target:{value:"SQL"}});expect(change).toHaveBeenCalledWith("q","SQL");
});

it("renders question and answer illustrations through the authenticated attempt image hook",()=>{
 render(<QuestionDisplay question={{id:"q",questionText:"Which diagram is correct?",questionType:"MULTIPLE_CHOICE",imageUrl:"question-file-url",options:[{id:"o1",optionText:"Option A",imageUrl:"answer-file-url",orderIndex:0}],orderIndex:0,points:1}} attemptId="attempt-1" questionNumber={1} totalQuestions={1} isFlagged={false} onSelectAnswer={()=>{}} onToggleFlag={()=>{}} onPrevious={()=>{}} onNext={()=>{}} />);
 expect(screen.getByRole("img",{name:"Question"}).getAttribute("src")).toBe("blob:question-file-url");
 expect(screen.getByRole("img",{name:"Answer illustration"}).getAttribute("src")).toBe("blob:answer-file-url");
 expect(imageHook.useAuthenticatedImage).toHaveBeenCalledWith("question-file-url","attempt-1");
 expect(imageHook.useAuthenticatedImage).toHaveBeenCalledWith("answer-file-url","attempt-1");
});
