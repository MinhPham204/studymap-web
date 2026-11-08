import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ContentView from "./ContentView";
import { QuizService } from "../../../../../service/quiz.service";
const state=vi.hoisted(()=>({roadmap:{view:{roadmapId:"r"}},auth:{user:{profile:{role:"TEACHER"}}}}));
vi.mock("../../../../../store/hooks",()=>({useAppSelector:(fn:(s:typeof state)=>unknown)=>fn(state)}));
vi.mock("../../../../../service/quiz.service",()=>({QuizService:{getQuizzes:vi.fn(),getQuizzesByNodeId:vi.fn()}}));
vi.mock("../../../hooks/useComments",()=>({default:()=>({getCommentsForNode:()=>[],isNodeCommentsLoading:()=>false})}));
vi.mock("./StatusDropdown",()=>({default:()=>null}));vi.mock("./AIChatPanel",()=>({default:()=>null}));vi.mock("../../../../../components/Comments/NodeCommentSection",()=>({default:()=>null}));
vi.mock("../../quizz/CreateQuizModal",()=>({CreateQuizModal:(p:{isOpen:boolean;onPublished:()=>void})=>p.isOpen?<button onClick={p.onPublished}>Publish stub</button>:null}));
vi.mock("../../../../../pages/LearningMaterialsPage",()=>({MaterialsWorkspace:(p:{onPublished:()=>void})=><button onClick={p.onPublished}>Publish draft stub</button>}));
afterEach(cleanup);beforeEach(()=>{vi.clearAllMocks();state.auth.user.profile.role="TEACHER";});
const quiz=(id:string,title:string)=>({id,title,visible:true,nodeId:"n",roadmapId:"r",questionCount:1,teacherId:"teacher"});
const response=(data:unknown[])=>({code:1000,result:{data,totalPages:1}} as never);
const mount=()=>render(<MemoryRouter><ContentView id="n" content="Lesson" setOpenContent={()=>{}} /></MemoryRouter>);
it("shows newly published AI quiz in ordinary Quizzes and refreshes an existing cache",async()=>{
 vi.mocked(QuizService.getQuizzes).mockResolvedValueOnce(response([quiz("old","Existing quiz")])).mockResolvedValue(response([quiz("new","Published after AI")]));
 mount();fireEvent.click(screen.getByRole("button",{name:"Quizzes"}));await screen.findByText("Existing quiz");fireEvent.click(screen.getByRole("button",{name:"Close quizzes"}));
 fireEvent.click(screen.getByRole("button",{name:"Create Quiz"}));fireEvent.click(screen.getByText("Publish stub"));await screen.findByText("Published after AI");
 expect(QuizService.getQuizzesByNodeId).not.toHaveBeenCalled();expect(QuizService.getQuizzes).toHaveBeenCalledTimes(2);expect(screen.getByRole("button",{name:"View quiz"})).toBeTruthy();
});
it("refreshes ordinary Quizzes after publishing inside AI drafts",async()=>{
 vi.mocked(QuizService.getQuizzes).mockResolvedValueOnce(response([])).mockResolvedValue(response([quiz("new","Draft now published")]));mount();
 fireEvent.click(screen.getByRole("button",{name:"Quizzes"}));await screen.findByText("No quizzes for this node.");fireEvent.click(screen.getByRole("button",{name:"AI drafts"}));fireEvent.click(screen.getByText("Publish draft stub"));await screen.findByText("Draft now published");expect(screen.queryByText("Publish draft stub")).toBeNull();
});
it("shows load failure and retries instead of claiming no quizzes",async()=>{
 vi.mocked(QuizService.getQuizzes).mockRejectedValueOnce(new Error("denied")).mockResolvedValue(response([quiz("new","Retry found quiz")]));mount();fireEvent.click(screen.getByRole("button",{name:"Quizzes"}));await screen.findByRole("alert");expect(screen.queryByText("No quizzes for this node.")).toBeNull();fireEvent.click(screen.getByRole("button",{name:"Retry quizzes"}));await screen.findByText("Retry found quiz");
});
it("student sees published quiz in normal Quizzes without teacher-only tools",async()=>{
 state.auth.user.profile.role="STUDENT";vi.mocked(QuizService.getQuizzesByNodeId).mockResolvedValue({code:1000,result:[quiz("published","Student AI quiz")]} as never);mount();fireEvent.click(screen.getByRole("button",{name:"Quizzes"}));await screen.findByText("Student AI quiz");expect(screen.getByRole("button",{name:"Start"})).toBeTruthy();expect(screen.queryByRole("button",{name:"AI drafts"})).toBeNull();expect(QuizService.getQuizzes).not.toHaveBeenCalled();
});

vi.mock("../../../../learning/my-learning/NodeSavedActions",()=>({default:(props:{roadmapId:string;nodeId:string;allocationId?:string})=><section aria-label="My saved items stub">{props.roadmapId}:{props.nodeId}:{props.allocationId}</section>}));

it("shows saved actions in learning mode with allocation context",()=>{
 state.auth.user.profile.role="STUDENT";
 render(<MemoryRouter initialEntries={["/?allocationId=a"]}><ContentView id="n" content="Lesson" setOpenContent={()=>{}}/></MemoryRouter>);
 expect(screen.getByRole("region",{name:"My saved items stub"}).textContent).toBe("r:n:a");
 expect(screen.getByRole("region",{name:"My saved items stub"}).parentElement?.textContent).toContain("Comments");
});
it("hides saved actions for teachers",()=>{
 render(<MemoryRouter initialEntries={["/?allocationId=a"]}><ContentView id="n" content="Lesson" setOpenContent={()=>{}}/></MemoryRouter>);
 expect(screen.queryByRole("region",{name:"My saved items stub"})).toBeNull();
});
it("hides saved actions in every readonly mode",()=>{
 state.auth.user.profile.role="STUDENT";
 for(const mode of [{readOnly:true},{contentReadOnly:true},{historyReadOnly:true}]){
  const view=render(<MemoryRouter><ContentView id="n" content="Lesson" setOpenContent={()=>{}} {...mode}/></MemoryRouter>);
  expect(screen.queryByRole("region",{name:"My saved items stub"})).toBeNull();view.unmount();
 }
});
