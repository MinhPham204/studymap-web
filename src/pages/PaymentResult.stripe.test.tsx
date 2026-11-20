import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PaymentCancel from "./PaymentCancel";
import PaymentSuccess from "./PaymentSuccess";
import { usePaymentOrderLookup } from "../features/billing/usePaymentOrderLookup";
import { PaymentService } from "../service/payment.service";

vi.mock("../lib/keycloak-provider", () => ({
  useKeycloak: () => ({ keycloak: { authenticated: true, login: vi.fn() }, initialized: true }),
}));
vi.mock("../features/billing/usePaymentOrderLookup", () => ({ usePaymentOrderLookup: vi.fn() }));
vi.mock("../service/payment.service", () => ({ PaymentService: { cancelPaymentOrder: vi.fn() } }));

const order = (status: string) => ({
  id: "order-1", orderCode: 123, orderType: "PRO_PERIOD", productCode: "PRO_MONTHLY", displayName: "StudyMap Pro",
  amountVnd: 99000, currency: "VND", status, checkoutUrl: null, linkExpiresAt: null, createdAt: "2026-12-01T00:00:00Z",
});

function lookup(status: string) {
  vi.mocked(usePaymentOrderLookup).mockReturnValue({
    order: order(status), loading: false, timedOut: false, error: null } as never);
}

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
});
afterEach(cleanup);

describe("success page", () => {
  it("names Stripe for a card return and reads the order by code from the backend", () => {
    lookup("FULFILLED");
    render(<MemoryRouter initialEntries={["/billing/success?orderCode=123&orderId=order-1&provider=stripe"]}>
      <PaymentSuccess /></MemoryRouter>);

    expect(screen.getByText(/Stripe đã được đối chiếu với đơn hàng/)).toBeTruthy();
    expect(usePaymentOrderLookup).toHaveBeenCalledWith("123", true);
  });

  it("still names PayOS when there is no provider parameter", () => {
    lookup("FULFILLED");
    render(<MemoryRouter initialEntries={["/billing/success?orderCode=123"]}><PaymentSuccess /></MemoryRouter>);

    expect(screen.getByText(/PayOS đã được đối chiếu với đơn hàng/)).toBeTruthy();
  });

  it("does not claim the payment while the card order is still pending", () => {
    lookup("PENDING");
    render(<MemoryRouter initialEntries={["/billing/success?orderCode=123&provider=stripe"]}><PaymentSuccess /></MemoryRouter>);

    expect(screen.getByRole("heading", { name: "Đang xác minh thanh toán" })).toBeTruthy();
    expect(screen.queryByText(/Quyền lợi của bạn đã được ghi nhận/)).toBeNull();
  });
});

describe("cancel page", () => {
  it("returning from the card page only checks the order and never cancels through PayOS", async () => {
    lookup("PENDING");
    render(<MemoryRouter initialEntries={["/billing/cancel?orderCode=123&orderId=order-1&provider=stripe"]}>
      <PaymentCancel /></MemoryRouter>);

    expect(screen.getByText(/Stripe · đơn hàng #123/)).toBeTruthy();
    expect(screen.getByText(/Bạn đã quay lại từ trang thanh toán thẻ/)).toBeTruthy();
    await waitFor(() => expect(PaymentService.cancelPaymentOrder).not.toHaveBeenCalled());
  });

  it("keeps cancelling PayOS orders when PayOS asks for it", async () => {
    lookup("PENDING");
    vi.mocked(PaymentService.cancelPaymentOrder).mockResolvedValue({ data: order("CANCELLED") } as never);
    render(<MemoryRouter initialEntries={["/billing/cancel?orderCode=123&cancel=true"]}><PaymentCancel /></MemoryRouter>);

    await waitFor(() => expect(PaymentService.cancelPaymentOrder).toHaveBeenCalledWith("order-1"));
    expect(screen.getByText(/PayOS · đơn hàng #123/)).toBeTruthy();
  });
});
