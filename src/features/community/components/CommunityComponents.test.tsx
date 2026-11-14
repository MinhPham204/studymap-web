import { setEditorHtml } from "../editor-test-utils";
import { formatCommunityDate } from "../community-display";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MemoryRouter, useLocation } from "react-router-dom";
import PostCard from "./PostCard";
import SourceChip from "./SourceChip";
import PostComposer from "./PostComposer";
import ReplyList from "./ReplyList";
import type { CommunityPost } from "../../../types/dto/community";
vi.mock("../../../service/roadmap.service", () => ({ RoadmapService: { getPublicRoadmaps: vi.fn() } }));
afterEach(cleanup);
function SourceLocation() {return <output>{useLocation().pathname}</output>;}
it("source Link navigates inside the router",()=>{render(<MemoryRouter><SourceChip source={{roadmapId:"r",status:"AVAILABLE",name:"Roadmap"}}/><SourceLocation/></MemoryRouter>);fireEvent.click(screen.getByRole("link",{name:"Roadmap"}));expect(screen.getByText("/community/r")).toBeTruthy();});
it("reply Keep cancels deletion and failed confirmation retains the reply",async()=>{
 const remove=vi.fn().mockRejectedValue(Error("offline"));render(<ReplyList replies={[{id:"r",postId:"p",authorId:"a",authorName:"Author",body:"Still here",mine:true,createdAt:"",updatedAt:""}]} onEdit={vi.fn()} onDelete={remove}/>);
 fireEvent.click(screen.getByRole("button",{name:"Delete reply"}));expect(remove).not.toHaveBeenCalled();fireEvent.click(screen.getByText("Keep"));expect(screen.queryByText("Confirm delete")).toBeNull();
 fireEvent.click(screen.getByRole("button",{name:"Delete reply"}));fireEvent.click(screen.getByText("Confirm delete"));await screen.findByRole("alert");expect(screen.getByText("Still here")).toBeTruthy();
});
it("reply time uses the Community UTC helper: relative text with the exact time as title",()=>{
 const raw="2026-11-07T08:10:51.538";render(<ReplyList replies={[{id:"r",postId:"p",authorId:"a",authorName:"Author",body:"Answer",mine:false,createdAt:raw,updatedAt:raw}]} onEdit={vi.fn()} onDelete={vi.fn()}/>);
 const time=screen.getByTitle(formatCommunityDate(raw));expect(time.tagName).toBe("TIME");expect(time.getAttribute("datetime")).toBe(raw);expect(time.textContent).toMatch(/ago|Yesterday|Just now|\d{4}/);
});
const post: CommunityPost = { id: "p", topicId: "t", postType: "QUESTION", title: "Help", body: "<script>alert(1)</script>", authorId: "s", authorName: "Student", replyCount: 0, createdAt: "", updatedAt: "", mine: false };
it("renders HTML as literal text and hides edit actions for others", () => { const { container } = render(<MemoryRouter><PostCard post={post} onEdit={vi.fn()} onDelete={vi.fn()}/></MemoryRouter>); expect(screen.getByText(post.body)).toBeTruthy(); expect(container.querySelector("script")).toBeNull(); expect(screen.queryByRole("button",{name:"Edit post"})).toBeNull(); });
it("shows author actions", () => { render(<MemoryRouter><PostCard post={{ ...post, mine: true }} onEdit={vi.fn()} onDelete={vi.fn()}/></MemoryRouter>); expect(screen.getByRole("button",{name:"Edit post"})).toBeTruthy(); expect(screen.getByRole("button",{name:"Delete post"})).toBeTruthy(); });
it("never renders unavailable source metadata", () => { render(<SourceChip source={{ roadmapId: "r", status: "UNAVAILABLE", name: "Secret", description: "Private" }}/>); expect(screen.getByText("Source unavailable")).toBeTruthy(); expect(screen.queryByText("Secret")).toBeNull(); expect(screen.queryByText("Private")).toBeNull(); });
it("preserves post draft on failed save", async () => { const save = vi.fn().mockRejectedValue(new Error("failed")); render(<PostComposer topicId="t" topics={[{id:"t",name:"Topic"}]} onSubmit={save}/>); fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Question" } }); setEditorHtml("<p><strong>Body</strong></p>"); fireEvent.click(screen.getByRole("button", {name:"Post"})); await screen.findByRole("alert"); expect(screen.getByRole("textbox",{name:"Content"}).textContent).toBe("Body"); expect(save).toHaveBeenCalledWith({ title: "Question", body: "<p><strong>Body</strong></p>", bodyFormat: "HTML", postType: "QUESTION" }, "t"); });
it("shows reply loading and empty states", () => { const { rerender } = render(<ReplyList replies={[]} loading onEdit={vi.fn()} onDelete={vi.fn()}/>); expect(screen.getByRole("status")).toBeTruthy(); rerender(<ReplyList replies={[]} onEdit={vi.fn()} onDelete={vi.fn()}/>); expect(screen.getByText("No replies yet. Be the first to reply.")).toBeTruthy(); });

it("explicit source removal sends empty string", async () => {
    const submit=vi.fn().mockResolvedValue(undefined);render(<PostComposer initial={{title:"Title",body:"Body",postType:"POST",sourceRoadmapId:"private"}} onSubmit={submit}/>);
    fireEvent.click(screen.getByRole("button",{name:"Remove source"}));fireEvent.click(screen.getByRole("button", {name:"Post"}));await screen.findByRole("button", {name:"Post"});expect(submit).toHaveBeenCalledWith({title:"Title",body:"<p>Body</p>",bodyFormat:"HTML",postType:"POST",sourceRoadmapId:""},undefined);
});
it("unchanged source is omitted from edit payload", async () => {
    const submit=vi.fn().mockResolvedValue(undefined);render(<PostComposer initial={{title:"Title",body:"Body",postType:"POST",sourceRoadmapId:"private"}} onSubmit={submit}/>);
    fireEvent.click(screen.getByRole("button", {name:"Post"}));await screen.findByRole("button", {name:"Post"});expect(submit).toHaveBeenCalledWith({title:"Title",body:"<p>Body</p>",bodyFormat:"HTML",postType:"POST"},undefined);
});

it("banner source shows the roadmap name, description and a View roadmap link; unavailable stays private",()=>{
 const {rerender}=render(<MemoryRouter><SourceChip banner source={{roadmapId:"r",status:"AVAILABLE",name:"Roadmap",description:"About it"}}/></MemoryRouter>);
 expect(screen.getByRole("heading",{name:"Roadmap"})).toBeTruthy();expect(screen.getByText("About it")).toBeTruthy();expect(screen.getByRole("link",{name:/View roadmap/}).getAttribute("href")).toBe("/community/r");
 rerender(<MemoryRouter><SourceChip banner source={{roadmapId:"r",status:"UNAVAILABLE",name:"Secret",description:"Private"}}/></MemoryRouter>);
 expect(screen.getByText("Source unavailable")).toBeTruthy();expect(screen.queryByText("Secret")).toBeNull();expect(screen.queryByText("Private")).toBeNull();
});
it("an original post article carries no byline of its own and a reply card does",()=>{
 const {container}=render(<MemoryRouter><PostCard post={{...post,body:"<p>Hi</p>",bodyFormat:"HTML"}}/><ReplyList replies={[{id:"r",postId:"p",authorId:"s",authorName:"Student",body:"Yes",mine:false,createdAt:"2026-11-07T08:10:51",updatedAt:""}]} postAuthorId="s" onEdit={vi.fn()} onDelete={vi.fn()}/></MemoryRouter>);
 const article=screen.getByRole("article",{name:"Original post"});expect(article.querySelector("time")).toBeNull();expect(article.className).toContain("community-article");
 const reply=screen.getByRole("article",{name:"Reply 1"});expect(reply.querySelector("time")).toBeTruthy();expect(reply.textContent).toContain("Author");expect(container.textContent).not.toMatch(/#\d/);
});
