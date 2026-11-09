import { setEditorHtml } from "../../features/community/editor-test-utils";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import CommunityTopicPage from "./CommunityTopicPage";
import CommunityPostPage from "./CommunityPostPage";
import { CommunityService } from "../../service/community.service";
vi.mock("../../store/hooks", () => ({ useAppSelector: () => session.authenticated ? ({role:"STUDENT"}) : null }));
const session = vi.hoisted(() => ({ authenticated: true }));
vi.mock("../../lib/keycloak-provider", () => ({ useKeycloak: () => ({ keycloak: session }) }));
vi.mock("../../service/roadmap.service", () => ({ RoadmapService: { getPublicRoadmaps: vi.fn() } }));
vi.mock("../../service/community.service", () => ({ CommunityService: { topics: vi.fn().mockResolvedValue({code:1000,result:[{id:"t",name:"Topic"}]}), feed: vi.fn().mockResolvedValue({code:1000,result:{data:[],totalPages:0}}), posts: vi.fn(), post: vi.fn(), replies: vi.fn(), createPost: vi.fn(), createReply: vi.fn(), editPost: vi.fn(), deletePost: vi.fn(), editReply: vi.fn(), deleteReply: vi.fn() } }));
const post = { id: "p", topicId: "t", postType: "QUESTION" as const, title: "Question", body: "Body", authorId: "s", authorName: "Student", mine: true, replyCount: 0, createdAt: "", updatedAt: "" };
beforeEach(() => { vi.clearAllMocks(); vi.mocked(CommunityService.feed).mockResolvedValue({code:1000,result:{data:[],currentPage:1,pageSize:5,totalPages:0,totalElements:0}}); session.authenticated = true; vi.mocked(CommunityService.posts).mockResolvedValue({ code: 1000, result: { data: [], currentPage: 1, pageSize: 20, totalPages: 0, totalElements: 0 } }); vi.mocked(CommunityService.post).mockResolvedValue({ code: 1000, result: post }); vi.mocked(CommunityService.replies).mockResolvedValue({ code: 1000, result: { data: [], currentPage: 1, pageSize: 20, totalPages: 0, totalElements: 0 } }); vi.mocked(CommunityService.createPost).mockResolvedValue({ code: 1000, result: post }); vi.mocked(CommunityService.createReply).mockResolvedValue({ code: 1000 }); vi.mocked(CommunityService.editPost).mockResolvedValue({ code: 1000, result: post }); vi.mocked(CommunityService.deletePost).mockResolvedValue({ code: 1000 }); });
afterEach(cleanup);
const mount = (path: string) => render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/community/topics/:topicId" element={<CommunityTopicPage />}/><Route path="/community/posts/:postId" element={<CommunityPostPage />}/></Routes></MemoryRouter>);
it("post Back targets discussions URL",async()=>{mount("/community/posts/p");expect((await screen.findByRole("link",{name:"Community"})).getAttribute("href")).toBe("/community?tab=discussions");});
it("Keep does not delete a post and confirmation is inline",async()=>{
 const confirm=vi.spyOn(window,"confirm");mount("/community/posts/p");fireEvent.click(await screen.findByRole("button",{name:"Delete post"}));expect(CommunityService.deletePost).not.toHaveBeenCalled();fireEvent.click(screen.getByText("Keep"));expect(screen.queryByText("Confirm delete")).toBeNull();expect(confirm).not.toHaveBeenCalled();confirm.mockRestore();
});
it("sent reply navigates to the actual last page",async()=>{
 let sent=false;const reply={id:"new",postId:"p",authorId:"s",authorName:"Student",body:"Newest reply",createdAt:"",updatedAt:"",mine:true};
 vi.mocked(CommunityService.createReply).mockImplementation(async()=>{sent=true;return {code:1000};});
 vi.mocked(CommunityService.replies).mockImplementation(async(_id,page)=>({code:1000,result:{data:page===2?[reply]:[],currentPage:page??1,totalPages:sent?2:1,pageSize:20,totalElements:sent?21:0}}));
 mount("/community/posts/p");await screen.findByText("Post reply");fireEvent.change(screen.getByLabelText("Your reply"),{target:{value:"Newest reply"}});fireEvent.click(screen.getByText("Post reply"));
 await screen.findAllByText("Page 2 of 2");expect(screen.getByText("Newest reply")).toBeTruthy();expect(CommunityService.replies).toHaveBeenLastCalledWith("p",2);
});
it("deleting the only reply on page two returns to page one",async()=>{
 let deleted=false;const reply={id:"last",postId:"p",authorId:"s",authorName:"Student",body:"Last on page",createdAt:"",updatedAt:"",mine:true};
 vi.mocked(CommunityService.replies).mockImplementation(async(_id,page)=>({code:1000,result:{data:page===2?(deleted?[]:[reply]):[{...reply,id:"first",body:"First page",mine:false}],currentPage:page??1,totalPages:deleted?1:2,pageSize:20,totalElements:deleted?20:21}}));
 vi.mocked(CommunityService.deleteReply).mockImplementation(async()=>{deleted=true;return {code:1000};});
 mount("/community/posts/p");await screen.findByText("First page");fireEvent.click(screen.getAllByRole("button",{name:"Next"})[0]);await screen.findByText("Last on page");fireEvent.click(screen.getByRole("button",{name:"Delete reply"}));fireEvent.click(screen.getByText("Confirm delete"));
 await screen.findByText("First page");expect(screen.queryByText(/Page 1 of 1/)).toBeNull();
});
it("reply pagination uses the API page and keeps the original visible",async()=>{
 vi.mocked(CommunityService.replies).mockResolvedValue({code:1000,result:{data:[],currentPage:1,totalPages:2,pageSize:20,totalElements:30}});
 mount("/community/posts/p");await screen.findByRole("heading",{name:"Question"});fireEvent.click(screen.getAllByRole("button",{name:"Next"})[0]);
 await waitFor(()=>expect(CommunityService.replies).toHaveBeenLastCalledWith("p",2));expect(screen.getByRole("heading",{name:"Question"})).toBeTruthy();
});
it("reply author can edit and delete via API callbacks",async()=>{
 const reply={id:"r",postId:"p",authorId:"s",authorName:"Student",body:"Answer",createdAt:"",updatedAt:"",mine:true};
 vi.mocked(CommunityService.replies).mockResolvedValue({code:1000,result:{data:[reply],currentPage:1,totalPages:1,pageSize:20,totalElements:1}});
 vi.mocked(CommunityService.editReply).mockResolvedValue({code:1000,result:reply});vi.mocked(CommunityService.deleteReply).mockResolvedValue({code:1000});
 mount("/community/posts/p");fireEvent.click(await screen.findByRole("button",{name:"Edit reply"}));fireEvent.change(screen.getByLabelText("Reply body"),{target:{value:"Updated reply"}});fireEvent.click(screen.getByText("Save reply"));
 await waitFor(()=>expect(CommunityService.editReply).toHaveBeenCalledWith("r","Updated reply"));fireEvent.click(await screen.findByRole("button",{name:"Delete reply"}));fireEvent.click(screen.getByText("Confirm delete"));await waitFor(()=>expect(CommunityService.deleteReply).toHaveBeenCalledWith("r"));
});
it("detail is two columns with safe HTML original and plain replies, without fake features",async()=>{
 vi.mocked(CommunityService.post).mockResolvedValue({code:1000,result:{...post,bodyFormat:"HTML",body:"<strong>Original</strong><script>bad()</script>",replyCount:1,source:{roadmapId:"private",status:"UNAVAILABLE",name:"Secret"}}});
 vi.mocked(CommunityService.replies).mockResolvedValue({code:1000,result:{data:[{id:"r",postId:"p",authorId:"a",authorName:"Other",body:"<b>Plain reply</b>",createdAt:"2026-11-07T08:10:51.538",updatedAt:"",mine:false}],currentPage:1,totalPages:1,pageSize:20,totalElements:1}});
 const {container}=mount("/community/posts/p");await screen.findByRole("article",{name:"Original post"});
 expect(screen.getByText("Original").tagName).toBe("STRONG");expect(container.querySelector("script")).toBeNull();expect(screen.getByText("<b>Plain reply</b>")).toBeTruthy();
 expect(screen.getByRole("region",{name:"Related roadmap"})).toBeTruthy();expect(screen.queryByText("Secret")).toBeNull();
 expect(screen.queryByText(/Most replied|Share|Like|Views|Quote/)).toBeNull();expect(screen.queryAllByRole("navigation",{name:/Reply pagination/})).toHaveLength(0);
 expect(screen.getByRole("button",{name:"Post reply"})).toBeTruthy();
});
it("non-author cannot see mutation controls and failed delete keeps the post",async()=>{
 vi.mocked(CommunityService.post).mockResolvedValue({code:1000,result:{...post,mine:false}});const view=mount("/community/posts/p");await screen.findByRole("heading",{name:"Question"});expect(screen.queryByRole("button",{name:"Edit post"})).toBeNull();expect(screen.queryByRole("button",{name:"Delete post"})).toBeNull();view.unmount();
 vi.mocked(CommunityService.post).mockResolvedValue({code:1000,result:post});vi.mocked(CommunityService.deletePost).mockRejectedValue(Error("offline"));mount("/community/posts/p");fireEvent.click(await screen.findByRole("button",{name:"Delete post"}));fireEvent.click(screen.getByText("Confirm delete"));await screen.findByText("Could not delete post.");expect(screen.getByRole("heading",{name:"Question"})).toBeTruthy();
});
it("student posts question without roadmap", async () => { mount("/community/topics/t"); await screen.findByText("No posts match these filters"); fireEvent.click(screen.getByText("New post")); fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Help" } }); setEditorHtml("<p>How?</p>"); fireEvent.click(screen.getByRole("button", {name:"Post"})); await waitFor(() => expect(CommunityService.createPost).toHaveBeenCalledWith("t", { title: "Help", body: "<p>How?</p>", bodyFormat: "HTML", postType: "QUESTION" })); });
it("guest gets read only view and sign in prompt", async () => { session.authenticated = false; mount("/community/topics/t"); await screen.findByText("No posts match these filters"); expect(screen.getByText("Sign in to post a question or reply.")).toBeTruthy(); expect(screen.queryByText("Save post")).toBeNull(); });
it("author replies", async () => { mount("/community/posts/p"); await screen.findByText("Post reply"); fireEvent.change(screen.getByLabelText("Your reply"), { target: { value: "Answer" } }); fireEvent.click(screen.getByText("Post reply")); await waitFor(() => expect(CommunityService.createReply).toHaveBeenCalledWith("p", "Answer")); });
it("author edits own post", async () => { mount("/community/posts/p"); fireEvent.click(await screen.findByRole("button",{name:"Edit post"})); fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Updated" } }); fireEvent.click(screen.getByRole("button", {name:"Post"})); await waitFor(() => expect(CommunityService.editPost).toHaveBeenCalledWith("p", { title: "Updated", body: "<p>Body</p>", bodyFormat: "HTML", sourceRoadmapId: undefined })); });
it("author deletes own post", async () => { mount("/community/posts/p"); fireEvent.click(await screen.findByRole("button",{name:"Delete post"})); fireEvent.click(screen.getByText("Confirm delete")); await waitFor(() => expect(CommunityService.deletePost).toHaveBeenCalledWith("p")); });
it("failed reply preserves draft", async () => { vi.mocked(CommunityService.createReply).mockRejectedValue(new Error("failed")); mount("/community/posts/p"); await screen.findByText("Post reply"); fireEvent.change(screen.getByLabelText("Your reply"), { target: { value: "Keep draft" } }); fireEvent.click(screen.getByText("Post reply")); await screen.findByRole("alert"); expect((screen.getByLabelText("Your reply") as HTMLTextAreaElement).value).toBe("Keep draft"); });

it("page omits unchanged private source on edit",async()=>{
 vi.mocked(CommunityService.post).mockResolvedValue({code:1000,result:{...post,source:{roadmapId:"private",status:"UNAVAILABLE"}}});
 mount("/community/posts/p");fireEvent.click(await screen.findByRole("button",{name:"Edit post"}));fireEvent.click(screen.getByRole("button", {name:"Post"}));
 await waitFor(()=>expect(CommunityService.editPost).toHaveBeenCalledWith("p",{title:"Question",body:"<p>Body</p>",bodyFormat:"HTML"}));
 expect(Object.hasOwn(vi.mocked(CommunityService.editPost).mock.calls[0][1],"sourceRoadmapId")).toBe(false);
});
it("page sends empty string when author removes source",async()=>{
 vi.mocked(CommunityService.post).mockResolvedValue({code:1000,result:{...post,source:{roadmapId:"private",status:"UNAVAILABLE"}}});
 mount("/community/posts/p");fireEvent.click(await screen.findByRole("button",{name:"Edit post"}));fireEvent.click(screen.getByRole("button",{name:"Remove source"}));fireEvent.click(screen.getByRole("button", {name:"Post"}));
 await waitFor(()=>expect(CommunityService.editPost).toHaveBeenCalledWith("p",{title:"Question",body:"<p>Body</p>",bodyFormat:"HTML",sourceRoadmapId:""}));
});

it("R6 breadcrumb, two columns, shared entries, global numbering and reply focus",async()=>{
 const reply={id:"r",postId:"p",authorId:"s",authorName:"Student",body:"Answer",createdAt:"",updatedAt:"",mine:true};
 vi.mocked(CommunityService.post).mockResolvedValue({code:1000,result:{...post,topicName:"Science"}});
 vi.mocked(CommunityService.replies).mockImplementation(async(_id,page)=>({code:1000,result:{data:[reply],currentPage:page??1,totalPages:2,pageSize:20,totalElements:21}}));
 const {container}=mount("/community/posts/p");await screen.findByRole("article",{name:"Original post"});
 expect(container.querySelector(".community-detail-columns")).toBeTruthy();const crumb=screen.getByRole("navigation",{name:"Breadcrumb"});expect(within(crumb).getByRole("link",{name:"Science"}).getAttribute("href")).toBe("/community/topics/t");
 expect(screen.getByText("#1")).toBeTruthy();expect(screen.getAllByText("Author")).toHaveLength(2);
 fireEvent.click(within(screen.getByRole("navigation",{name:"Reply pagination"})).getByRole("button",{name:"Next"}));await screen.findByText("#22");
 fireEvent.click(screen.getByRole("button",{name:"Write a reply"}));expect(document.activeElement).toBe(screen.getByLabelText("Your reply"));fireEvent.change(screen.getByLabelText("Your reply"),{target:{value:"Hi"}});expect(screen.getByText("2/5000")).toBeTruthy();
});
it("R6 more topic excludes current, caps four and uses real topic feed",async()=>{
 vi.mocked(CommunityService.feed).mockResolvedValue({code:1000,result:{data:[post,...Array.from({length:5},(_,i)=>({...post,id:"other"+i,title:"Related "+i}))],currentPage:1,pageSize:5,totalPages:1,totalElements:6}});
 mount("/community/posts/p");await screen.findByText("Related 0");const more=screen.getByRole("region",{name:"More in this topic"});expect(within(more).getAllByRole("link")).toHaveLength(4);expect(within(more).queryByText("Question")).toBeNull();expect(CommunityService.feed).toHaveBeenCalledWith({topicId:"t",sort:"recent",page:1,size:5});
});
it("R6 sidebar failure retries independently, then shows empty; Updated is conditional",async()=>{
 vi.mocked(CommunityService.feed).mockRejectedValueOnce(Error("offline"));vi.mocked(CommunityService.post).mockResolvedValue({code:1000,result:{...post,createdAt:"2026-11-07T08:00:00",updatedAt:"2026-11-07T09:00:00"}});
 mount("/community/posts/p");await screen.findByText("Could not load more posts.");expect(screen.getByRole("heading",{name:"Question"})).toBeTruthy();expect(screen.getByText("Updated")).toBeTruthy();fireEvent.click(within(screen.getByRole("region",{name:"More in this topic"})).getByRole("button",{name:"Retry"}));await screen.findByText("No more posts in this topic.");
});
it("R6 sidebar loading does not hide main post and identical timestamps omit Updated",async()=>{
 vi.mocked(CommunityService.feed).mockImplementationOnce(()=>new Promise(()=>{}));vi.mocked(CommunityService.post).mockResolvedValue({code:1000,result:{...post,createdAt:"2026-11-07T08:00:00",updatedAt:"2026-11-07T08:00:00Z",source:{roadmapId:"r",status:"AVAILABLE",name:"Real roadmap",description:"Real description"}}});mount("/community/posts/p");await screen.findByRole("heading",{name:"Question"});expect(screen.getByText("Loading more posts...")).toBeTruthy();expect(screen.queryByText("Updated")).toBeNull();expect(screen.getByText("Real description")).toBeTruthy();expect(screen.getByRole("link",{name:"View roadmap"}).getAttribute("href")).toBe("/community/r");
});
