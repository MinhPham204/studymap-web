import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import CommunityFeed from "./CommunityFeed";
import { CommunityService } from "../../../service/community.service";
import type { CommunityPost } from "../../../types/dto/community";

vi.mock("../../../store/hooks", () => ({ useAppSelector: () => ({ role: "STUDENT" }) }));
vi.mock("../../../service/community.service", () => ({ CommunityService: {
    topics: vi.fn(), feed: vi.fn(), createTopic: vi.fn(), createPost: vi.fn(), myPosts: vi.fn(),
} }));

const post = (id: string, title: string): CommunityPost => ({ id, topicId: "t", topicName: "Topic", title, body: "Body", authorId: "u", authorName: "Mai",
    postType: "POST", createdAt: new Date().toISOString(), updatedAt: "", replyCount: 0, mine: false });
const page = (data: CommunityPost[], totalPages = 1, currentPage = 1) => ({ code: 1000, result: { data, currentPage, pageSize: 20, totalPages, totalElements: data.length } });
function Where() { const l = useLocation(); return <output data-testid="loc">{l.search}</output>; }
const mount = (path = "/community?tab=discussions") => render(<MemoryRouter initialEntries={[path]}><CommunityFeed /><Where /></MemoryRouter>);
const feedCalls = () => vi.mocked(CommunityService.feed).mock.calls.map(c => c[0] as Record<string, unknown>);
const lastListCall = () => feedCalls().filter(c => c?.size !== 1).at(-1);
const box = () => screen.getByRole("searchbox", { name: "Search posts" }) as HTMLInputElement;
const type = (value: string) => fireEvent.change(box(), { target: { value } });

beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(CommunityService.topics).mockResolvedValue({ code: 1000, result: [{ id: "t", name: "Topic" }] });
    vi.mocked(CommunityService.myPosts).mockResolvedValue(page([]) as never);
    vi.mocked(CommunityService.feed).mockImplementation(async args => (args?.q ? page([post("a", "Found one")]) : page([post("x", "Everything")])) as never);
});
afterEach(cleanup);

it("searches 300ms after typing, goes to page one, keeps the tab and writes q to the URL", async () => {
    mount();
    await screen.findByText("Everything");
    type("lap trinh");
    expect(feedCalls().some(c => c?.q)).toBe(false); // nothing is sent before the pause
    await screen.findByText("Found one");
    expect(lastListCall()).toMatchObject({ q: "lap trinh", page: 1 });
    await waitFor(() => expect(screen.getByTestId("loc").textContent).toContain("q=lap+trinh"));
    expect(screen.getByTestId("loc").textContent).toContain("tab=discussions");
});
it("does not search for a single character and says why", async () => {
    mount();
    await screen.findByText("Everything");
    type("j");
    expect(await screen.findByText("Type at least 2 characters to search.")).toBeTruthy();
    await new Promise(r => setTimeout(r, 450));
    expect(feedCalls().some(c => c?.q)).toBe(false);
});
it("starts from q in the URL", async () => {
    mount("/community?tab=discussions&q=java");
    await screen.findByText("Found one");
    expect(box().value).toBe("java");
    expect(feedCalls().find(c => c?.size !== 1)).toMatchObject({ q: "java" });
});
it("a new search leaves a later page and returns to page one", async () => {
    vi.mocked(CommunityService.feed).mockImplementation(async args => (args?.q ? page([post("a", "Found one")]) : page([post("x", "Everything")], 3, args?.page ?? 1)) as never);
    mount();
    await screen.findByText("Everything");
    fireEvent.click(await screen.findByRole("button", { name: "Page 2" }));
    await waitFor(() => expect(lastListCall()).toMatchObject({ page: 2 }));
    type("java");
    await waitFor(() => expect(lastListCall()).toMatchObject({ q: "java", page: 1 }));
});
it("clearing the text removes q from the URL and restores the full feed", async () => {
    mount("/community?tab=discussions&q=java");
    await screen.findByText("Found one");
    fireEvent.click(screen.getByRole("button", { name: "Clear search text" }));
    await screen.findByText("Everything");
    await waitFor(() => expect(screen.getByTestId("loc").textContent).toBe("?tab=discussions"));
    expect(lastListCall()?.q).toBeUndefined();
});
it("shows a search-specific empty state with a way back", async () => {
    vi.mocked(CommunityService.feed).mockImplementation(async args => (args?.q ? page([]) : page([post("x", "Everything")])) as never);
    mount("/community?tab=discussions&q=nothing");
    await screen.findByText(/No posts match your search/);
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    await screen.findByText("Everything");
});
it("a failed search is an error with Retry, not an empty result", async () => {
    let fail = true;
    vi.mocked(CommunityService.feed).mockImplementation(async args => {
        if (args?.q && fail) throw new Error("offline");
        return (args?.q ? page([post("a", "Found one")]) : page([post("x", "Everything")])) as never;
    });
    mount();
    await screen.findByText("Everything");
    type("java");
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Could not load posts.");
    expect(screen.queryByText(/No posts match your search/)).toBeNull();
    fail = false;
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByText("Found one");
});
it("ignores a slow response for an older search", async () => {
    let releaseFirst: (value: unknown) => void = () => {};
    vi.mocked(CommunityService.feed).mockImplementation(args => {
        if (args?.q === "first") return new Promise(resolve => { releaseFirst = resolve; }) as never;
        return Promise.resolve((args?.q ? page([post("b", "Second result")]) : page([post("x", "Everything")])) as never);
    });
    mount();
    await screen.findByText("Everything");
    type("first");
    await waitFor(() => expect(feedCalls().some(c => c?.q === "first")).toBe(true));
    type("second");
    await screen.findByText("Second result");
    releaseFirst(page([post("a", "Stale first result")]));
    await new Promise(r => setTimeout(r, 50));
    expect(screen.queryByText("Stale first result")).toBeNull();
    expect(screen.getByText("Second result")).toBeTruthy();
});
it("the header statistic call never carries the search", async () => {
    mount("/community?tab=discussions&q=java");
    await screen.findByText("Found one");
    const stat = feedCalls().filter(c => c?.size === 1);
    expect(stat.length).toBeGreaterThan(0);
    expect(stat.every(c => c?.q === undefined)).toBe(true);
});
