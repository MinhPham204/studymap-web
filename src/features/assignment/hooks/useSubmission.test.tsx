import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AssignmentService from "../../../service/assignment.service";
import { storageService } from "../../../service/storage.service";
import { useSubmission } from "./useSubmission";

describe("useSubmission file retry", () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it("reuses an uploaded file ID when the submission request is retried", async () => {
    const upload = vi.spyOn(storageService, "upload").mockResolvedValue({
      result: { fileId: "file-evidence-1" },
    } as never);
    const submit = vi.spyOn(AssignmentService, "submitAssignment")
      .mockRejectedValueOnce(new Error("temporary network failure"))
      .mockResolvedValueOnce({ result: { id: "submission-1" } } as never);
    vi.spyOn(AssignmentService, "mapSubmission").mockReturnValue({ id: "submission-1" } as never);
    const file = new File(["console.log('ok')"], "answer.js", { type: "text/javascript", lastModified: 1 });
    const { result } = renderHook(() => useSubmission({ assignmentId: "assignment-1", allocationId: "allocation-1" }));

    await act(async () => { await expect(result.current.submitFile([file])).rejects.toThrow("temporary network failure"); });
    await act(async () => { await result.current.submitFile([file]); });

    expect(upload).toHaveBeenCalledTimes(1);
    expect(submit).toHaveBeenCalledTimes(2);
    expect(submit).toHaveBeenLastCalledWith("assignment-1", {
      fileIds: ["file-evidence-1"], allocationId: "allocation-1",
    });
  });
});
