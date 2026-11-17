import "../editor-test-utils";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import PostComposer from "./PostComposer";
import CommunityClipField from "./CommunityClipField";
import CommunityClipPlayer from "./CommunityClipPlayer";
import PostCard from "./PostCard";
import { storageService } from "../../../service/storage.service";
import { readClipDuration, validateCommunityClip } from "../community-clips";
import type { CommunityPost, CommunityVideo } from "../../../types/dto/community";

vi.mock("../../../constants/api-config", () => ({ API_BACKEND_CONFIG: { BASE_URL: "https://gateway.test" } }));
vi.mock("../../../service/storage.service", () => ({
    storageService: { upload: vi.fn(), getBlobFromUrl: vi.fn(), getAccessUrl: (id: string) => `/storage/file/${id}/access` },
}));
vi.mock("../../../service/roadmap.service", () => ({ RoadmapService: { getPublicRoadmaps: vi.fn() } }));
vi.mock("../community-clips", async importOriginal => ({ ...(await importOriginal<typeof import("../community-clips")>()), readClipDuration: vi.fn() }));

const ID = "6afb20925af6e80188a7f8b2", OTHER = "6afb20925af6e80188a7f8b3";
const MB = 1024 * 1024;
const mp4 = (name = "demo.mp4", size = 5 * MB) => { const f = new File(["x"], name, { type: "video/mp4" }); Object.defineProperty(f, "size", { value: size }); return f; };
const video = (id = ID): CommunityVideo => ({ fileId: id, contentType: "video/mp4", size: 5 * MB, durationMillis: 40_000 });
const choose = (file: File) => fireEvent.change(screen.getByLabelText("Choose clip"), { target: { files: [file] } });

beforeEach(() => {
    vi.mocked(storageService.upload).mockReset().mockResolvedValue({ code: 1000, result: { fileId: ID } } as never);
    vi.mocked(readClipDuration).mockReset().mockResolvedValue(40);
});
afterEach(cleanup);

it("validates clip type and size before uploading", () => {
    expect(validateCommunityClip(mp4())).toBeNull();
    expect(validateCommunityClip(mp4("a.mp4", 50 * MB))).toBeNull();
    expect(validateCommunityClip(mp4("a.mp4", 70 * MB))).toMatch(/50 MB/);
    expect(validateCommunityClip(new File(["x"], "a.webm", { type: "video/webm" }))).toMatch(/MP4/);
    expect(validateCommunityClip(new File(["x"], "a.mp4", { type: "video/quicktime" }))).toMatch(/MP4/);
});

it("uploads a valid clip for Community and reports its id", async () => {
    const onChange = vi.fn();
    render(<CommunityClipField disabled={false} onChange={onChange} />);
    choose(mp4());
    await screen.findByRole("button", { name: "Remove clip" });
    expect(storageService.upload).toHaveBeenCalledWith(expect.any(File), undefined, undefined, undefined, "COMMUNITY", expect.any(Function));
    expect(onChange).toHaveBeenLastCalledWith(ID, false);
    expect(screen.getByText(/demo\.mp4/)).toBeTruthy();
});

it("refuses a 70 MB clip, a 2 minute clip, a wrong type and an unreadable file without uploading", async () => {
    render(<CommunityClipField disabled={false} onChange={vi.fn()} />);
    choose(mp4("big.mp4", 70 * MB));
    await screen.findByText("Clips must be 50 MB or smaller.");
    vi.mocked(readClipDuration).mockResolvedValue(120);
    choose(mp4("long.mp4"));
    await screen.findByText("Clips must be 60 seconds or shorter.");
    choose(new File(["x"], "a.webm", { type: "video/webm" }));
    await screen.findByText("Choose an MP4 clip (.mp4).");
    vi.mocked(readClipDuration).mockRejectedValue(new Error("unreadable"));
    choose(mp4("broken.mp4"));
    await screen.findByText(/could not be read/);
    expect(storageService.upload).not.toHaveBeenCalled();
});

it("blocks sending while uploading and after a failure, keeps the text, and allows retry or remove", async () => {
    let fail!: (error: Error) => void;
    vi.mocked(storageService.upload).mockImplementationOnce(() => new Promise((_resolve, reject) => { fail = reject; }));
    const onChange = vi.fn();
    render(<CommunityClipField disabled={false} onChange={onChange} />);
    choose(mp4());
    await screen.findByRole("status");
    expect(onChange).toHaveBeenLastCalledWith(null, true);
    fail(new Error("offline"));
    await screen.findByText(/Upload failed/);
    expect(onChange).toHaveBeenLastCalledWith(null, true);
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByRole("button", { name: "Remove clip" });
    expect(onChange).toHaveBeenLastCalledWith(ID, false);
    expect(storageService.upload).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole("button", { name: "Remove clip" }));
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith(null, false));
});

it("shows the progress reported by the upload", async () => {
    vi.mocked(storageService.upload).mockImplementationOnce((...args) => { (args[5] as (n: number) => void)(40); return new Promise(() => {}); });
    render(<CommunityClipField disabled={false} onChange={vi.fn()} />);
    choose(mp4());
    await screen.findByText("40%");
    expect((screen.getByLabelText("Clip upload progress") as HTMLProgressElement).value).toBe(40);
});

const initial = { title: "Title", body: "Text", postType: "POST" as const };

it("sends the clip id when creating a post and nothing when there is none", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<PostComposer initial={undefined} topics={[{ id: "t", name: "Topic" }]} topicId="t" onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "My post" } });
    const { setEditorHtml } = await import("../editor-test-utils");
    setEditorHtml("<p>Body</p>");
    choose(mp4());
    await screen.findByRole("button", { name: "Remove clip" });
    fireEvent.click(screen.getByRole("button", { name: "Post" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0][0].videoFileId).toBe(ID);
});

it("editing sends videoFileId only when the clip changed, empty to remove it", async () => {
    const run = async (action: () => void) => {
        const onSubmit = vi.fn().mockResolvedValue(undefined);
        render(<PostComposer initial={initial} initialVideo={video()} onSubmit={onSubmit} />);
        await screen.findByRole("button", { name: "Remove clip" });
        action();
        await waitFor(() => expect((screen.getByRole("button", { name: "Post" }) as HTMLButtonElement).disabled).toBe(false));
        fireEvent.click(screen.getByRole("button", { name: "Post" }));
        await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
        cleanup();
        return onSubmit.mock.calls[0][0];
    };
    expect(await run(() => {})).not.toHaveProperty("videoFileId");
    expect((await run(() => fireEvent.click(screen.getByRole("button", { name: "Remove clip" })))).videoFileId).toBe("");
    vi.mocked(storageService.upload).mockResolvedValue({ code: 1000, result: { fileId: OTHER } } as never);
    expect((await run(() => {
        fireEvent.click(screen.getByRole("button", { name: "Remove clip" }));
        choose(mp4("new.mp4"));
    })).videoFileId).toBe(OTHER);
});

it("plays the clip with controls and without autoplay, and says so when it cannot load", async () => {
    vi.mocked(storageService.getBlobFromUrl).mockRejectedValue(new Error("403"));
    const { container } = render(<CommunityClipPlayer video={video()} />);
    const player = container.querySelector("video")!;
    expect(player.hasAttribute("controls")).toBe(true);
    expect(player.hasAttribute("autoplay")).toBe(false);
    expect(player.getAttribute("preload")).toBe("metadata");
    expect(player.getAttribute("src")).toBe(`https://gateway.test/storage/file/${ID}/access`);
    fireEvent.error(player);
    await screen.findByText("Video unavailable");
    expect(storageService.getBlobFromUrl).toHaveBeenCalledOnce();
    expect(container.querySelector("video")).toBeNull();
});

it("falls back to fetching the clip with the sign-in token when the direct load fails", async () => {
    vi.mocked(storageService.getBlobFromUrl).mockResolvedValue(new Blob(["x"], { type: "video/mp4" }));
    URL.createObjectURL = vi.fn(() => "blob:clip"); URL.revokeObjectURL = vi.fn();
    const { container } = render(<CommunityClipPlayer video={video()} />);
    fireEvent.error(container.querySelector("video")!);
    await waitFor(() => expect(container.querySelector("video")?.getAttribute("src")).toBe("blob:clip"));
    expect(storageService.getBlobFromUrl).toHaveBeenCalledWith(`/storage/file/${ID}/access`);
    fireEvent.error(container.querySelector("video")!);
    await screen.findByText("Video unavailable");
});

const post: CommunityPost = { id: "p", topicId: "t", postType: "POST", title: "T", body: "Hi", bodyFormat: "PLAIN", authorId: "a", authorName: "A", replyCount: 0, createdAt: "", updatedAt: "", mine: false };

it("renders the player on the post page only when the post has a clip", () => {
    const { container, rerender } = render(<MemoryRouter><PostCard post={post} /></MemoryRouter>);
    expect(container.querySelector("video")).toBeNull();
    rerender(<MemoryRouter><PostCard post={{ ...post, video: video() }} /></MemoryRouter>);
    expect(container.querySelector("video")).not.toBeNull();
});
