import { beforeEach, describe, expect, it, vi } from "vitest";

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("./axios-instance", () => ({ default: { get } }));

import { storageService } from "./storage.service";

describe("storageService.getBlobFromUrl", () => {
  beforeEach(() => get.mockReset().mockResolvedValue(new Blob(["image"])));

  it("adds attempt context through the same-origin Storage route for absolute file URLs", async () => {
    await storageService.getBlobFromUrl("http://localhost:8081/file/file-1/download", "attempt 1");
    expect(get).toHaveBeenCalledWith("/storage/file/file-1/download?attemptId=attempt%201", expect.objectContaining({ responseType: "blob" }));
  });

  it("does not append attempt context to a non-Storage URL", async () => {
    await storageService.getBlobFromUrl("https://example.com/image.png", "attempt-1");
    expect(get).toHaveBeenCalledWith("https://example.com/image.png", expect.objectContaining({ responseType: "blob" }));
  });
});
