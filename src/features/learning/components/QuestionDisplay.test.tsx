import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import QuestionDisplay from "./QuestionDisplay";
afterEach(cleanup);
it("renders short-answer input without requiring choice options",()=>{
 const change=vi.fn();render(<QuestionDisplay question={{id:"q",questionText:"Language?",questionType:"SHORT_ANSWER",options:[],orderIndex:0,points:1}} questionNumber={1} totalQuestions={1} isFlagged={false} selectedOptionId="Java" onSelectAnswer={change} onToggleFlag={()=>{}} onPrevious={()=>{}} onNext={()=>{}} />);
 expect((screen.getByLabelText("Your answer") as HTMLTextAreaElement).value).toBe("Java");fireEvent.change(screen.getByLabelText("Your answer"),{target:{value:"SQL"}});expect(change).toHaveBeenCalledWith("q","SQL");
});
