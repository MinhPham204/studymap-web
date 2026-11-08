import { useEffect, useState } from "react";
import { PaymentService } from "../../service/payment.service";
import type { PaymentOrder } from "../../types/dto/payment.dto";

const POLL_INTERVAL_MS = 2_000;
const MAX_ATTEMPTS = 12;
const TERMINAL_STATUSES = new Set(["FULFILLED", "CANCELLED", "EXPIRED", "REVIEW_REQUIRED"]);

function responseOrder(response: { data?: PaymentOrder; result?: PaymentOrder }) {
  return response.data ?? response.result ?? null;
}

export function usePaymentOrderLookup(orderCode: string | null, enabled = true) {
  const [order, setOrder] = useState<PaymentOrder | null>(null);
  const [loading, setLoading] = useState(Boolean(orderCode && enabled));
  const [timedOut, setTimedOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;
    setOrder(null);
    setTimedOut(false);
    setError(null);

    if (!orderCode || !enabled) {
      setLoading(false);
      return () => { active = false; };
    }

    setLoading(true);
    const poll = async () => {
      attempts += 1;
      try {
        const response = await PaymentService.getPaymentOrderByCode(orderCode);
        if (!active) return;
        const current = responseOrder(response);
        if (!current) throw new Error("Không nhận được trạng thái đơn hàng.");
        setOrder(current);
        if (TERMINAL_STATUSES.has(current.status)) {
          setLoading(false);
          return;
        }
        if (attempts >= MAX_ATTEMPTS) {
          setTimedOut(true);
          setLoading(false);
          return;
        }
      } catch {
        if (!active) return;
        if (attempts >= MAX_ATTEMPTS) {
          setError("Chưa thể tra cứu trạng thái đơn hàng. Vui lòng mở trang Billing để kiểm tra lại.");
          setLoading(false);
          return;
        }
      }
      timer = setTimeout(poll, POLL_INTERVAL_MS);
    };

    void poll();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [enabled, orderCode]);

  return { order, loading, timedOut, error };
}
