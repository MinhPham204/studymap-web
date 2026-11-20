import { afterEach, describe, expect, it, vi } from "vitest";
import AssignmentService from "./assignment.service";
import axiosInstance from "./axios-instance";

describe("Assignment asset scheduling payload", () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it("omits Start and End for newly created assets", async () => {
    const post = vi.spyOn(axiosInstance, "post").mockResolvedValue({ data: { result: { id: "assignment-1" } } });
    await AssignmentService.createAssignment("roadmap-1", {
      title: "Practice", description: "Write a response", type: "text", startDate: "", endDate: "", visibility: "visible",
    });
    expect(post).toHaveBeenCalledWith("/roadmap/api/roadmap/roadmap-1/assignments", {
      title: "Practice", description: "Write a response", type: "TEXT_SUBMISSION", visible: true, allocationId: undefined,
    });
  });

  it("does not overwrite legacy dates when assignment details are edited", async () => {
    const put = vi.spyOn(axiosInstance, "put").mockResolvedValue({ data: { result: { id: "assignment-1" } } });
    await AssignmentService.updateAssignment("assignment-1", { title: "Updated", description: "Instructions" });
    expect(put).toHaveBeenCalledWith("/roadmap/api/assignment/assignment-1", {
      title: "Updated", description: "Instructions", visible: false,
    });
  });
});
