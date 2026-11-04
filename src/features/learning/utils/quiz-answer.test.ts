import { expect, it } from "vitest";
import { updateQuizAnswer } from "./quiz-answer";
import type { QuestionAttempt } from "../../../types/dto/quiz";
it("preserves short-answer text for autosave/submit and clears empty answers",()=>{
 const question={id:"q",questionType:"SHORT_ANSWER"} as QuestionAttempt;
 const answers=updateQuizAnswer({},question,"q","  java  ");expect(answers.q).toEqual({questionId:"q",textAnswer:"  java  "});
 expect(updateQuizAnswer(answers,question,"q","   ")).toEqual({});
 expect(updateQuizAnswer({},undefined,"choice","option")).toEqual({choice:{questionId:"choice",selectedOptionId:"option"}});
});
