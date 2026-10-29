import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useStudyHeartbeat from "./useStudyHeartbeat";
import { studyService } from "./study.service";
import type { Allocation } from "./allocation.service";
vi.mock("./study.service", () => ({ studyContext: () => "context-1", studyService: { heartbeat: vi.fn() } }));
const a = { allocationId: "a1", classId: "c1", versionId: "v1" } as Allocation;
function Reader() { useStudyHeartbeat(a, "LESSON:n1", true); return <button data-study-activity="context-1">Interact</button>; }
beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  vi.mocked(studyService.heartbeat).mockResolvedValue({ openedAt: null, confirmedAt: null, readingMillis: 0, coveredSeconds: 0, satisfied: false });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.clearAllMocks(); });
it("stops credit requests when hidden or idle beyond two minutes and resumes on interaction", async () => {
  render(<Reader />);
  await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
  expect(studyService.heartbeat).toHaveBeenCalledTimes(2);
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  await act(async () => { await vi.advanceTimersByTimeAsync(120000); });
  expect(studyService.heartbeat).toHaveBeenCalledTimes(2);
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
  expect(studyService.heartbeat).toHaveBeenCalledTimes(2);
  fireEvent.pointerDown(screen.getByRole("button", { name: "Interact" }));
  await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
  expect(studyService.heartbeat).toHaveBeenCalledTimes(3);
  expect(studyService.heartbeat).toHaveBeenLastCalledWith(a, expect.objectContaining({ activityKey: "LESSON:n1", position: null }));
});
