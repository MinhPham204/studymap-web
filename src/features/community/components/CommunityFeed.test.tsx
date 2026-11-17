import { setEditorHtml } from "../editor-test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import CommunityFeed from "./CommunityFeed";
import { CommunityService } from "../../../service/community.service";
import type { CommunityPost } from "../../../types/dto/community";
const session = vi.hoisted(() => ({ role: "STUDENT" }));
vi.mock("../../../store/hooks", () => ({ useAppSelector: () => ({ role: session.role }) }));
vi.mock("../../../service/community.service", () => ({ CommunityService: { topics: vi.fn(), feed: vi.fn(), createTopic: vi.fn(), createPost: vi.fn(), myPosts: vi.fn() } }));
const post: CommunityPost = { id: "p", topicId: "t", topicName: "Topic", title: "<strong>Title</strong>", authorName: "<img src=x>", authorId: "u", postType: "QUESTION", body: "BODY MUST NOT RENDER<script>bad()</script>", bodyFormat: "HTML", createdAt: "2026-11-08T10:00:00", updatedAt: "", replyCount: 3, mine: false };
const overall = (totalElements: number) => ({ code: 1000, result: { data: [post], currentPage: 1, pageSize: 1, totalPages: totalElements, totalElements } });
const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
const result = (posts: CommunityPost[] = [post]) => ({ code: 1000, result: { data: posts, currentPage: 1, pageSize: 20, totalPages: 3, totalElements: posts.length } });
beforeEach(() => { vi.resetAllMocks(); session.role = "STUDENT"; vi.mocked(CommunityService.myPosts).mockResolvedValue({ code: 1000, result: { data: [], currentPage: 1, pageSize: 5, totalPages: 0, totalElements: 0 } });
    vi.mocked(CommunityService.topics).mockResolvedValue({ code: 1000, result: [{ id: "t", name: "Topic" }] });
    vi.mocked(CommunityService.feed).mockImplementation(async args => args?.size === 1 ? overall(26) : result([post]));
});
afterEach(cleanup);
const mount = (topic?: string) => render(<MemoryRouter><CommunityFeed initialTopicId={topic} /></MemoryRouter>);
it("filtered empty results use filter-specific copy", async () => {
    vi.mocked(CommunityService.feed).mockResolvedValue(result([]));mount("t");await screen.findByText("No posts match these filters");
    fireEvent.click(screen.getByRole("button",{name:"All"}));await screen.findByText("No posts yet.");
});
it("lists every topic in the Study topics sidebar as a link to its topic page", async () => {
    vi.mocked(CommunityService.topics).mockResolvedValue({ code: 1000, result: [{ id: "t", name: "Topic", description: "All about topics" }, { id: "u", name: "Other" }] });
    mount();const sidebar = await screen.findByRole("region", { name: "Study topics" });
    const links = within(sidebar).getAllByRole("link");
    expect(links.map(l => l.getAttribute("href"))).toEqual(["/community/topics/t", "/community/topics/u"]);
    expect(within(sidebar).getByText("All about topics")).toBeTruthy();expect(within(sidebar).getByText("2 topics")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Most replied" })).toBeNull();
});
it("refreshes the feed and the header statistic after posting with the existing composer", async () => {
    vi.mocked(CommunityService.createPost).mockResolvedValue({ code: 1000, result: post });
    mount("t");await screen.findByText(post.title);fireEvent.click(screen.getByText("New post"));
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Help" } });setEditorHtml("<p>Question body</p>");
    fireEvent.click(screen.getByRole("button", {name:"Post"}));
    await waitFor(() => expect(vi.mocked(CommunityService.feed).mock.calls.filter(([a]) => a?.size === 1)).toHaveLength(2));
    expect(CommunityService.createPost).toHaveBeenCalledWith("t", { title: "Help", body: "<p>Question body</p>", bodyFormat: "HTML", postType: "QUESTION" });
});
it("uses API data, renders only text and one pager", async () => {
    const { container } = mount(); await screen.findByText(post.title);
    expect(container.querySelector("img,script")).toBeNull();
    expect(screen.getByText("BODY MUST NOT RENDER")).toBeTruthy();expect(screen.queryByText(/bad\(\)/)).toBeNull();
    expect(screen.getAllByRole("navigation", { name: "Post pagination" })).toHaveLength(1);
    expect(screen.getByText("New post")).toBeTruthy();expect(screen.queryByText("New topic")).toBeNull();
    expect(screen.getByRole("button", { name: "Topic" })).toBeTruthy();
});
it("filters real topic/type, pages and resets page while the header statistic stays global", async () => {
    mount();await screen.findByText(post.title);fireEvent.click(screen.getByText("Next"));
    await waitFor(() => expect(CommunityService.feed).toHaveBeenCalledWith(expect.objectContaining({ page: 2 })));
    fireEvent.click(screen.getByRole("button", { name: "Topic" }));
    await waitFor(() => expect(CommunityService.feed).toHaveBeenCalledWith(expect.objectContaining({ page: 1, topicId: "t" })));
    fireEvent.click(screen.getByRole("button", { name: "Questions" }));
    await waitFor(() => expect(CommunityService.feed).toHaveBeenCalledWith(expect.objectContaining({ page: 1, type: "QUESTION" })));
    expect(screen.getByRole("button", { name: "Questions" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "All types" }).getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    await waitFor(() => expect(CommunityService.feed).toHaveBeenLastCalledWith(expect.objectContaining({ topicId: undefined })));
    const statistic = vi.mocked(CommunityService.feed).mock.calls.filter(([a]) => a?.size === 1);
    expect(statistic).toEqual([[{ page: 1, size: 1 }]]);
});
it("a failing header statistic does not replace the feed and is simply hidden", async () => {
    vi.mocked(CommunityService.feed).mockImplementation(async args => { if (args?.size === 1) throw Error("offline"); return result(); });
    mount(undefined);await screen.findByText(post.title);
    expect(screen.queryByTestId("community-stats")).toBeNull();expect(screen.queryByRole("alert")).toBeNull();
});
it("feed failure is not empty success and Retry recovers", async () => {
    vi.mocked(CommunityService.feed).mockImplementation(async args => { if (args?.size !== 1) throw Error("offline"); return overall(0); });
    mount();await screen.findByText("Could not load posts.");expect(screen.queryByText("No posts yet.")).toBeNull();
    vi.mocked(CommunityService.feed).mockResolvedValue(result([]));fireEvent.click(screen.getByText("Retry"));await screen.findByText("No posts yet.");
});
it("ignores stale responses after a filter change", async () => {
    let resolveOld!: (value: ReturnType<typeof result>) => void;
    vi.mocked(CommunityService.feed).mockImplementation(args => args?.size === 1 ? Promise.resolve(overall(1)) : args?.type ? Promise.resolve(result([{ ...post, title: "Filtered" }])) : new Promise(resolve => { resolveOld = resolve; }));
    mount();await screen.findByRole("button", { name: "Topic" });expect(screen.getByText("Loading posts...")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Posts" }));await screen.findByText("Filtered");
    resolveOld(result([{ ...post, title: "Stale" }]));await waitFor(() => expect(screen.queryByText("Stale")).toBeNull());
    expect(screen.getByText("Filtered")).toBeTruthy();
});
it("hides private source metadata", async () => {
    vi.mocked(CommunityService.feed).mockImplementation(async args => args?.size === 1 ? overall(1) : result([{ ...post, source: { roadmapId: "private", status: "UNAVAILABLE", name: "Secret" } }]));
    mount();await screen.findByText("Source unavailable");expect(screen.queryByText("Secret")).toBeNull();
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
it("compact toolbar, guidelines and empty count contain only real content", async () => {
    vi.mocked(CommunityService.feed).mockImplementation(async args => args?.size === 1 ? overall(0) : ({code:1000,result:{data:[],currentPage:1,pageSize:20,totalPages:0,totalElements:0}}));
    const {container}=mount();await screen.findByText("Showing 0–0 of 0 discussions");
    expect(screen.getByRole("searchbox",{name:"Search posts"})).toBeTruthy();expect(screen.queryByRole("combobox")).toBeNull();
    expect(container.querySelector(".community-filters")?.contains(screen.getByRole("button",{name:"New post"}))).toBe(true);
    expect(within(screen.getByRole("region",{name:"Discussion guidelines"})).getAllByRole("listitem")).toHaveLength(3);
});

const recent = (patch: Partial<CommunityPost>): CommunityPost => ({ ...post, title: "Plain title", authorName: "Mai", body: "<p>Hello <b>world</b></p>", createdAt: hoursAgo(2), replyCount: 3, ...patch });
const feedOf = (posts: CommunityPost[]) => vi.mocked(CommunityService.feed).mockImplementation(async args => args?.size === 1 ? overall(26) : result(posts));

it("cards show author, relative time, topic tag, type, title, excerpt and reply count", async () => {
    feedOf([recent({})]);mount();const card = (await screen.findByText("Plain title")).closest("article") as HTMLElement;
    expect(within(card).getByText("Mai")).toBeTruthy();expect(within(card).getByText("2 hours ago")).toBeTruthy();
    expect(within(card).getByText("Topic").textContent).toBe("Topic");expect(within(card).getByText("Question")).toBeTruthy();
    expect(within(card).getByText("Hello world")).toBeTruthy();expect(within(card).getByText("3 replies")).toBeTruthy();
    expect(within(card).getByRole("link", { name: "Plain title" }).getAttribute("href")).toBe("/community/posts/p");
    expect(card.textContent).not.toContain("#");
});
it("only an unanswered question is flagged as needing an answer", async () => {
    feedOf([recent({ id: "q0", title: "Unanswered", replyCount: 0 }), recent({ id: "q3", title: "Answered", replyCount: 3 }), recent({ id: "p0", title: "Quiet post", postType: "POST", replyCount: 0 }), recent({ id: "q1", title: "One reply", replyCount: 1 })]);
    mount();await screen.findByText("Unanswered");
    expect(screen.getAllByText("Needs an answer")).toHaveLength(1);
    expect(within(screen.getByText("Unanswered").closest("article") as HTMLElement).getByText("Needs an answer")).toBeTruthy();
    expect(within(screen.getByText("Quiet post").closest("article") as HTMLElement).getByText("0 replies")).toBeTruthy();
    expect(within(screen.getByText("One reply").closest("article") as HTMLElement).getByText("1 reply")).toBeTruthy();
});
it("shows the related roadmap as a link and keeps cards without a source clean", async () => {
    feedOf([recent({ id: "a", title: "With source", source: { roadmapId: "r1", status: "AVAILABLE", name: "Portfolio Web" } }), recent({ id: "b", title: "No source" })]);
    mount();await screen.findByText("With source");
    const link = screen.getByRole("link", { name: "Related roadmap: Portfolio Web" });
    expect(link.getAttribute("href")).toBe("/community/r1");
    expect(within(screen.getByText("No source").closest("article") as HTMLElement).queryByText(/Related roadmap/)).toBeNull();
});
it("excerpt never renders markup or script content from the body", async () => {
    feedOf([recent({ body: '<p>Visible</p><script>evil()</script><img src="x" onerror="evil()">', bodyFormat: "HTML" })]);
    const { container } = mount();await screen.findByText("Visible");
    expect(container.querySelector("script,img")).toBeNull();expect(container.textContent).not.toContain("evil()");
});
it("the header shows the real totals, contributors and one New post button", async () => {
    feedOf([recent({ authorId: "a", authorName: "Mai" }), recent({ id: "x", authorId: "b", authorName: "Nam" }), recent({ id: "y", authorId: "a", authorName: "Mai" })]);
    const { container } = render(<MemoryRouter><CommunityFeed showHeader /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "Community" })).toBeTruthy();
    const stats = await screen.findByTestId("community-stats");
    expect(stats.textContent).toContain("26 discussions in 1 topic");expect(stats.textContent).not.toMatch(/active|online/i);
    expect(container.querySelectorAll(".community-stack-avatar")).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "New post" })).toHaveLength(1);
    expect(container.querySelector(".community-hero")?.contains(screen.getByRole("button", { name: "New post" }))).toBe(true);
});
it("the header is not rendered on a topic page", async () => {
    mount("t");await screen.findByText(post.title);expect(screen.queryByRole("heading", { name: "Community" })).toBeNull();expect(screen.queryByTestId("community-stats")).toBeNull();
});
it("signed-in users get the Ask the community card, visitors do not", async () => {
    mount();await screen.findByText(post.title);
    const ask = screen.getByRole("region", { name: "Ask the community" });fireEvent.click(within(ask).getByRole("button", { name: "Ask a question" }));
    expect(await screen.findByLabelText("Title")).toBeTruthy();
    cleanup();session.role = "GUEST";mount();await screen.findByText(post.title);
    expect(screen.queryByRole("region", { name: "Ask the community" })).toBeNull();expect(screen.queryByText("New post")).toBeNull();
});
it("teacher opens and cancels a create-topic card without a colour picker; students never see it", async () => {
    session.role = "TEACHER";mount();await screen.findByText(post.title);
    expect(screen.queryByRole("heading", { name: "Create new topic" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "New topic" }));
    expect(screen.getByRole("heading", { name: "Create new topic" })).toBeTruthy();expect(screen.getByLabelText("Topic name")).toBeTruthy();expect(screen.getByLabelText("Description")).toBeTruthy();
    expect(screen.queryByText(/accent|colou?r/i)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));expect(screen.queryByRole("heading", { name: "Create new topic" })).toBeNull();
    cleanup();session.role = "STUDENT";mount();await screen.findByText(post.title);expect(screen.queryByRole("button", { name: "New topic" })).toBeNull();
});
it("topic chips carry the topic colour dot and the type filter is a segmented control", async () => {
    const { container } = mount();await screen.findByRole("button", { name: "Topic" });
    expect(container.querySelector(".community-chip .community-dot")).toBeTruthy();
    const group = screen.getByRole("group", { name: "Post type" });
    expect(within(group).getAllByRole("button").map(b => b.textContent)).toEqual(["All types", "Questions", "Posts"]);
});

it("marks a feed card with a clip icon only when the post has a clip", async () => {
    vi.mocked(CommunityService.feed).mockResolvedValue(result([post, { ...post, id: "q", title: "With clip", video: { fileId: "6afb20925af6e80188a7f8b2", contentType: "video/mp4", size: 1, durationMillis: 1000 } }]));
    mount();
    const withClip = (await screen.findByRole("link", { name: "With clip" })).closest("article") as HTMLElement;
    expect(within(withClip).getByText("Has a clip")).toBeTruthy();
    expect(screen.getAllByText("Has a clip")).toHaveLength(1);
});
