import { beforeEach, expect, it, vi } from "vitest";
import { loadNodeQuizzes } from "./load-node-quizzes";
import { QuizService } from "../../../service/quiz.service";
vi.mock("../../../service/quiz.service",()=>({QuizService:{getQuizzes:vi.fn(),getQuizzesByNodeId:vi.fn()}}));
beforeEach(()=>{vi.resetAllMocks();});
it("uses teacher API with node/roadmap and reads all pages",async()=>{
 vi.mocked(QuizService.getQuizzes).mockResolvedValueOnce({code:1000,result:{data:[{id:"manual"}],totalPages:2}} as never).mockResolvedValueOnce({code:1000,result:{data:[{id:"ai-published"}],totalPages:2}} as never);
 expect((await loadNodeQuizzes("r","n",true)).map(q=>q.id)).toEqual(["manual","ai-published"]);
 expect(QuizService.getQuizzes).toHaveBeenNthCalledWith(2,{roadmapId:"r",nodeId:"n",page:1,size:50});expect(QuizService.getQuizzesByNodeId).not.toHaveBeenCalled();
});
it("keeps student visible-quiz endpoint and fetches every time",async()=>{
 vi.mocked(QuizService.getQuizzesByNodeId).mockResolvedValue({code:1000,result:[]} as never);
 await loadNodeQuizzes("r","n",false);await loadNodeQuizzes("r","n",false);expect(QuizService.getQuizzesByNodeId).toHaveBeenCalledTimes(2);expect(QuizService.getQuizzes).not.toHaveBeenCalled();
});
it("propagates API failure instead of returning an empty successful list",async()=>{
 vi.mocked(QuizService.getQuizzes).mockRejectedValue(new Error("403"));await expect(loadNodeQuizzes("r","n",true)).rejects.toThrow();
 vi.mocked(QuizService.getQuizzesByNodeId).mockResolvedValue({code:9999} as never);await expect(loadNodeQuizzes("r","n",false)).rejects.toThrow();
});
