import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Billing from "./Billing";
import { PaymentService } from "../service/payment.service";

vi.mock("../service/payment.service", () => ({
  PaymentService: {
    getPlans: vi.fn(),
    getCreditPackages: vi.fn(),
    getCurrentSubscription: vi.fn(),
    getBalance: vi.fn(),
    getPlanLimits: vi.fn(),
    getPaymentHistory: vi.fn(),
    getCreditHistory: vi.fn(),
    createPaymentOrder: vi.fn(),
    getUpgradeQuote: vi.fn(),
    getPaymentOrder: vi.fn(),
    cancelPaymentOrder: vi.fn(),
    subscribeWithCard: vi.fn(),
    changePlan: vi.fn(),
    cancelSubscription: vi.fn(),
    resumeSubscription: vi.fn(),
    openBillingPortal: vi.fn(),
  },
}));

const plan = (code: string, planType: string, amountVnd: number, paymentChannels?: string[]) => ({
  code, displayName: code === "PRO_MONTHLY" ? "StudyMap Pro" : code === "PREMIUM_MONTHLY" ? "StudyMap Premium" : "Free",
  planType, amountVnd, periodUnit: "MONTH", periodCount: 1, creditsPerPeriod: 500, storageGb: 20, maxRoadmaps: 50,
  ...(paymentChannels ? { paymentChannels } : {}),
});

const FREE = plan("FREE", "FREE", 0, []);
const PRO_WITH_CARD = plan("PRO_MONTHLY", "PRO", 99000, ["PAYOS", "STRIPE"]);
const PREMIUM_WITH_CARD = plan("PREMIUM_MONTHLY", "PREMIUM", 180000, ["PAYOS", "STRIPE"]);

const freeSubscription = { planType: "FREE", status: "ACTIVE", cancelAtPeriodEnd: false, currentPeriodEnd: null };
const cardSubscription = (overrides: Record<string, unknown> = {}) => ({
  planType: "PRO", status: "ACTIVE", billingChannel: "STRIPE", cancelAtPeriodEnd: false,
  currentPeriodEnd: "2027-01-01T00:00:00Z", ...overrides,
});
const quote = {
  currentPlanCode: "PRO_MONTHLY", targetPlanCode: "PREMIUM_MONTHLY", targetPlanName: "StudyMap Premium",
  sourcePeriodId: "p1", listPriceVnd: 180000, creditUnusedValueVnd: 24750, uploadUnusedValueVnd: 14850,
  roadmapUnusedValueVnd: 9900, discountVnd: 49500, payableVnd: 130500,
  newPeriodStart: "2026-12-10T00:00:00Z", newPeriodEnd: "2027-01-10T00:00:00Z",
};

const assign = vi.fn();
const originalLocation = window.location;

function setup(plans: unknown[], subscription: unknown) {
  vi.mocked(PaymentService.getPlans).mockResolvedValue({ data: plans } as never);
  vi.mocked(PaymentService.getCurrentSubscription).mockResolvedValue({ data: subscription } as never);
}

beforeEach(() => {
  vi.resetAllMocks();
  assign.mockReset();
  Object.defineProperty(window, "location", { configurable: true, value: { ...originalLocation, assign } });
  vi.mocked(PaymentService.getCreditPackages).mockResolvedValue({ data: [] } as never);
  vi.mocked(PaymentService.getBalance).mockResolvedValue({ data: { balance: 10, breakdown: [] } } as never);
  vi.mocked(PaymentService.getPlanLimits).mockResolvedValue({ data: null } as never);
  vi.mocked(PaymentService.getPaymentHistory).mockResolvedValue({ data: { content: [] } } as never);
  vi.mocked(PaymentService.getCreditHistory).mockResolvedValue({ data: { content: [] } } as never);
});

afterEach(() => {
  cleanup();
  Object.defineProperty(window, "location", { configurable: true, value: originalLocation });
});

describe("choosing how to pay", () => {
  it("offers card and PayOS side by side only when the backend lists the card channel", async () => {
    setup([FREE, PRO_WITH_CARD], freeSubscription);
    render(<Billing />);

    expect(await screen.findByRole("button", { name: "Pay by card · PRO" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Pay with PayOS (VietQR)" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Choose PRO" })).toBeNull();
  });

  it("keeps the single PayOS button when the card channel is not offered", async () => {
    setup([FREE, plan("PRO_MONTHLY", "PRO", 99000, ["PAYOS"])], freeSubscription);
    render(<Billing />);
    expect(await screen.findByRole("button", { name: "Choose PRO" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Pay by card/ })).toBeNull();

    cleanup();
    setup([FREE, plan("PRO_MONTHLY", "PRO", 99000)], freeSubscription); // backend cu: khong co paymentChannels
    render(<Billing />);
    expect(await screen.findByRole("button", { name: "Choose PRO" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Pay by card/ })).toBeNull();
  });

  it("hides the card option while a PayOS-paid period is running and explains why", async () => {
    setup([FREE, PRO_WITH_CARD, PREMIUM_WITH_CARD],
      { planType: "PRO", status: "ACTIVE", billingChannel: "PAYOS", cancelAtPeriodEnd: false, currentPeriodEnd: "2027-01-01T00:00:00Z" });
    render(<Billing />);

    expect(await screen.findByText(/Card payments become available when this period ends/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Pay by card/ })).toBeNull();
    expect(screen.getByText(/Plans do not renew automatically/)).toBeTruthy();
  });

  it("sends the user to the card payment page returned by the backend", async () => {
    setup([FREE, PRO_WITH_CARD], freeSubscription);
    vi.mocked(PaymentService.subscribeWithCard).mockResolvedValue(
      { data: { checkoutUrl: "https://checkout.stripe.test/c/cs_1", orderId: "order-1" } } as never);
    render(<Billing />);

    fireEvent.click(await screen.findByRole("button", { name: "Pay by card · PRO" }));

    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://checkout.stripe.test/c/cs_1"));
    expect(PaymentService.subscribeWithCard).toHaveBeenCalledWith("PRO");
    expect(PaymentService.createPaymentOrder).not.toHaveBeenCalled();
  });

  it("shows the backend reason when card checkout is refused", async () => {
    setup([FREE, PRO_WITH_CARD], freeSubscription);
    vi.mocked(PaymentService.subscribeWithCard).mockRejectedValue(
      { response: { data: { message: "The plan is already managed through another billing channel" } } });
    render(<Billing />);

    fireEvent.click(await screen.findByRole("button", { name: "Pay by card · PRO" }));

    expect((await screen.findByRole("alert")).textContent).toContain("already managed through another billing channel");
    expect(assign).not.toHaveBeenCalled();
    // Nut hoat dong tro lai de thu lai.
    expect((screen.getByRole("button", { name: "Pay by card · PRO" }) as HTMLButtonElement).disabled).toBe(false);
  });
});

describe("managing a card subscription", () => {
  it("shows automatic renewal with card actions", async () => {
    setup([FREE, PRO_WITH_CARD, PREMIUM_WITH_CARD], cardSubscription());
    render(<Billing />);

    expect(await screen.findByText(/Renews automatically on Jan 01, 2027 with your saved card/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Manage card" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Cancel renewal" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Resume renewal" })).toBeNull();
  });

  it("asks for confirmation before cancelling renewal, then reloads from the backend", async () => {
    setup([FREE, PRO_WITH_CARD], cardSubscription());
    vi.mocked(PaymentService.cancelSubscription).mockResolvedValue({ data: null } as never);
    render(<Billing />);

    fireEvent.click(await screen.findByRole("button", { name: "Cancel renewal" }));
    expect(PaymentService.cancelSubscription).not.toHaveBeenCalled();
    const confirm = screen.getByRole("group", { name: "Confirm cancelling renewal" });
    expect(confirm.textContent).toContain("No refund is issued");

    setup([FREE, PRO_WITH_CARD], cardSubscription({ cancelAtPeriodEnd: true }));
    fireEvent.click(within(confirm).getByRole("button", { name: "Cancel renewal" }));

    await waitFor(() => expect(PaymentService.cancelSubscription).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/Renewal cancelled. Your plan stays active/)).toBeTruthy();
    expect(await screen.findByRole("button", { name: "Resume renewal" })).toBeTruthy();
    expect(screen.getByText(/Renewal is cancelled. Your plan stays active until Jan 01, 2027, then returns to FREE/)).toBeTruthy();
  });

  it("can keep renewal instead of cancelling", async () => {
    setup([FREE, PRO_WITH_CARD], cardSubscription());
    render(<Billing />);

    fireEvent.click(await screen.findByRole("button", { name: "Cancel renewal" }));
    fireEvent.click(screen.getByRole("button", { name: "Keep renewal" }));

    expect(screen.queryByRole("group", { name: "Confirm cancelling renewal" })).toBeNull();
    expect(PaymentService.cancelSubscription).not.toHaveBeenCalled();
  });

  it("resumes a cancelled renewal", async () => {
    setup([FREE, PRO_WITH_CARD], cardSubscription({ cancelAtPeriodEnd: true }));
    vi.mocked(PaymentService.resumeSubscription).mockResolvedValue({ data: null } as never);
    render(<Billing />);

    setup([FREE, PRO_WITH_CARD], cardSubscription());
    fireEvent.click(await screen.findByRole("button", { name: "Resume renewal" }));

    await waitFor(() => expect(PaymentService.resumeSubscription).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/Renewal resumed/)).toBeTruthy();
  });

  it("opens the provider card page from Manage card", async () => {
    setup([FREE, PRO_WITH_CARD], cardSubscription());
    vi.mocked(PaymentService.openBillingPortal).mockResolvedValue(
      { data: { url: "https://billing.stripe.test/p/session/bps_1" } } as never);
    render(<Billing />);

    fireEvent.click(await screen.findByRole("button", { name: "Manage card" }));

    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://billing.stripe.test/p/session/bps_1"));
  });

  it("warns about a failed renewal payment and blocks upgrading until the card is fixed", async () => {
    setup([FREE, PRO_WITH_CARD, PREMIUM_WITH_CARD], cardSubscription({ status: "PAST_DUE" }));
    vi.mocked(PaymentService.openBillingPortal).mockResolvedValue(
      { data: { url: "https://billing.stripe.test/p/session/bps_2" } } as never);
    render(<Billing />);

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Your last renewal payment failed");
    expect(alert.textContent).toContain("Jan 01, 2027");
    expect((screen.getByRole("button", { name: "Review upgrade deductions" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Update your card before upgrading.")).toBeTruthy();

    fireEvent.click(within(alert).getByRole("button", { name: "Update card" }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://billing.stripe.test/p/session/bps_2"));
  });

  it("blocks upgrading while renewal is cancelled", async () => {
    setup([FREE, PRO_WITH_CARD, PREMIUM_WITH_CARD], cardSubscription({ cancelAtPeriodEnd: true }));
    render(<Billing />);

    expect(await screen.findByText("Resume renewal before upgrading.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Review upgrade deductions" }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("upgrading a card subscription", () => {
  async function openQuote() {
    vi.mocked(PaymentService.getUpgradeQuote).mockResolvedValue({ data: quote } as never);
    fireEvent.click(await screen.findByRole("button", { name: "Review upgrade deductions" }));
    return screen.findByRole("dialog");
  }

  it("charges the saved card through the plan change API, never through a PayOS order", async () => {
    setup([FREE, PRO_WITH_CARD, PREMIUM_WITH_CARD], cardSubscription());
    vi.mocked(PaymentService.changePlan).mockResolvedValue(
      { data: { orderId: "order-9", status: "PENDING_CONFIRMATION" } } as never);
    vi.mocked(PaymentService.getPaymentOrder).mockResolvedValue({ data: { id: "order-9", status: "FULFILLED" } } as never);
    render(<Billing />);

    const dialog = await openQuote();
    expect(dialog.textContent).toContain("Your saved card is charged the amount below");
    expect(dialog.textContent).toContain("Charged to your card");
    fireEvent.click(within(dialog).getByRole("button", { name: "Pay with saved card" }));

    await waitFor(() => expect(PaymentService.changePlan).toHaveBeenCalledWith("PREMIUM"));
    expect(await screen.findByText("Upgrade confirmed. Your new plan and quotas are active.")).toBeTruthy();
    expect(PaymentService.getPaymentOrder).toHaveBeenCalledWith("order-9");
    expect(PaymentService.createPaymentOrder).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("does not claim success when the backend has not confirmed the payment", async () => {
    setup([FREE, PRO_WITH_CARD, PREMIUM_WITH_CARD], cardSubscription());
    vi.mocked(PaymentService.changePlan).mockResolvedValue(
      { data: { orderId: "order-9", status: "PENDING_CONFIRMATION" } } as never);
    vi.mocked(PaymentService.getPaymentOrder).mockResolvedValue({ data: { id: "order-9", status: "REVIEW_REQUIRED" } } as never);
    render(<Billing />);

    fireEvent.click(within(await openQuote()).getByRole("button", { name: "Pay with saved card" }));

    expect((await screen.findByRole("alert")).textContent).toContain("needs a manual check");
    expect(screen.queryByText(/Upgrade confirmed/)).toBeNull();
  });

  it("reports a declined card and keeps the current plan", async () => {
    setup([FREE, PRO_WITH_CARD, PREMIUM_WITH_CARD], cardSubscription());
    vi.mocked(PaymentService.changePlan).mockRejectedValue(
      { response: { data: { message: "The card payment failed; the plan was not changed" } } });
    render(<Billing />);

    fireEvent.click(within(await openQuote()).getByRole("button", { name: "Pay with saved card" }));

    expect((await screen.findByRole("alert")).textContent).toContain("The card payment failed; the plan was not changed");
    expect(screen.getByRole("heading", { name: "Current plan: PRO" })).toBeTruthy();
    expect(screen.queryByText(/Upgrade confirmed/)).toBeNull();
  });

  it("keeps the PayOS flow for a PayOS-paid subscription", async () => {
    setup([FREE, PRO_WITH_CARD, PREMIUM_WITH_CARD],
      { planType: "PRO", status: "ACTIVE", billingChannel: "PAYOS", cancelAtPeriodEnd: false, currentPeriodEnd: "2027-01-01T00:00:00Z" });
    vi.mocked(PaymentService.createPaymentOrder).mockResolvedValue({
      data: { id: "o1", checkoutUrl: "https://pay.payos.test/x", amountVnd: 130500, discountVnd: 49500 } } as never);
    render(<Billing />);

    const dialog = await openQuote();
    expect(dialog.textContent).toContain("Your new period starts after PayOS confirms payment.");
    fireEvent.click(within(dialog).getByRole("button", { name: "Continue to checkout" }));

    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://pay.payos.test/x"));
    expect(PaymentService.changePlan).not.toHaveBeenCalled();
  });
});
