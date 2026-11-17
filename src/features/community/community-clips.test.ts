import { afterEach, expect, it, vi } from "vitest";
import { clipRejectionMessage, readClipDuration } from "./community-clips";

afterEach(() => { vi.restoreAllMocks(); });

function fakeVideo(duration: number) {
    const video = document.createElement("video");
    // jsdom has no media pipeline: report a duration and fire the event once a source is set.
    Object.defineProperty(video, "duration", { configurable: true, get: () => (video.getAttribute("src") ? duration : NaN) });
    vi.spyOn(video, "load").mockImplementation(() => {});
    Object.defineProperty(video, "src", { configurable: true, set: (value: string) => { video.setAttribute("src", value); queueMicrotask(() => video.onloadedmetadata?.(new Event("loadedmetadata"))); } });
    vi.spyOn(document, "createElement").mockReturnValueOnce(video);
    URL.createObjectURL = vi.fn(() => "blob:clip"); URL.revokeObjectURL = vi.fn();
}

it("reads the duration before the temporary element is torn down", async () => {
    fakeVideo(42.5);
    await expect(readClipDuration(new File(["x"], "a.mp4", { type: "video/mp4" }))).resolves.toBe(42.5);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:clip");
});

it("rejects a file whose duration is not a positive number", async () => {
    fakeVideo(Infinity);
    await expect(readClipDuration(new File(["x"], "a.mp4", { type: "video/mp4" }))).rejects.toThrow("unreadable");
});

it("explains why the server refused a clip and ignores other errors", () => {
    const refused = (message: string) => ({ response: { data: { code: 1057, message } } });
    expect(clipRejectionMessage(refused("The video clip is not valid: TOO_LONG"))).toMatch(/60 seconds/);
    expect(clipRejectionMessage(refused("The video clip is not valid: TOO_LARGE"))).toMatch(/50 MB/);
    expect(clipRejectionMessage(refused("The video clip is not valid: UNSUPPORTED_TYPE"))).toMatch(/MP4/);
    expect(clipRejectionMessage(refused("The video clip is not valid: NOT_OWNER"))).toMatch(/upload it again/);
    expect(clipRejectionMessage(refused("The video clip is not valid: UNREADABLE"))).toMatch(/could not be verified/);
    expect(clipRejectionMessage({ response: { data: { code: 1000, message: "x" } } })).toBeNull();
    expect(clipRejectionMessage(new Error("offline"))).toBeNull();
});
