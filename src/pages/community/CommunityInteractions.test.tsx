import { setEditorHtml } from "../../features/community/editor-test-utils";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import CommunityPostPage from "./CommunityPostPage";
import CommunityFeed from "../../features/community/components/CommunityFeed";
import ShareMenu from "../../features/community/components/ShareMenu";
import { communityShareTargets } from "../../features/community/community-ui";
import { CommunityService } from "../../service/community.service";
import type { CommunityPost, CommunityReply } from "../../types/dto/community";

const session = vi.hoisted(() => ({ authenticated: true }));
vi.mock("../../store/hooks", () => ({ useAppSelector: () => ({ role: "STUDENT" }) }));
vi.mock("../../lib/keycloak-provider", () => ({ useKeycloak: () => ({ keycloak: session }) }));
vi.mock("../../service/roadmap.service", () => ({ RoadmapService: { getPublicRoadmaps: vi.fn() } }));
vi.mock("../../service/community.service", () => ({ CommunityService: {
    topics: vi.fn(), feed: vi.fn(), post: vi.fn(), replies: vi.fn(), createReply: vi.fn(), editPost: vi.fn(), deletePost: vi.fn(), editReply: vi.fn(), deleteReply: vi.fn(),
    myPosts: vi.fn(), likePost: vi.fn(), unlikePost: vi.fn(), likeReply: vi.fn(), unlikeReply: vi.fn(), acceptReply: vi.fn(), unacceptReply: vi.fn(), reportPost: vi.fn(), reportReply: vi.fn(),
} }));
const page = <T,>(data: T[]) => ({ code: 1000, result: { data, currentPage: 1, pageSize: 20, totalPages: 1, totalElements: data.length } });
const base: CommunityPost = { id: "p", topicId: "t", topicName: "Topic", postType: "QUESTION", title: "Question", body: "Body", authorId: "s", authorName: "Student", mine: false, replyCount: 1, createdAt: "", updatedAt: "", moderationStatus: "APPROVED", likeCount: 2, likedByMe: false };
const reply = (over: Partial<CommunityReply> = {}): CommunityReply => ({ id: "r1", postId: "p", authorId: "o", authorName: "Other", body: "Answer", createdAt: "", updatedAt: "", mine: false, likeCount: 0, likedByMe: false, ...over });
const mountPost = () => render(<MemoryRouter initialEntries={["/community/posts/p"]}><Routes><Route path="/community/posts/:postId" element={<CommunityPostPage />} /></Routes></MemoryRouter>);
const load = (post: Partial<CommunityPost> = {}, replies: CommunityReply[] = [reply()]) => {
    vi.mocked(CommunityService.post).mockResolvedValue({ code: 1000, result: { ...base, ...post } });
    vi.mocked(CommunityService.replies).mockResolvedValue(page(replies) as never);
};
beforeEach(() => {
    vi.resetAllMocks(); session.authenticated = true;
    vi.mocked(CommunityService.myPosts).mockResolvedValue(page([]) as never);
    vi.mocked(CommunityService.topics).mockResolvedValue({ code: 1000, result: [{ id: "t", name: "Topic" }] });
    vi.mocked(CommunityService.feed).mockResolvedValue(page([]) as never);
});
afterEach(cleanup);

// 6.2 Like
it("post like is optimistic and reverts with an alert when the API fails", async () => {
    load(); vi.mocked(CommunityService.likePost).mockRejectedValue(new Error("offline"));
    mountPost(); const like = await screen.findByRole("button", { name: "Like post" });
    fireEvent.click(like);
    await screen.findByText("Could not update like.");
    expect(screen.getByRole("button", { name: "Like post" }).getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByRole("button", { name: "Like post" }).textContent).toContain("2");
});
it("post like uses the API result and unlike calls DELETE", async () => {
    load(); vi.mocked(CommunityService.likePost).mockResolvedValue({ code: 1000, result: { likeCount: 3, likedByMe: true } });
    vi.mocked(CommunityService.unlikePost).mockResolvedValue({ code: 1000, result: { likeCount: 2, likedByMe: false } });
    mountPost(); fireEvent.click(await screen.findByRole("button", { name: "Like post" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Unlike post" }).textContent).toContain("3"));
    fireEvent.click(screen.getByRole("button", { name: "Unlike post" }));
    await waitFor(() => expect(CommunityService.unlikePost).toHaveBeenCalledWith("p"));
});
it("guests see like counts but no like, report or accept buttons", async () => {
    session.authenticated = false; load({}, [reply({ likeCount: 4 })]); mountPost();
    await screen.findByRole("heading", { name: "Question", level: 1 });
    expect(screen.queryByRole("button", { name: /^(Like|Unlike)/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Report/ })).toBeNull();
    expect(screen.getByLabelText("4 likes")).toBeTruthy();
});
it("reply like calls the reply endpoint", async () => {
    load(); vi.mocked(CommunityService.likeReply).mockResolvedValue({ code: 1000, result: { likeCount: 1, likedByMe: true } });
    mountPost(); fireEvent.click(await screen.findByRole("button", { name: "Like reply" }));
    await waitFor(() => expect(CommunityService.likeReply).toHaveBeenCalledWith("r1"));
});

// 6.3 Share
it("Share builds encoded URLs for each network and never leaks tracking params", () => {
    const targets = communityShareTargets("https://app.test/community/posts/p?x=1&y=2", "Hi & bye");
    expect(targets.map(t => t.name)).toEqual(["Facebook", "X", "LinkedIn"]);
    expect(targets[0].href).toBe("https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent("https://app.test/community/posts/p?x=1&y=2"));
    expect(targets[1].href).toContain("&text=" + encodeURIComponent("Hi & bye"));
});
it("Copy link reports success, and falls back to a selected read-only field when the clipboard is blocked", async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText: write }, configurable: true });
    render(<ShareMenu postId="p 1" title="T" />);
    fireEvent.click(screen.getByRole("button", { name: /Share/ })); fireEvent.click(screen.getByRole("menuitem", { name: "Copy link" }));
    await screen.findByText("Link copied"); expect(write).toHaveBeenCalledWith(`${window.location.origin}/community/posts/p%201`);
    for (const link of screen.getAllByRole("menuitem").filter(n => n.tagName === "A")) expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    write.mockRejectedValue(new Error("blocked"));
    fireEvent.click(screen.getByRole("menuitem", { name: "Copy link" }));
    const field = await screen.findByLabelText("Copy this link") as HTMLInputElement;
    expect(field.readOnly).toBe(true); expect(field.value).toContain("/community/posts/p%201");
});
it("hidden posts show no Share menu", async () => {
    load({ mine: true, hidden: true }); mountPost();
    await screen.findByText(/A moderator hid this post/); expect(screen.queryByRole("button", { name: /Share/ })).toBeNull();
});

// 6.4 Reply with quote / formatting
it("Reply adds a removable quote and the payload carries quotedReplyId and sanitized HTML", async () => {
    load(); vi.mocked(CommunityService.createReply).mockResolvedValue({ code: 1000 });
    mountPost(); fireEvent.click(await screen.findByRole("button", { name: "Reply to this reply" }));
    expect(screen.getByRole("button", { name: "Remove quote" })).toBeTruthy();
    setEditorHtml("<p>Thanks <strong>a lot</strong></p><img src=x onerror=alert(1)><script>bad()</script>", "Your reply");
    fireEvent.click(screen.getByRole("button", { name: /Post reply/ }));
    await waitFor(() => expect(CommunityService.createReply).toHaveBeenCalledTimes(1));
    const [id, payload] = vi.mocked(CommunityService.createReply).mock.calls[0] as unknown as [string, { body: string; bodyFormat: string; quotedReplyId: string }];
    expect(id).toBe("p"); expect(payload.quotedReplyId).toBe("r1"); expect(payload.bodyFormat).toBe("HTML");
    expect(payload.body).toContain("<strong>a lot</strong>"); expect(payload.body).not.toMatch(/img|script|onerror/);
});
it("removing the quote omits quotedReplyId", async () => {
    load(); vi.mocked(CommunityService.createReply).mockResolvedValue({ code: 1000 });
    mountPost(); fireEvent.click(await screen.findByRole("button", { name: "Reply to this reply" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove quote" }));
    setEditorHtml("<p>Hi</p>", "Your reply"); fireEvent.click(screen.getByRole("button", { name: /Post reply/ }));
    await waitFor(() => expect(CommunityService.createReply).toHaveBeenCalledWith("p", { body: "<p>Hi</p>", bodyFormat: "HTML" }));
});
it("renders reply quotes, the removed-original state, malicious HTML safely and legacy PLAIN text verbatim", async () => {
    load({}, [
        reply({ id: "a", body: "<p>Hello</p><img src=x><script>bad()</script>", bodyFormat: "HTML", quote: { replyId: "q", authorName: "Quoted Person", excerpt: "quoted text", available: true } }),
        reply({ id: "b", body: "<b>legacy</b>", quote: { replyId: "gone", available: false } }),
    ]);
    const { container } = mountPost(); await screen.findByText("Hello");
    expect(screen.getByText("Quoted Person")).toBeTruthy(); expect(screen.getByText("quoted text")).toBeTruthy();
    expect(screen.getByText("The original reply was removed.")).toBeTruthy();
    expect(screen.getByText("<b>legacy</b>")).toBeTruthy();
    expect(container.querySelector("script")).toBeNull(); expect(container.querySelector(".community-reply img")).toBeNull();
});

// 6.5 Sort / accept / Teacher
it("changing the reply sort calls the API with that sort and returns to page one", async () => {
    load(); mountPost(); await screen.findByText("Answer");
    fireEvent.change(screen.getByLabelText("Sort replies"), { target: { value: "liked" } });
    await waitFor(() => expect(CommunityService.replies).toHaveBeenLastCalledWith("p", 1, 20, "liked"));
});
it("only the question author gets Accept and the accepted answer is shown first", async () => {
    load({ mine: false }); const view = mountPost(); await screen.findByText("Answer");
    expect(screen.queryByRole("button", { name: /Accept answer/ })).toBeNull(); view.unmount();
    load({ mine: true, acceptedReplyId: "r1", solved: true, acceptedReply: reply() }); vi.mocked(CommunityService.unacceptReply).mockResolvedValue({ code: 1000 } as never);
    mountPost(); const accepted = await screen.findByRole("region", { name: "Accepted answer" });
    expect(within(accepted).getByText("Answer")).toBeTruthy(); expect(screen.getByText("Solved")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Unaccept answer" }));
    await waitFor(() => expect(CommunityService.unacceptReply).toHaveBeenCalledWith("p"));
});
it("accept calls the API for the chosen reply", async () => {
    load({ mine: true }); vi.mocked(CommunityService.acceptReply).mockResolvedValue({ code: 1000 } as never);
    mountPost(); fireEvent.click(await screen.findByRole("button", { name: "Accept answer" }));
    await waitFor(() => expect(CommunityService.acceptReply).toHaveBeenCalledWith("p", "r1"));
});
it("shows the Teacher label only for teacher authors", async () => {
    load({ authorRole: "TEACHER" }, [reply({ authorRole: "TEACHER" }), reply({ id: "r2", authorRole: "STUDENT" })]);
    mountPost(); await screen.findAllByText("Teacher"); expect(screen.getAllByText("Teacher")).toHaveLength(2);
});

// 6.6 Report
it("report dialog requires a note for Other and handles success, 409 and 429", async () => {
    load(); mountPost(); fireEvent.click(await screen.findByRole("button", { name: "Report post" }));
    const send = screen.getByRole("button", { name: "Send report" }) as HTMLButtonElement; expect(send.disabled).toBe(true);
    fireEvent.click(screen.getByLabelText("Other")); expect(send.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/^Note/), { target: { value: "details" } }); expect(send.disabled).toBe(false);
    vi.mocked(CommunityService.reportPost).mockRejectedValueOnce({ response: { status: 409 } }).mockRejectedValueOnce({ response: { status: 429 } }).mockResolvedValueOnce({ code: 1000 });
    fireEvent.click(send); await screen.findByText("You already reported this.");
    fireEvent.click(send); await screen.findByText(/Too many reports/);
    fireEvent.click(send); await screen.findByText(/report was sent/);
    expect(CommunityService.reportPost).toHaveBeenCalledWith("p", { reason: "OTHER", note: "details" });
});
it("own content has no Report button and a moderator-removed reply shows a placeholder", async () => {
    load({ mine: true }, [reply({ id: "x", mine: true }), reply({ id: "h", hidden: true, body: "", authorName: "" })]);
    mountPost(); await screen.findByText("Removed by a moderator");
    expect(screen.queryByRole("button", { name: /Report/ })).toBeNull();
});

// 6.7 Moderation states
it.each([
    ["PENDING", /Waiting for review/], ["REJECTED", /Rejected: Off topic/],
])("author sees the %s banner, no action bar and no reply box", async (status, text) => {
    load({ mine: true, moderationStatus: status as "PENDING" | "REJECTED", rejectionReason: "Off topic" }); mountPost();
    await screen.findByText(text);
    expect(screen.queryByRole("button", { name: /Like|Share/ })).toBeNull();
    expect(screen.queryByRole("textbox", { name: "Your reply" })).toBeNull();
    expect(screen.getByRole("button", { name: "Edit post" })).toBeTruthy();
});
it("shows pending and rejected revision banners while the approved version stays visible", async () => {
    load({ mine: true, pendingRevision: { title: "New", body: "New body", submittedAt: "x", status: "PENDING" } }); const view = mountPost();
    await screen.findByText(/Your edit is waiting for review/); expect(screen.getByRole("heading", { name: "Question", level: 1 })).toBeTruthy(); view.unmount();
    load({ mine: true, pendingRevision: { title: "New", body: "New body", submittedAt: "x", status: "REJECTED", rejectionReason: "Too short" } }); mountPost();
    await screen.findByText(/Your edit was rejected: Too short/);
});
it("the edit form loads the pending revision for its author", async () => {
    load({ mine: true, pendingRevision: { title: "Revised title", body: "Revised", submittedAt: "x", status: "REJECTED", rejectionReason: "r" } }); mountPost();
    fireEvent.click(await screen.findByRole("button", { name: "Edit post" }));
    expect((screen.getByLabelText("Title") as HTMLInputElement).value).toBe("Revised title");
});
it("a post unavailable to others gives only the generic unavailable state", async () => {
    vi.mocked(CommunityService.post).mockRejectedValue({ response: { status: 404 } }); vi.mocked(CommunityService.replies).mockRejectedValue({ response: { status: 404 } });
    mountPost(); await screen.findByRole("alert"); expect(screen.queryByText("Question")).toBeNull();
});

// 7.1 Feed
const mount = () => render(<MemoryRouter><CommunityFeed /></MemoryRouter>);
it("cards show Solved instead of Needs an answer and a Teacher label", async () => {
    vi.mocked(CommunityService.feed).mockResolvedValue(page([
        { ...base, id: "a", title: "Solved one", replyCount: 0, solved: true, authorRole: "TEACHER" },
        { ...base, id: "b", title: "Open one", replyCount: 0, solved: false, authorName: "Plain" },
    ]) as never);
    mount(); await screen.findByText("Solved one");
    expect(screen.getAllByText("Solved")).toHaveLength(1); expect(screen.getAllByText("Needs an answer")).toHaveLength(1);
    expect(screen.getAllByText("Teacher")).toHaveLength(1);
});
it("Your posts lists pending, rejected and pending-revision posts, and is absent when there are none", async () => {
    vi.mocked(CommunityService.myPosts).mockImplementation(async status => page(
        status === "PENDING" ? [{ ...base, id: "p1", title: "Waiting", moderationStatus: "PENDING" as const }]
            : status === "REJECTED" ? [{ ...base, id: "p2", title: "Bounced", moderationStatus: "REJECTED" as const }]
                : [{ ...base, id: "p3", title: "Edited", pendingRevision: { title: "e", body: "e", submittedAt: "x", status: "PENDING" as const } }, { ...base, id: "p4", title: "Plain approved" }]) as never);
    mount(); const card = await screen.findByRole("region", { name: "Your posts" });
    expect(within(card).getByText("Waiting")).toBeTruthy(); expect(within(card).getByText("Bounced")).toBeTruthy(); expect(within(card).getByText("Edited")).toBeTruthy();
    expect(within(card).queryByText("Plain approved")).toBeNull();
    cleanup(); vi.mocked(CommunityService.myPosts).mockResolvedValue(page([]) as never);
    mount(); await screen.findByText("No posts yet."); expect(screen.queryByRole("region", { name: "Your posts" })).toBeNull();
});
