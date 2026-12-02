// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import KnowledgeCheckDraftPanel from "./KnowledgeCheckDraftPanel";
import { KnowledgeCheckClientError, type KnowledgeCheckDraftClient, type KnowledgeCheckSource } from "./knowledge-check-draft";
import { resetAiCostsCache } from "../../ai-credit/useAiCosts";

const { getCosts } = vi.hoisted(() => ({ getCosts: vi.fn() }));
vi.mock("../../ai-credit/ai-credit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../ai-credit/ai-credit")>()),
  aiCreditApi: { getCosts, getChatQuota: vi.fn() },
}));

const source: KnowledgeCheckSource = { roadmapId: "roadmap", nodeId: "node", kind: "DRAFT", revision: "r7" };
const emptyClient = (): KnowledgeCheckDraftClient => ({
  generate: vi.fn().mockRejectedValue(new KnowledgeCheckClientError("INSUFFICIENT_CREDITS")),
  regenerate: vi.fn(), load: vi.fn(), save: vi.fn(), delete: vi.fn(),
}) as unknown as KnowledgeCheckDraftClient;

beforeEach(() => {
  resetAiCostsCache();
  getCosts.mockResolvedValue({ result: { enabled: true, costs: { "knowledge-check": 3 }, knowledgeCheckPerItem: 1 } });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("knowledge check generation credit", () => {
  it("shows the price for the number of questions currently chosen", async () => {
    render(<KnowledgeCheckDraftPanel source={source} client={emptyClient()} contextKey="teacher-a" />);

    // Four types with one question each: 3 base + 4 items x 1.
    expect((await screen.findAllByText("Costs 7 credits")).length).toBeGreaterThan(0);
  });

  it("explains missing credit with a billing link and keeps the configuration for another try", async () => {
    const api = emptyClient();
    render(<KnowledgeCheckDraftPanel source={source} client={api} contextKey="teacher-a" />);

    fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));

    const alerts = await screen.findAllByRole("alert");
    expect(alerts.some((alert) => /enough credits/i.test(alert.textContent ?? ""))).toBe(true);
    expect(screen.getByRole("link", { name: "Buy more credits" }).getAttribute("href")).toBe("/billing");
    expect(screen.queryByText("Private draft · Not published")).toBeNull();
    expect(screen.getByRole("button", { name: "Generate questions" })).toBeTruthy();
  });
});
