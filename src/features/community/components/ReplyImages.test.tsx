import "../editor-test-utils";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ReplyEditor from "./ReplyEditor";
import ReplyList from "./ReplyList";
import CommunityBody from "./CommunityBody";
import { setEditorHtml } from "../editor-test-utils";
import { storageService } from "../../../service/storage.service";
import { communityReplyTextLength, sanitizeCommunityReplyHtml } from "../sanitizeCommunityHtml";

vi.mock("../../../constants/api-config", () => ({ API_BACKEND_CONFIG: { BASE_URL: "https://gateway.test" } }));
vi.mock("../../../service/storage.service", () => ({
    storageService: { upload: vi.fn(), getAccessUrl: (id: string) => `/storage/file/${id}/access` },
}));

const ids = ["6aef5fbe02b495ed44bf8249", "6aef5fbe02b495ed44bf8250", "6aef5fbe02b495ed44bf8251", "6aef5fbe02b495ed44bf8252"];
const path = (id: string) => `/storage/file/${id}/access`;
const png = (name = "photo.png") => new File(["image"], name, { type: "image/png" });
const uploaded = (id: string) => ({ code: 1000, result: { fileId: id } });
const BOX = "Your reply";

beforeEach(() => { vi.mocked(storageService.upload).mockReset(); });
afterEach(cleanup);

function setup() {
    const onChange = vi.fn(); const onBlocked = vi.fn();
    render(<ReplyEditor label={BOX} onChange={onChange} onBlocked={onBlocked} />);
    return { onChange, onBlocked };
}
const choose = (...files: File[]) => fireEvent.change(screen.getByLabelText("Choose images"), { target: { files } });
const lastBlocked = (spy: ReturnType<typeof vi.fn>) => spy.mock.calls.at(-1)?.[0];

it("uploads a chosen image for Community and inserts it into the reply", async () => {
    vi.mocked(storageService.upload).mockResolvedValue(uploaded(ids[0]) as never);
    const { onChange } = setup();
    choose(png());
    await waitFor(() => expect(onChange.mock.calls.at(-1)?.[0]).toContain(`https://gateway.test${path(ids[0])}`));
    expect(storageService.upload).toHaveBeenCalledWith(expect.any(File), undefined, undefined, undefined, "COMMUNITY");
});

it("blocks submission while an upload is running and after it fails, until the failed file is removed", async () => {
    let fail!: (error: Error) => void;
    vi.mocked(storageService.upload).mockImplementation(() => new Promise((_resolve, reject) => { fail = reject; }));
    const { onBlocked } = setup();
    choose(png("slow.png"));
    await screen.findByText("Uploading...");
    expect(lastBlocked(onBlocked)).toBe(true);
    await act(async () => { fail(Error("offline")); });
    await screen.findByText(/Upload failed/);
    expect(lastBlocked(onBlocked)).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Remove upload slow.png" }));
    await waitFor(() => expect(lastBlocked(onBlocked)).toBe(false));
});

it("removes an inserted image from the reply", async () => {
    vi.mocked(storageService.upload).mockResolvedValue(uploaded(ids[0]) as never);
    const { onChange } = setup();
    choose(png());
    await waitFor(() => expect(onChange.mock.calls.at(-1)?.[0]).toContain("<img"));
    fireEvent.click(screen.getAllByRole("button", { name: /^Remove image/ })[0]);
    await waitFor(() => expect(onChange.mock.calls.at(-1)?.[0]).not.toContain("<img"));
});

it("accepts at most 3 images in a reply", async () => {
    let n = 0;
    vi.mocked(storageService.upload).mockImplementation(() => Promise.resolve(uploaded(ids[n++]) as never));
    const { onChange } = setup();
    choose(png("a.png"), png("b.png"), png("c.png"));
    await waitFor(() => expect((onChange.mock.calls.at(-1)?.[0].match(/<img/g) ?? []).length, String(onChange.mock.calls.at(-1)?.[0]) + n).toBe(3));
    choose(png("d.png"));
    await screen.findByText("A reply can contain at most 3 images.");
    expect(storageService.upload).toHaveBeenCalledTimes(3);
});

it("uploads images dropped on or pasted into the reply editor", async () => {
    vi.mocked(storageService.upload).mockResolvedValue(uploaded(ids[0]) as never);
    setup();
    const box = screen.getByRole("textbox", { name: BOX });
    const paste = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(paste, "clipboardData", { value: { files: [png("pasted.png")], items: [], getData: () => "" } });
    fireEvent(box, paste);
    await waitFor(() => expect(storageService.upload).toHaveBeenCalledOnce());
    const drop = new Event("drop", { bubbles: true, cancelable: true });
    Object.defineProperty(drop, "dataTransfer", { value: { files: [png("dropped.png")], types: ["Files"], getData: () => "" } });
    fireEvent(screen.getByRole("region", { name: "Images (optional)" }), drop);
    await waitFor(() => expect(storageService.upload).toHaveBeenCalledTimes(2));
});

it("rejects a non-image file without uploading it", async () => {
    setup();
    choose(new File(["x"], "doc.svg", { type: "image/svg+xml" }));
    await screen.findByText(/matching file extension/);
    expect(storageService.upload).not.toHaveBeenCalled();
});

it("sanitizes reply HTML to uploaded Community images only", () => {
    const html = `<p>See</p><img src="${path(ids[0])}" onerror="x()"><img src="https://evil.test/x.png"><img src="data:image/png;base64,AA">`;
    const clean = sanitizeCommunityReplyHtml(html);
    expect(clean).toContain(path(ids[0]));
    expect(clean).not.toContain("evil.test"); expect(clean).not.toContain("data:"); expect(clean).not.toContain("onerror");
    expect(communityReplyTextLength(html)).toBe(3);
});

it("shows reply images through the gateway URL and keeps legacy plain replies as text", () => {
    const { container, rerender } = render(<CommunityBody variant="reply" bodyFormat="HTML" body={`<p>Look</p><img src="${path(ids[1])}">`} />);
    expect(container.querySelector("img")?.getAttribute("src")).toBe(`https://gateway.test${path(ids[1])}`);
    rerender(<CommunityBody variant="reply" bodyFormat="PLAIN" body={"<img src=x> plain"} />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toBe("<img src=x> plain");
});

it("keeps a reply's images when it is edited and sends them back as storage paths", async () => {
    const onEdit = vi.fn().mockResolvedValue(undefined);
    const reply = { id: "r", postId: "p", authorId: "a", authorName: "Author", body: `<p>Look</p><img src="${path(ids[2])}">`, bodyFormat: "HTML" as const, mine: true, createdAt: "", updatedAt: "" };
    render(<MemoryRouter><ReplyList replies={[reply]} onEdit={onEdit} onDelete={vi.fn()} /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Edit reply" }));
    const box = await screen.findByRole("textbox", { name: "Reply body" });
    expect(box.querySelector("img")?.getAttribute("src")).toBe(`https://gateway.test${path(ids[2])}`);
    act(() => { (box as HTMLElement & { editor: { commands: { insertContent: (v: string) => void } } }).editor.commands.insertContent(" more"); });
    fireEvent.click(screen.getByRole("button", { name: "Save reply" }));
    await waitFor(() => expect(onEdit).toHaveBeenCalledOnce());
    const body = onEdit.mock.calls[0][1].body as string;
    expect(body).toContain(`src="${path(ids[2])}"`);
    expect(body).not.toContain("gateway.test");
    expect(setEditorHtml).toBeTypeOf("function");
});
