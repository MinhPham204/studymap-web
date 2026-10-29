import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ClassLearningAlerts from "./ClassLearningAlerts";
import { learningAlertService } from "./learning-alert.service";
vi.mock("./learning-alert.service", () => ({ learningAlertService: { list: vi.fn() } }));
vi.mock("./class.service", () => ({ classError: (e: Error) => e.message }));
beforeEach(() => { vi.resetAllMocks(); }); afterEach(cleanup);
it("opens the exact notification anchor and shows actionable missing work", async () => {
  vi.mocked(learningAlertService.list).mockResolvedValue([{ id: "a1", classId: "c1", studentId: "s1", type: "OVERDUE", allocationId: "allocation1", versionId: "v1", nodeId: "n1", nodeLabel: "Đại số", missing: ["Bài tập"], basis: "2026-11-01T01:00:00Z", createdAt: "2026-11-01T01:00:00Z" }]);
  render(<MemoryRouter initialEntries={["/classes/c1#learning-alert-a1"]}><ClassLearningAlerts classId="c1" /></MemoryRouter>);
  await screen.findByText("Bài học quá hạn"); expect(screen.getByText(/Hoạt động bắt buộc còn thiếu: Bài tập/)).toBeTruthy();
  expect(screen.getByRole("link", { name: "Mở nội dung học" }).getAttribute("href")).toBe("#allocation-allocation1");
});
it("does not expose stale notification details and can retry errors", async () => {
  vi.mocked(learningAlertService.list).mockRejectedValueOnce(new Error("Forbidden")).mockResolvedValue([]);
  render(<MemoryRouter initialEntries={["/classes/c1#learning-alert-old"]}><ClassLearningAlerts classId="c1" /></MemoryRouter>);
  await screen.findByRole("alert"); fireEvent.click(screen.getByRole("button", { name: "Tải lại cảnh báo" }));
  await screen.findByText("Cảnh báo này không còn hiệu lực hoặc bạn không còn quyền xem."); expect(screen.queryByText("Forbidden")).toBeNull();
});
