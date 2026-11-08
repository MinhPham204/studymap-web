import { setEditorHtml } from "../editor-test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import CommunityFeed from "./CommunityFeed";
import { CommunityService } from "../../../service/community.service";
import type { CommunityPost } from "../../../types/dto/community";
const session = vi.hoisted(() => ({ role: "STUDENT" }));
vi.mock("../../../store/hooks", () => ({ useAppSelector: () => ({ role: session.role }) }));
vi.mock("../../../service/community.service", () => ({ CommunityService: { topics: vi.fn(), feed: vi.fn(), createTopic: vi.fn(), createPost: vi.fn() } }));
const post: CommunityPost = { id: "p", topicId: "t", topicName: "Topic", title: "<strong>Title</strong>", authorName: "<img src=x>", authorId: "u", postType: "QUESTION", body: "BODY MUST NOT RENDER<script>bad()</script>", bodyFormat: "HTML", createdAt: "2026-11-08T10:00:00", updatedAt: "", replyCount: 3, mine: false };
const result = (posts: CommunityPost[] = [post]) => ({ code: 1000, result: { data: posts, currentPage: 1, pageSize: 20, totalPages: 3, totalElements: posts.length } });
beforeEach(() => { vi.resetAllMocks(); session.role = "STUDENT";
    vi.mocked(CommunityService.topics).mockResolvedValue({ code: 1000, result: [{ id: "t", name: "Topic" }] });
    vi.mocked(CommunityService.feed).mockImplementation(async args => result(args?.sort === "replies" ? [{ ...post, id: "popular", title: "Popular" }] : [post]));
});
afterEach(cleanup);
const mount = (topic?: string) => render(<MemoryRouter><CommunityFeed initialTopicId={topic} /></MemoryRouter>);
it("filtered empty results use filter-specific copy", async () => {
    vi.mocked(CommunityService.feed).mockResolvedValue(result([]));mount("t");await screen.findByText("No posts match these filters");
    fireEvent.click(screen.getByRole("button",{name:"All"}));await screen.findByText("No posts yet.");
});
it("caps Most replied at five API rows", async () => {
    vi.mocked(CommunityService.feed).mockImplementation(async args => result(args?.sort === "replies" ? Array.from({ length: 7 }, (_, i) => ({ ...post, id: `top${i}`, title: `Top ${i}` })) : []));
    mount();const sidebar = screen.getByRole("region", { name: "Most replied" });await within(sidebar).findByText("Top 0");
    expect(within(sidebar).getAllByRole("link")).toHaveLength(5);expect(screen.queryByText("Top 5")).toBeNull();
});
it("refreshes feed and global sidebar after posting with existing composer", async () => {
    vi.mocked(CommunityService.createPost).mockResolvedValue({ code: 1000, result: post });
    mount("t");await screen.findByText(post.title);fireEvent.click(screen.getByText("New post"));
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Help" } });setEditorHtml("<p>Question body</p>");
    fireEvent.click(screen.getByRole("button", {name:"Post"}));
    await waitFor(() => expect(vi.mocked(CommunityService.feed).mock.calls.filter(([a]) => a?.sort === "replies")).toHaveLength(2));
    expect(CommunityService.createPost).toHaveBeenCalledWith("t", { title: "Help", body: "<p>Question body</p>", bodyFormat: "HTML", postType: "QUESTION" });
});
it("uses API data, renders only text metadata and one pager", async () => {
    const { container } = mount(); await screen.findByText(post.title);
    expect(container.querySelector("img,script")).toBeNull();expect(screen.queryByText(/BODY MUST/)).toBeNull();
    expect(screen.getAllByRole("navigation", { name: "Post pagination" })).toHaveLength(1);
    expect(screen.getByText("New post")).toBeTruthy();expect(screen.queryByText("New topic")).toBeNull();
    expect(screen.getByRole("button", { name: "Topic" })).toBeTruthy();
});
it("filters real topic/type, pages and resets page while sidebar stays global", async () => {
    mount();await screen.findByText(post.title);fireEvent.click(screen.getByText("Next"));
    await waitFor(() => expect(CommunityService.feed).toHaveBeenCalledWith(expect.objectContaining({ page: 2 })));
    fireEvent.click(screen.getByRole("button", { name: "Topic" }));
    await waitFor(() => expect(CommunityService.feed).toHaveBeenCalledWith(expect.objectContaining({ page: 1, topicId: "t" })));
    fireEvent.change(screen.getByLabelText("Post type"), { target: { value: "QUESTION" } });
    await waitFor(() => expect(CommunityService.feed).toHaveBeenCalledWith(expect.objectContaining({ page: 1, type: "QUESTION" })));
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    await waitFor(() => expect(CommunityService.feed).toHaveBeenLastCalledWith(expect.objectContaining({ topicId: undefined })));
    const popular = vi.mocked(CommunityService.feed).mock.calls.filter(([a]) => a?.sort === "replies");
    expect(popular).toEqual([[{ sort: "replies", page: 1, size: 5 }]]);
});
it("sidebar errors do not replace feed and have independent Retry", async () => {
    vi.mocked(CommunityService.feed).mockImplementation(async args => { if (args?.sort === "replies") throw Error("offline"); return result(); });
    mount(); await screen.findByText(post.title);
    const sidebar = screen.getByRole("region", { name: "Most replied" });await within(sidebar).findByRole("alert");
    fireEvent.click(within(sidebar).getByText("Retry"));
    await waitFor(() => expect(vi.mocked(CommunityService.feed).mock.calls.filter(([a]) => a?.sort === "replies")).toHaveLength(2));
    expect(screen.getByText(post.title)).toBeTruthy();
});
it("feed failure is not empty success and Retry recovers", async () => {
    vi.mocked(CommunityService.feed).mockImplementation(async args => { if (args?.sort !== "replies") throw Error("offline"); return result([]); });
    mount();await screen.findByText("Could not load posts.");expect(screen.queryByText("No posts yet.")).toBeNull();
    vi.mocked(CommunityService.feed).mockResolvedValue(result([]));fireEvent.click(screen.getByText("Retry"));await screen.findByText("No posts yet.");
});
it("ignores stale responses after a filter change", async () => {
    let resolveOld!: (value: ReturnType<typeof result>) => void;
    vi.mocked(CommunityService.feed).mockImplementation(args => args?.sort === "replies" ? Promise.resolve(result([])) : args?.type ? Promise.resolve(result([{ ...post, title: "Filtered" }])) : new Promise(resolve => { resolveOld = resolve; }));
    mount();await screen.findByRole("button", { name: "Topic" });expect(screen.getByText("Loading posts...")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Post type"), { target: { value: "POST" } });await screen.findByText("Filtered");
    resolveOld(result([{ ...post, title: "Stale" }]));await waitFor(() => expect(screen.queryByText("Stale")).toBeNull());
    expect(screen.getByText("Filtered")).toBeTruthy();
});
it("shows empty states and hides private source metadata", async () => {
    vi.mocked(CommunityService.feed).mockImplementation(async args => result(args?.sort === "replies" ? [] : [{ ...post, source: { roadmapId: "private", status: "UNAVAILABLE", name: "Secret" } }]));
    mount();await screen.findByText("Source unavailable");expect(screen.queryByText("Secret")).toBeNull();expect(await screen.findByText("No replies yet.")).toBeTruthy();
});
it("teacher creates topic with actual API, keeping failure draft", async () => {
    session.role = "TEACHER";vi.mocked(CommunityService.createTopic).mockRejectedValueOnce(Error("offline")).mockResolvedValue({ code: 1000, result: { id: "new", name: "New topic name" } });
    mount();fireEvent.click(screen.getByText("New topic"));fireEvent.change(screen.getByLabelText("Topic name"), { target: { value: "New topic name" } });fireEvent.click(screen.getByText("Create topic"));
    await screen.findByText("Could not create topic.");expect((screen.getByLabelText("Topic name") as HTMLInputElement).value).toBe("New topic name");
    fireEvent.click(screen.getByText("Create topic"));await screen.findByRole("button", { name: "New topic name" });
});
it("topic loading error has Retry and guidelines have no fake link", async () => {
    vi.mocked(CommunityService.topics).mockRejectedValueOnce(Error("offline")).mockResolvedValue({ code: 1000, result: [] });mount();await screen.findByText("Could not load topics.");
    expect(screen.queryByText("No topics yet.")).toBeNull();fireEvent.click(screen.getByText("Retry"));await screen.findByText("No topics yet.");
    expect(screen.getByText("Discussion guidelines")).toBeTruthy();expect(screen.queryByText(/View guidelines|Xem quy/)).toBeNull();
});

it.each([
 [1,1,[1]], [1,5,[1,2,3,4,5]], [1,20,[1,2,3,4,5,20]], [10,20,[1,9,10,11,20]], [20,20,[1,16,17,18,19,20]],
])("R8 numbered pagination current %s total %s",async(current,total,expected)=>{
 vi.mocked(CommunityService.feed).mockImplementation(async args=>args?.sort==="replies"?result([]):({code:1000,result:{data:[post],currentPage:current,pageSize:20,totalPages:total,totalElements:total*20-3}}));
 mount();await screen.findByText(post.title);expect(screen.getByText("Showing "+((current-1)*20+1)+"–"+Math.min(current*20,total*20-3)+" of "+(total*20-3)+" discussions")).toBeTruthy();
 if(total===1){expect(screen.queryByRole("navigation",{name:"Post pagination"})).toBeNull();return;}
 const pager=screen.getByRole("navigation",{name:"Post pagination"});expect(within(pager).getAllByRole("button").map(b=>b.textContent)).toEqual(["Previous",...expected.map(String),"Next"]);
 expect(within(pager).getByRole("button",{name:"Page "+current}).getAttribute("aria-current")).toBe("page");
 expect((within(pager).getByRole("button",{name:"Previous"}) as HTMLButtonElement).disabled).toBe(current===1);expect((within(pager).getByRole("button",{name:"Next"}) as HTMLButtonElement).disabled).toBe(current===total);
 expect(within(pager).queryAllByText("…")).toHaveLength(total<=7?0:current===10?2:1);
});
it("R8 number button requests chosen page and filter resets to one",async()=>{
 vi.mocked(CommunityService.feed).mockImplementation(async args=>args?.sort==="replies"?result([]):({code:1000,result:{data:[post],currentPage:args?.page??1,pageSize:20,totalPages:20,totalElements:400}}));
 mount();await screen.findByText(post.title);fireEvent.click(screen.getByRole("button",{name:"Page 20"}));await screen.findByText("Showing 381–400 of 400 discussions");expect(CommunityService.feed).toHaveBeenLastCalledWith(expect.objectContaining({page:20}));fireEvent.click(screen.getByRole("button",{name:"Topic"}));await screen.findByText("Showing 1–20 of 400 discussions");expect(screen.getByRole("button",{name:"All"}).getAttribute("aria-pressed")).toBe("false");
});
it("R8 compact toolbar, ranking, guidelines and empty count contain only real content",async()=>{
 vi.mocked(CommunityService.feed).mockImplementation(async args=>args?.sort==="replies"?result([{...post,title:"Ranked",replyCount:1}]):({code:1000,result:{data:[],currentPage:1,pageSize:20,totalPages:0,totalElements:0}}));
 const {container}=mount();await screen.findByText("Showing 0–0 of 0 discussions");expect(screen.queryByRole("heading",{name:"Discussions"})).toBeNull();expect(screen.queryByRole("searchbox")).toBeNull();expect(container.querySelector(".community-filters")?.contains(screen.getByRole("button",{name:"New post"}))).toBe(true);expect(screen.getByLabelText("Rank 1")).toBeTruthy();expect(screen.getByText("1 Reply")).toBeTruthy();expect(within(screen.getByRole("region",{name:"Discussion guidelines"})).getAllByRole("listitem")).toHaveLength(3);
});
