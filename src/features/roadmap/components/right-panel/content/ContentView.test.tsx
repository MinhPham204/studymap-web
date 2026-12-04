import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ContentView from "./ContentView";
import { QuizService } from "../../../../../service/quiz.service";
import { RoadmapService } from "../../../../../service/roadmap.service";
import { resourceStudyService } from "../../../../../service/resource-study.service";
import { loadItemConfigs } from "../../../class-resources";
const state=vi.hoisted(()=>({roadmap:{view:{roadmapId:"r"}},auth:{user:{profile:{role:"TEACHER"}}}}));
vi.mock("../../../../../store/hooks",()=>({useAppSelector:(fn:(s:typeof state)=>unknown)=>fn(state)}));
vi.mock("../../../../../service/quiz.service",()=>({QuizService:{getQuizzes:vi.fn(),getQuizzesByNodeId:vi.fn(),getStudentAttemptsForQuiz:vi.fn(),getActiveQuizAttempt:vi.fn()}}));
vi.mock("../../../../classes/class.service",()=>({classroomService:{
 publishedAllocation:vi.fn(),placements:vi.fn(),studentPlacements:vi.fn().mockResolvedValue([]),learningItems:vi.fn().mockResolvedValue([]),
}}));
vi.mock("../../../class-resources", () => ({ loadItemConfigs: vi.fn().mockResolvedValue([]) }));
vi.mock("../../../../../service/assignment.service",()=>({default:{getStudentWorkspace:vi.fn().mockResolvedValue({result:{data:[]}}),mapAssignments:vi.fn(()=>[])}}));
vi.mock("../../../../../service/resource-study.service",()=>({resourceStudyService:{
 evidence:vi.fn().mockResolvedValue({result:null}),open:vi.fn().mockResolvedValue({result:{sessionId:"session",lastReadPosition:null}}),
 confirmComplete:vi.fn().mockResolvedValue({result:{completedAt:"2026-12-01T00:00:00Z"}}),
 close:vi.fn().mockResolvedValue({result:{}}),position:vi.fn().mockResolvedValue({result:{}}),
 reachedEnd:vi.fn().mockResolvedValue({result:{}}),complete:vi.fn().mockResolvedValue({result:{}}),
}}));
vi.mock("../../../../../service/storage.service",()=>({storageService:{
 issueMediaCookie:vi.fn().mockResolvedValue(undefined),getDirectAccessUrl:vi.fn((id:string)=>`https://api.test/storage/file/${id}/access`),
 getBlobFromUrl:vi.fn(),getAccessUrl:vi.fn((id:string)=>`/storage/file/${id}/access`),downloadFile:vi.fn(),getDownloadUrl:vi.fn(),
}}));
vi.mock("../../../hooks/useComments",()=>({default:()=>({getCommentsForNode:()=>[],isNodeCommentsLoading:()=>false,openNodeComments:vi.fn(),addNodeComment:vi.fn(),toggleNodeReaction:vi.fn()})}));
vi.mock("../../../../../service/roadmap.service",()=>({RoadmapService:{getCurrentPublishedRoadmap:vi.fn().mockRejectedValue(new Error("offline")),updateNodeTracking:vi.fn(),reconcileNodeCompletion:vi.fn().mockResolvedValue({result:{trackingStatus:"PENDING"}})}}));
vi.mock("./StatusDropdown",()=>({default:()=>null}));vi.mock("./AIChatPanel",()=>({default:(props:{isOpen:boolean;roadmapName?:string;nodeTitle?:string})=>props.isOpen?<div role="region" aria-label="StudyMap AI conversation" data-roadmap={props.roadmapName} data-node={props.nodeTitle}/> : null}));vi.mock("../../../../../components/Comments/NodeCommentSection",()=>({default:()=>null}));
vi.mock("../../quizz/CreateQuizModal",()=>({CreateQuizModal:(p:{isOpen:boolean;onPublished:()=>void})=>p.isOpen?<button onClick={p.onPublished}>Publish stub</button>:null}));
vi.mock("../../../../../pages/LearningMaterialsPage",()=>({MaterialsWorkspace:(p:{onPublished:()=>void})=><button onClick={p.onPublished}>Publish draft stub</button>}));
afterEach(cleanup);beforeEach(()=>{vi.clearAllMocks();vi.mocked(loadItemConfigs).mockResolvedValue([]);vi.mocked(resourceStudyService.evidence).mockResolvedValue({result:null} as never);vi.mocked(QuizService.getStudentAttemptsForQuiz).mockResolvedValue({code:1000,result:[]} as never);state.auth.user.profile.role="TEACHER";});
const quiz=(id:string,title:string)=>({id,title,visible:true,nodeId:"n",roadmapId:"r",questionCount:1,teacherId:"teacher"});
const response=(data:unknown[])=>({code:1000,result:{data,totalPages:1}} as never);
const mount=()=>render(<MemoryRouter><ContentView id="n" content="Lesson" setOpenContent={()=>{}} /></MemoryRouter>);
async function mountSelfStudyQuiz(attempts:unknown[],afterReturnAttempts:unknown[]=attempts,showRouteControls=false){
	state.auth.user.profile.role="STUDENT";
	vi.mocked(QuizService.getQuizzesByNodeId).mockResolvedValue({code:1000,result:[quiz("quiz-1","Self-study quiz")]} as never);
	vi.mocked(QuizService.getStudentAttemptsForQuiz).mockResolvedValueOnce({code:1000,result:attempts} as never).mockResolvedValue({code:1000,result:afterReturnAttempts} as never);
	vi.mocked(RoadmapService.getCurrentPublishedRoadmap).mockResolvedValue({code:1000,result:{attachments:[{
		scope:"NODE",nodeId:"n",assetType:"QUIZ",assetId:"quiz-1",
	}]} as never} as never);
	render(<MemoryRouter initialEntries={["/roadmap/r"]}>{showRouteControls&&<QuizRouteControls returnTo="/roadmap/r?workspaceNodeId=n&workspaceSection=activities"/>}<ContentView id="n" content="Lesson" learningMode workspaceMode setOpenContent={()=>{}}/></MemoryRouter>);
	fireEvent.click(screen.getByRole("button",{name:"Activities"}));
}
it("resolves content requirement and deadline in the selected allocation", async () => {
 const {classroomService} = await import("../../../../classes/class.service");
 vi.mocked(classroomService.publishedAllocation).mockResolvedValue({allocation:{deadlineAt:"2030-01-01T00:00:00Z",nodeDeadlines:{n:"2030-01-02T00:00:00Z"}},published:{attachments:[]}} as never);
 vi.mocked(loadItemConfigs).mockResolvedValue([{type:"CONTENT",nodeId:"n",required:false,deadlineAt:null}]);
 render(<MemoryRouter initialEntries={["/?classId=c&allocationId=a"]}><ContentView id="n" content="Lesson" setOpenContent={()=>{}} /></MemoryRouter>);
 expect(await screen.findByText(/Optional · Due/)).toBeTruthy();
 expect(loadItemConfigs).toHaveBeenCalledWith("c","a");
});
function QuizRouteControls({returnTo="/roadmap/r?allocationId=allocation-1&classId=class-1"}:{returnTo?:string}){const navigate=useNavigate();const location=useLocation();return <><output aria-label="Current route">{location.pathname}{location.search}</output><button onClick={()=>navigate("/quizzes/quiz-1/attempt")}>Open quiz</button><button onClick={()=>navigate(returnTo)}>Return to node</button></>;}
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
 state.auth.user.profile.role="STUDENT";vi.mocked(QuizService.getQuizzesByNodeId).mockResolvedValue({code:1000,result:[quiz("published","Student AI quiz")]} as never);mount();fireEvent.click(screen.getByRole("button",{name:"Quizzes"}));await screen.findByText("Student AI quiz");expect(screen.getByRole("button",{name:"Start quiz"})).toBeTruthy();expect(screen.queryByRole("button",{name:"AI drafts"})).toBeNull();expect(QuizService.getQuizzes).not.toHaveBeenCalled();
});

it("counts passed quiz attempts from the current allocation in the node checklist",async()=>{
 state.auth.user.profile.role="STUDENT";
	const attachedQuiz={...quiz("quiz-1","Passed in this class"),userStatus:{hasAttempted:false,attemptsCount:0,attemptsLeft:2,highestScore:0,isPassed:false,canAttempt:true}};
 vi.mocked(QuizService.getQuizzesByNodeId).mockResolvedValue({code:1000,result:[attachedQuiz]} as never);
 vi.mocked(QuizService.getStudentAttemptsForQuiz).mockResolvedValue({code:1000,result:[{isPassed:true,gradingStatus:"SUBMITTED"}]} as never);
 vi.mocked(QuizService.getActiveQuizAttempt).mockResolvedValue({code:1000,result:{mode:"START"}} as never);
 const { classroomService } = await import("../../../../classes/class.service");
 vi.mocked(classroomService.publishedAllocation).mockResolvedValue({published:{attachments:[{
  scope:"NODE",nodeId:"n",assetType:"QUIZ",assetId:"quiz-1",logicalActivityId:"logical-quiz-1",
 } as never]}} as never);
 render(<MemoryRouter initialEntries={["/?allocationId=allocation-1&classId=class-1"]}><ContentView id="n" content="Lesson" learningMode workspaceMode setOpenContent={()=>{}}/></MemoryRouter>);
 fireEvent.click(screen.getByRole("button",{name:"Activities"}));
 expect(await screen.findByText("1 / 1 complete")).toBeTruthy();
 const quizTitle=screen.getByText("Passed in this class");
	 expect(quizTitle.parentElement?.parentElement?.textContent).toContain("Done");
 expect(QuizService.getStudentAttemptsForQuiz).toHaveBeenCalledWith("quiz-1","allocation-1","logical-quiz-1");
	 expect(screen.getByText("1 of 1 completed")).toBeTruthy();
	 expect(screen.queryByText(/Assignment ·/)).toBeNull();
	 expect(screen.queryByText(/Flashcards ·/)).toBeNull();
});

it("marks an allocation quiz Done when the quiz response omits userStatus",async()=>{
	state.auth.user.profile.role="STUDENT";
	vi.mocked(QuizService.getQuizzesByNodeId).mockResolvedValue({code:1000,result:[quiz("quiz-1","Quiz without user status")]} as never);
	vi.mocked(QuizService.getStudentAttemptsForQuiz).mockResolvedValue({code:1000,result:[{isPassed:true,gradingStatus:"SUBMITTED"}]} as never);
	vi.mocked(QuizService.getActiveQuizAttempt).mockResolvedValue({code:1000,result:{mode:"START"}} as never);
	const {classroomService}=await import("../../../../classes/class.service");
	vi.mocked(classroomService.publishedAllocation).mockResolvedValue({published:{attachments:[{
		scope:"NODE",nodeId:"n",assetType:"QUIZ",assetId:"quiz-1",logicalActivityId:"logical-quiz-1",
	} as never]}} as never);
	render(<MemoryRouter initialEntries={["/?allocationId=allocation-1&classId=class-1"]}><ContentView id="n" content="Lesson" learningMode workspaceMode setOpenContent={()=>{}}/></MemoryRouter>);
	fireEvent.click(screen.getByRole("button",{name:"Activities"}));
	expect(await screen.findByText("Done")).toBeTruthy();
	expect(await screen.findByText("1 / 1 complete")).toBeTruthy();
	expect(await screen.findByText("1 of 1 completed")).toBeTruthy();
});

it("marks a passed self-study quiz Done from its unallocated attempt history",async()=>{
	await mountSelfStudyQuiz([{isPassed:true,allocationId:null}]);
	expect(await screen.findByText("Done")).toBeTruthy();
	expect(await screen.findByText("1 / 1 complete")).toBeTruthy();
	expect(await screen.findByText("1 of 1 completed")).toBeTruthy();
	expect(QuizService.getStudentAttemptsForQuiz).toHaveBeenCalledWith("quiz-1");
});

it("opens result history and Details without starting another attempt",async()=>{
	const attempt={id:"attempt-result-1",quizId:"quiz-1",attemptNumber:1,score:90,isPassed:true,gradingStatus:"SUBMITTED",startedAt:"2026-11-30T10:00:00Z",submittedAt:"2026-11-30T10:10:00Z",allocationId:null};
	await mountSelfStudyQuiz([attempt],[attempt],true);
	// The learning view action opens the existing quiz list and its scoped history.
	expect(await screen.findByText("Self-study quiz")).toBeTruthy();
	fireEvent.click(screen.getByRole("button",{name:"View results"}));
	expect(await screen.findByRole("button",{name:"Details"})).toBeTruthy();
	fireEvent.click(screen.getByRole("button",{name:"Details"}));
	expect(screen.getByLabelText("Current route").textContent).toBe("/quizzes/quiz-1/results/attempt-result-1");
	expect(QuizService.getStudentAttemptsForQuiz).toHaveBeenCalledWith("quiz-1",undefined,undefined);
});

it("keeps the highest completed score across 60, 90, and 70 percent attempts",async()=>{
	const attempts=[60,90,70].map((score,index)=>({id:`attempt-${index}`,quizId:"quiz-1",attemptNumber:index+1,score,isPassed:score>=80,gradingStatus:"SUBMITTED",startedAt:`2026-11-2${index}T10:00:00Z`,submittedAt:`2026-11-2${index}T10:10:00Z`,allocationId:null}));
	await mountSelfStudyQuiz(attempts,attempts);
	expect(await screen.findByText("Self-study quiz")).toBeTruthy();
	fireEvent.click(screen.getByRole("button",{name:"View results"}));
	const bestBadge=await screen.findByText("Best score");
	expect(bestBadge.parentElement?.textContent).toContain("90%");
	expect(screen.getAllByText("Best score")).toHaveLength(1);
});

it("shows View results and Resume quiz together for an active allocation attempt",async()=>{
	state.auth.user.profile.role="STUDENT";
	vi.mocked(QuizService.getQuizzesByNodeId).mockResolvedValue({code:1000,result:[quiz("quiz-1","Active class quiz")]} as never);
	vi.mocked(QuizService.getStudentAttemptsForQuiz).mockResolvedValue({code:1000,result:[{id:"old-result",quizId:"quiz-1",attemptNumber:1,score:90,isPassed:true,gradingStatus:"SUBMITTED",startedAt:"2026-11-29T10:00:00Z",submittedAt:"2026-11-29T10:10:00Z"}]} as never);
	vi.mocked(QuizService.getActiveQuizAttempt).mockResolvedValue({code:1000,result:{mode:"CONTINUE",QuizAttemptStatus:{attemptId:"active-attempt"}}} as never);
	const {classroomService}=await import("../../../../classes/class.service");
	vi.mocked(classroomService.publishedAllocation).mockResolvedValue({published:{attachments:[{
		scope:"NODE",nodeId:"n",assetType:"QUIZ",assetId:"quiz-1",logicalActivityId:"logical-1",
	} as never]}} as never);
	render(<MemoryRouter initialEntries={["/?allocationId=allocation-1&classId=class-1"]}><ContentView id="n" content="Lesson" learningMode workspaceMode setOpenContent={()=>{}}/></MemoryRouter>);
	fireEvent.click(screen.getByRole("button",{name:"Activities"}));
	expect(await screen.findByRole("button",{name:"View results"})).toBeTruthy();
	expect(screen.getByRole("button",{name:"Resume quiz"})).toBeTruthy();
	expect(QuizService.getStudentAttemptsForQuiz).toHaveBeenCalledWith("quiz-1","allocation-1","logical-1");
});

it("shows Pending grading without offering a new attempt",async()=>{
	await mountSelfStudyQuiz([{id:"pending-1",quizId:"quiz-1",attemptNumber:1,gradingStatus:"AI_PENDING",startedAt:"2026-11-30T10:00:00Z",submittedAt:"2026-11-30T10:10:00Z",allocationId:null}]);
	expect(await screen.findByText("Self-study quiz")).toBeTruthy();
	expect(screen.getAllByText("Pending grading").length).toBeGreaterThan(0);
	expect(screen.queryByRole("button",{name:"Start quiz"})).toBeNull();
	expect(screen.queryByRole("button",{name:"Retake quiz"})).toBeNull();
});

it("does not count an allocated passing attempt as a self-study completion",async()=>{
	await mountSelfStudyQuiz([{isPassed:false,allocationId:null},{isPassed:true,allocationId:"class-allocation"}]);
	expect(await screen.findByText("Attempted")).toBeTruthy();
	expect(await screen.findByText("0 / 1 complete")).toBeTruthy();
});

it("refreshes self-study quiz completion when returning from the quiz route",async()=>{
	await mountSelfStudyQuiz([], [{isPassed:true,allocationId:null}], true);
	expect(await screen.findByText("Not started")).toBeTruthy();
	fireEvent.click(screen.getByRole("button",{name:"Open quiz"}));
	fireEvent.click(screen.getByRole("button",{name:"Return to node"}));
	expect(await screen.findByText("Done")).toBeTruthy();
	expect(await screen.findByText("1 / 1 complete")).toBeTruthy();
});

it("refreshes quiz completion when the learner returns from the attempt route",async()=>{
	state.auth.user.profile.role="STUDENT";
	const attachedQuiz={...quiz("quiz-1","Quiz in this class"),userStatus:{hasAttempted:false,attemptsCount:0,attemptsLeft:2,highestScore:0,isPassed:false,canAttempt:true}};
	vi.mocked(QuizService.getQuizzesByNodeId).mockResolvedValue({code:1000,result:[attachedQuiz]} as never);
	vi.mocked(QuizService.getStudentAttemptsForQuiz)
		.mockResolvedValueOnce({code:1000,result:[{isPassed:false,gradingStatus:"SUBMITTED"}]} as never)
		.mockResolvedValue({code:1000,result:[{isPassed:true,gradingStatus:"SUBMITTED"}]} as never);
	vi.mocked(QuizService.getActiveQuizAttempt).mockResolvedValue({code:1000,result:{mode:"START"}} as never);
	const {classroomService}=await import("../../../../classes/class.service");
	vi.mocked(classroomService.publishedAllocation).mockResolvedValue({published:{attachments:[{
		scope:"NODE",nodeId:"n",assetType:"QUIZ",assetId:"quiz-1",logicalActivityId:"logical-quiz-1",
	} as never]}} as never);
	render(<MemoryRouter initialEntries={["/roadmap/r?allocationId=allocation-1&classId=class-1"]}><QuizRouteControls/><ContentView id="n" content="Lesson" learningMode workspaceMode setOpenContent={()=>{}}/></MemoryRouter>);
	fireEvent.click(screen.getByRole("button",{name:"Activities"}));
	expect(await screen.findByText("Attempted")).toBeTruthy();
	fireEvent.click(screen.getByRole("button",{name:"Open quiz"}));
	fireEvent.click(screen.getByRole("button",{name:"Return to node"}));
	expect(await screen.findByText("Done")).toBeTruthy();
	expect(await screen.findByText("1 / 1 complete")).toBeTruthy();
	expect(QuizService.getStudentAttemptsForQuiz).toHaveBeenCalledTimes(2);
});

it("shows Done for a PDF with completed backend evidence in Learning Resources",async()=>{
 state.auth.user.profile.role="STUDENT";
 vi.mocked(resourceStudyService.evidence).mockResolvedValue({code:1000,result:{completedAt:"2026-11-25T12:04:22.026Z"}} as never);
 render(<MemoryRouter><ContentView id="n" content="Lesson" setOpenContent={()=>{}} resources={[{
  resourceId:"pdf-1",fileId:"file-1",kind:"PDF",title:"Completed PDF",required:true,
 } as never]}/></MemoryRouter>);
 fireEvent.click(screen.getByRole("button",{name:/Learning Resources/}));
 expect(await screen.findByText("Done")).toBeTruthy();
 expect(screen.queryByText("Required")).toBeNull();
 expect(resourceStudyService.evidence).toHaveBeenCalledWith({roadmapId:"r",nodeId:"n",resourceId:"pdf-1",allocationId:undefined});
});

it("shows Done for a video with completed backend evidence in Learning Resources",async()=>{
 state.auth.user.profile.role="STUDENT";
 vi.mocked(resourceStudyService.evidence).mockResolvedValue({code:1000,result:{completedAt:"2026-11-26T06:41:02.864Z",completionEvidenceType:"VIDEO_SEQUENTIAL"}} as never);
 render(<MemoryRouter><ContentView id="n" content="Lesson" setOpenContent={()=>{}} resources={[{
  resourceId:"video-1",fileId:"video-file-1",kind:"VIDEO",title:"Completed video",required:true,
 } as never]}/></MemoryRouter>);
 fireEvent.click(screen.getByRole("button",{name:/Learning Resources/}));
 expect(await screen.findByText("Done")).toBeTruthy();
 expect(screen.queryByText("Required")).toBeNull();
 expect(resourceStudyService.evidence).toHaveBeenCalledWith({roadmapId:"r",nodeId:"n",resourceId:"video-1",allocationId:undefined});
});

it("loads resource completion in a student read-only Learning Mode view",async()=>{
 state.auth.user.profile.role="STUDENT";
 vi.mocked(resourceStudyService.evidence).mockResolvedValue({code:1000,result:{completedAt:"2026-11-30T14:00:00Z"}} as never);
 render(<MemoryRouter initialEntries={["/?allocationId=allocation-1"]}><ContentView id="n" content="Lesson" setOpenContent={()=>{}} contentReadOnly learningMode resources={[{
  resourceId:"pdf-readonly",fileId:"pdf-file",kind:"PDF",title:"Completed read-only PDF",required:true,
 } as never]}/></MemoryRouter>);
 fireEvent.click(screen.getByRole("button",{name:/Learning Resources/}));
 expect(await screen.findByText("Done")).toBeTruthy();
 expect(resourceStudyService.evidence).toHaveBeenCalledWith({roadmapId:"r",nodeId:"n",resourceId:"pdf-readonly",allocationId:"allocation-1"});
});

it("prefetches PDF evidence before Resources opens, keeps a skeleton while pending, and reuses it across tabs",async()=>{
 state.auth.user.profile.role="STUDENT";
 let resolveEvidence:(value:unknown)=>void=()=>{};
 const pending=new Promise<unknown>(resolve=>{resolveEvidence=resolve;});
 vi.mocked(resourceStudyService.evidence).mockImplementation((target)=>target.resourceId==="pdf-1"
  ? pending as never : Promise.resolve({result:null} as never));
 render(<MemoryRouter><ContentView id="n" content="Lesson" workspaceMode learningMode setOpenContent={()=>{}} resources={[{
  resourceId:"pdf-1",fileId:"file-1",kind:"PDF",title:"Prefetched PDF",required:true,
 } as never]}/></MemoryRouter>);
 expect(resourceStudyService.evidence).toHaveBeenCalledWith({roadmapId:"r",nodeId:"n",resourceId:"pdf-1",allocationId:undefined});
 fireEvent.click(screen.getByRole("button",{name:"Resources"}));
 expect(screen.getByRole("status",{name:"Loading resource status"})).toBeTruthy();
 expect(screen.queryByText("Required")).toBeNull();
 resolveEvidence({result:{completedAt:"2026-11-30T00:00:00Z"}});
 expect(await screen.findByText("Done")).toBeTruthy();
 fireEvent.click(screen.getByRole("button",{name:"Content"}));
 fireEvent.click(screen.getByRole("button",{name:"Resources"}));
 expect(resourceStudyService.evidence).toHaveBeenCalledTimes(2);
});

it("does not claim Required when resource evidence fails to load",async()=>{
 state.auth.user.profile.role="STUDENT";
 vi.mocked(resourceStudyService.evidence).mockRejectedValue(new Error("offline"));
 render(<MemoryRouter><ContentView id="n" content="Lesson" setOpenContent={()=>{}} resources={[{
  resourceId:"pdf-1",fileId:"file-1",kind:"PDF",title:"Unavailable PDF",required:true,
 } as never]}/></MemoryRouter>);
 fireEvent.click(screen.getByRole("button",{name:/Learning Resources/}));
 expect(await screen.findByText("Status unavailable")).toBeTruthy();
 expect(screen.queryByText("Required")).toBeNull();
});

it("restores the saved node content confirmation when reopening Learning Mode",async()=>{
 state.auth.user.profile.role="STUDENT";
 vi.mocked(resourceStudyService.evidence).mockResolvedValue({code:1000,result:{completedAt:"2026-12-01T00:00:00Z"}} as never);
 render(<MemoryRouter initialEntries={["/roadmap/r?allocationId=allocation-1"]}><ContentView id="n" content="Lesson" learningMode contentReadOnly setOpenContent={()=>{}}/></MemoryRouter>);
 expect(await screen.findByText("Content completed")).toBeTruthy();
 expect((screen.getByRole("button",{name:"Completed"}) as HTMLButtonElement).disabled).toBe(true);
 expect(resourceStudyService.evidence).toHaveBeenCalledWith({roadmapId:"r",nodeId:"n",resourceId:"__node_content__",allocationId:"allocation-1"});
 const {RoadmapService}=await import("../../../../../service/roadmap.service");
 expect(RoadmapService.reconcileNodeCompletion).toHaveBeenCalledWith("r","n","allocation-1");
});

it("keeps evidence isolated when the learner changes allocation",async()=>{
 state.auth.user.profile.role="STUDENT";
 let resolveFirstScope:(value:unknown)=>void=()=>{};
 let resolveSecondScope:(value:unknown)=>void=()=>{};
 const firstScope=new Promise<unknown>(resolve=>{resolveFirstScope=resolve;});
 const secondScope=new Promise<unknown>(resolve=>{resolveSecondScope=resolve;});
 vi.mocked(resourceStudyService.evidence).mockImplementation((target)=>{
  if(target.resourceId==="pdf-1") return target.allocationId==="allocation-a" ? firstScope as never : secondScope as never;
  return Promise.resolve({result:null} as never);
 });
 const ScopeSwitcher=()=>{
  const [,setParams]=useSearchParams();
  return <><button type="button" onClick={()=>setParams({allocationId:"allocation-b"})}>Switch allocation</button>
   <ContentView id="n" content="Lesson" workspaceMode setOpenContent={()=>{}} resources={[{
    resourceId:"pdf-1",fileId:"file-1",kind:"PDF",title:"Allocation PDF",required:true,
   } as never]}/></>;
 };
 render(<MemoryRouter initialEntries={["/?allocationId=allocation-a"]}><ScopeSwitcher/></MemoryRouter>);
 fireEvent.click(screen.getByRole("button",{name:"Resources"}));
 expect(resourceStudyService.evidence).toHaveBeenCalledWith({roadmapId:"r",nodeId:"n",resourceId:"pdf-1",allocationId:"allocation-a"});
 fireEvent.click(screen.getByRole("button",{name:"Switch allocation"}));
 expect(screen.getByRole("status",{name:"Loading resource status"})).toBeTruthy();
 expect(resourceStudyService.evidence).toHaveBeenCalledWith({roadmapId:"r",nodeId:"n",resourceId:"pdf-1",allocationId:"allocation-b"});
 resolveFirstScope({result:{completedAt:"2026-11-30T00:00:00Z"}});
 expect(screen.getByRole("status",{name:"Loading resource status"})).toBeTruthy();
 expect(screen.queryByText("Done")).toBeNull();
 resolveSecondScope({result:{completedAt:null,contentRevision:"allocation-b-revision"}});
 expect(await screen.findByText("Required")).toBeTruthy();
 expect(screen.queryByText("Done")).toBeNull();
});

it("updates the cached badge immediately when the video player receives completion",async()=>{
 state.auth.user.profile.role="STUDENT";
 vi.mocked(resourceStudyService.evidence).mockResolvedValue({result:{completedAt:null,trackingSupported:true}} as never);
 vi.mocked(resourceStudyService.open).mockResolvedValue({result:{sessionId:"video-session",completedAt:"2026-11-30T00:00:00Z",trackingSupported:true,maxWatchedMillis:24000,durationMillis:30000}} as never);
 render(<MemoryRouter><ContentView id="n" content="Lesson" setOpenContent={()=>{}} resources={[{
  resourceId:"video-1",fileId:"video-file-1",kind:"VIDEO",title:"Tracked video",required:true,
 } as never]}/></MemoryRouter>);
 fireEvent.click(screen.getByRole("button",{name:/Learning Resources/}));
 expect(await screen.findByText("Required")).toBeTruthy();
 fireEvent.click(screen.getByRole("button",{name:"Open"}));
 expect(await screen.findByText("Done")).toBeTruthy();
});

it("isolates late evidence by node and resource revision",async()=>{
 state.auth.user.profile.role="STUDENT";
 let resolveOld:(value:unknown)=>void=()=>{};
 let resolveCurrent:(value:unknown)=>void=()=>{};
 let currentNodeRequests=0;
 const oldEvidence=new Promise<unknown>(resolve=>{resolveOld=resolve;});
 const currentEvidence=new Promise<unknown>(resolve=>{resolveCurrent=resolve;});
 vi.mocked(resourceStudyService.evidence).mockImplementation((target)=>{
  if(target.resourceId!=="pdf-1") return Promise.resolve({result:null} as never);
  if(target.nodeId==="old-node") return oldEvidence as never;
  currentNodeRequests+=1;
  if(currentNodeRequests===2) return currentEvidence as never;
  return Promise.resolve({result:{completedAt:null,contentRevision:"current-revision"}} as never);
 });
 const resource={resourceId:"pdf-1",fileId:"file-1",kind:"PDF",title:"Scoped PDF",required:true};
 const view=render(<MemoryRouter><ContentView id="old-node" content="Lesson" workspaceMode setOpenContent={()=>{}} resources={[resource as never]}/></MemoryRouter>);
 fireEvent.click(screen.getByRole("button",{name:"Resources"}));
 view.rerender(<MemoryRouter><ContentView id="current-node" content="Lesson" workspaceMode setOpenContent={()=>{}} resources={[resource as never]}/></MemoryRouter>);
 fireEvent.click(screen.getByRole("button",{name:"Resources"}));
 expect(screen.getByRole("status",{name:"Loading resource status"})).toBeTruthy();
 resolveOld({result:{completedAt:"2026-11-30T00:00:00Z"}});
 expect(await screen.findByText("Required")).toBeTruthy();
 expect(screen.queryByText("Done")).toBeNull();
 view.rerender(<MemoryRouter><ContentView id="current-node" content="Lesson" workspaceMode setOpenContent={()=>{}} resources={[{...resource,fileId:"file-2"} as never]}/></MemoryRouter>);
 expect(screen.getByRole("status",{name:"Loading resource status"})).toBeTruthy();
 resolveCurrent({result:{completedAt:null,contentRevision:"new-revision"}});
 expect(await screen.findByText("Required")).toBeTruthy();
 expect(screen.queryByText("Done")).toBeNull();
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

it("completes content without scrolling after loading its saved status",async()=>{
 state.auth.user.profile.role="STUDENT";
 vi.mocked(resourceStudyService.evidence).mockResolvedValueOnce({result:{completedAt:null}} as never);
 render(<MemoryRouter initialEntries={["/?allocationId=allocation-1"]}><ContentView id="n" content="Lesson" setOpenContent={()=>{}} contentReadOnly learningMode /></MemoryRouter>);
 const button=await screen.findByRole("button",{name:"Complete"});
 await vi.waitFor(()=>expect((button as HTMLButtonElement).disabled).toBe(false));
 fireEvent.click(button);
 await vi.waitFor(()=>expect(resourceStudyService.confirmComplete).toHaveBeenCalledWith({roadmapId:"r",nodeId:"n",resourceId:"__node_content__",allocationId:"allocation-1"}));
 expect(await screen.findByRole("button",{name:"Completed"})).toBeTruthy();
 expect(resourceStudyService.evidence).toHaveBeenCalledWith({roadmapId:"r",nodeId:"n",resourceId:"__node_content__",allocationId:"allocation-1"});
 expect(resourceStudyService.open).not.toHaveBeenCalled();
});

it("refreshes outline item progress when content completes but the node status stays the same",async()=>{
 state.auth.user.profile.role="STUDENT";
 const onTrackingChange=vi.fn();
 vi.mocked(resourceStudyService.evidence).mockResolvedValueOnce({result:{completedAt:null}} as never);
 vi.mocked(RoadmapService.reconcileNodeCompletion).mockResolvedValue({result:{trackingStatus:"PENDING"}} as never);
 render(<MemoryRouter initialEntries={["/?allocationId=allocation-1"]}><ContentView id="n" content="Lesson" setOpenContent={()=>{}} contentReadOnly learningMode onTrackingChange={onTrackingChange} /></MemoryRouter>);
 const button=await screen.findByRole("button",{name:"Complete"});
 await vi.waitFor(()=>expect((button as HTMLButtonElement).disabled).toBe(false));
 await vi.waitFor(()=>expect(RoadmapService.reconcileNodeCompletion).toHaveBeenCalled());
 const notificationsBeforeComplete=onTrackingChange.mock.calls.length;
 await act(async()=>{
  fireEvent.click(button);
  await vi.waitFor(()=>expect(resourceStudyService.confirmComplete).toHaveBeenCalledWith({roadmapId:"r",nodeId:"n",resourceId:"__node_content__",allocationId:"allocation-1"}));
  await vi.waitFor(()=>expect(onTrackingChange.mock.calls.length).toBeGreaterThan(notificationsBeforeComplete));
 });
});

it("allows a teacher to confirm personal learning content", async()=>{
 state.auth.user.profile.role="TEACHER";
 vi.mocked(resourceStudyService.evidence).mockResolvedValueOnce({result:{completedAt:null}} as never);
 render(<MemoryRouter><ContentView id="n" content="Lesson" setOpenContent={()=>{}} learningMode /></MemoryRouter>);
 const button=await screen.findByRole("button",{name:"Complete"});
 await vi.waitFor(()=>expect((button as HTMLButtonElement).disabled).toBe(false));
 fireEvent.click(button);
 await vi.waitFor(()=>expect(resourceStudyService.confirmComplete).toHaveBeenCalledWith({roadmapId:"r",nodeId:"n",resourceId:"__node_content__",allocationId:undefined}));
 expect(await screen.findByRole("button",{name:"Completed"})).toBeTruthy();
});

it("does not track content outside Learning Mode or in a published preview",()=>{
 state.auth.user.profile.role="STUDENT";
 const view=render(<MemoryRouter><ContentView id="n" content="Lesson" setOpenContent={()=>{}} contentReadOnly /></MemoryRouter>);
 expect(resourceStudyService.evidence).not.toHaveBeenCalled();view.unmount();
 render(<MemoryRouter><ContentView id="n" content="Lesson" setOpenContent={()=>{}} learningMode publishedPreview /></MemoryRouter>);
 expect(resourceStudyService.evidence).not.toHaveBeenCalled();
});

it("switches learning workspace sections without closing the node",async()=>{
 state.auth.user.profile.role="STUDENT";
 render(<MemoryRouter><ContentView id="n" content={undefined} workspaceMode setOpenContent={()=>{}} resources={[{
  resourceId:"url-1",kind:"URL",title:"Reference link",url:"https://example.test/guide",purpose:"Read more",required:false,
 } as never]}/></MemoryRouter>);
 expect(screen.getByRole("button",{name:"Content"}).getAttribute("aria-current")).toBe("page");
 fireEvent.click(screen.getByRole("button",{name:"Resources"}));
 expect(await screen.findByText("Reference link")).toBeTruthy();
 expect(screen.getByRole("button",{name:"Resources"}).getAttribute("aria-current")).toBe("page");
 fireEvent.click(screen.getByRole("button",{name:"Activities"}));
 expect(screen.getByRole("button",{name:"Activities"}).getAttribute("aria-current")).toBe("page");
 fireEvent.click(screen.getByRole("button",{name:"Discussion"}));
 expect(await screen.findByRole("heading",{name:"Discussion"})).toBeTruthy();
 expect(screen.getByRole("button",{name:"Discussion"}).getAttribute("aria-current")).toBe("page");
});

it("opens AI with roadmap/node context and resizes the panel by pointer and keyboard",()=>{
 state.auth.user.profile.role="STUDENT";
 render(<MemoryRouter><ContentView id="n" content="Lesson" nodeTitle="Java Foundations" roadmapId="r" publishedSnapshot={{name:"Java Roadmap"} as never} workspaceMode setOpenContent={()=>{}}/></MemoryRouter>);
 const main=screen.getByRole("main");
 Object.defineProperty(main,"clientWidth",{configurable:true,value:1000});
 vi.spyOn(main,"getBoundingClientRect").mockReturnValue({x:0,y:0,left:0,top:0,right:1000,bottom:700,width:1000,height:700,toJSON:()=>({})});
 fireEvent.click(screen.getByRole("button",{name:"Ask me for help! Open AI chat"}));
 expect(screen.getByRole("region",{name:"StudyMap AI conversation"}).getAttribute("data-roadmap")).toBe("Java Roadmap");
 expect(screen.getByRole("region",{name:"StudyMap AI conversation"}).getAttribute("data-node")).toBe("Java Foundations");
 const separator=screen.getByRole("separator",{name:"Resize AI assistant panel"});
 expect(separator.getAttribute("aria-valuenow")).toBe("400");
 fireEvent.pointerDown(separator,{pointerId:1});
 fireEvent.pointerMove(separator,{pointerId:1,clientX:640});
 expect(separator.getAttribute("aria-valuenow")).toBe("360");
 fireEvent.keyDown(separator,{key:"ArrowLeft"});
 expect(separator.getAttribute("aria-valuenow")).toBe("384");
 fireEvent.pointerMove(separator,{pointerId:1,clientX:1000});
 expect(separator.getAttribute("aria-valuenow")).toBe("320");
});
