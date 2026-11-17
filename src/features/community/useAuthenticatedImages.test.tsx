import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import CommunityBody from "./components/CommunityBody";
import { storageService } from "../../service/storage.service";

vi.mock("../../constants/api-config", () => ({ API_BACKEND_CONFIG: { BASE_URL: "https://gateway.test" } }));
vi.mock("../../service/storage.service", () => ({ storageService: { getBlobFromUrl: vi.fn(), getAccessUrl: (id: string) => `/storage/file/${id}/access` } }));

const ID = "6afb1fd75af6e80188a7f8b0";
const body = `<p>x</p><img src="/storage/file/${ID}/access">`;
beforeEach(() => {
    vi.mocked(storageService.getBlobFromUrl).mockReset();
    URL.createObjectURL = vi.fn(() => "blob:image"); URL.revokeObjectURL = vi.fn();
});
afterEach(cleanup);

it("fetches an image with the token once when the direct load fails", async () => {
    vi.mocked(storageService.getBlobFromUrl).mockResolvedValue(new Blob(["x"], { type: "image/png" }));
    const { container } = render(<CommunityBody body={body} bodyFormat="HTML" />);
    const image = container.querySelector("img")!;
    expect(image.getAttribute("src")).toBe(`https://gateway.test/storage/file/${ID}/access`);
    fireEvent.error(image);
    await waitFor(() => expect(container.querySelector("img")?.getAttribute("src")).toBe("blob:image"));
    expect(storageService.getBlobFromUrl).toHaveBeenCalledWith(`/storage/file/${ID}/access`);
    fireEvent.error(container.querySelector("img")!);
    expect(storageService.getBlobFromUrl).toHaveBeenCalledOnce();
});

it("leaves a public image alone and does not fetch when it loads", () => {
    const { container } = render(<CommunityBody body={body} bodyFormat="HTML" />);
    fireEvent.load(container.querySelector("img")!);
    expect(storageService.getBlobFromUrl).not.toHaveBeenCalled();
});

it("ignores images that are not Community storage paths", () => {
    const { container } = render(<CommunityBody body={'<p>x</p><img src="https://evil.test/a.png">'} bodyFormat="HTML" />);
    expect(container.querySelector("img")).toBeNull();
    expect(storageService.getBlobFromUrl).not.toHaveBeenCalled();
});
