import { ArrowLeft, BadgeCheck, CircleX, Clock3, LoaderCircle, LogIn, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { usePaymentOrderLookup } from "../features/billing/usePaymentOrderLookup";
import { useKeycloak } from "../lib/keycloak-provider";
import { PaymentService } from "../service/payment.service";
import type { PaymentOrder } from "../types/dto/payment.dto";

const RETURN_ORDER_CODE_KEY = "memap:payos-return:order-code";
const RETURN_KIND_KEY = "memap:payos-return:kind";

function responseOrder(response: { data?: PaymentOrder; result?: PaymentOrder }) {
  return response.data ?? response.result ?? null;
}

export default function PaymentCancel() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryOrderCode = params.get("orderCode");
  // Quay lai tu trang thanh toan the (Stripe) khong co tham so cancel va khong goi huy qua PayOS.
  const isStripe = params.get("provider") === "stripe";
  const providerName = isStripe ? "Stripe" : "PayOS";
  const storedOrderCode = sessionStorage.getItem(RETURN_KIND_KEY) === "cancel"
    ? sessionStorage.getItem(RETURN_ORDER_CODE_KEY)
    : null;
  const orderCode = queryOrderCode ?? storedOrderCode;
  const queryRequestsCancellation = params.get("cancel") === "true";
  const cancelRequested = queryRequestsCancellation || sessionStorage.getItem(RETURN_KIND_KEY) === "cancel";
  const { keycloak, initialized } = useKeycloak();
  const canLookup = initialized && keycloak.authenticated;
  const requiresLogin = Boolean(orderCode) && initialized && !keycloak.authenticated;
  const { order: lookedUpOrder, loading, timedOut, error } = usePaymentOrderLookup(orderCode, canLookup);
  const [cancellationResult, setCancellationResult] = useState<PaymentOrder | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const cancelAttemptedForOrder = useRef<string | null>(null);
  const order = cancellationResult ?? lookedUpOrder;
  const fulfilled = order?.status === "FULFILLED";
  const cancelled = order?.status === "CANCELLED" || order?.status === "EXPIRED";
  const review = order?.status === "REVIEW_REQUIRED";

  useEffect(() => {
    if (!queryOrderCode) return;
    sessionStorage.setItem(RETURN_ORDER_CODE_KEY, queryOrderCode);
    if (queryRequestsCancellation) sessionStorage.setItem(RETURN_KIND_KEY, "cancel");
  }, [queryOrderCode, queryRequestsCancellation]);

  useEffect(() => {
    if (!orderCode || !order || !["FULFILLED", "CANCELLED", "EXPIRED", "REVIEW_REQUIRED"].includes(order.status)) return;
    sessionStorage.removeItem(RETURN_ORDER_CODE_KEY);
    sessionStorage.removeItem(RETURN_KIND_KEY);
  }, [order, orderCode]);

  useEffect(() => {
    if (!cancelRequested || !cancelled) return;
    const timer = window.setTimeout(() => navigate("/billing", { replace: true }), 1200);
    return () => window.clearTimeout(timer);
  }, [cancelRequested, cancelled, navigate]);

  useEffect(() => {
    if (!canLookup || !cancelRequested || order?.status !== "PENDING"
        || cancelAttemptedForOrder.current === order.id) return;
    cancelAttemptedForOrder.current = order.id;
    let active = true;
    setCancelling(true);
    setCancelError(null);
    void PaymentService.cancelPaymentOrder(order.id)
      .then((response) => {
        if (!active) return;
        const updated = responseOrder(response);
        setCancelling(false);
        if (updated) setCancellationResult(updated);
        else setCancelError("Chưa nhận được trạng thái xác nhận từ Payment Service.");
      })
      .catch(() => {
        if (active) {
          setCancelling(false);
          setCancelError("PayOS chưa xác nhận việc hủy. Hệ thống vẫn đang đối chiếu trạng thái đơn hàng.");
        }
      });
    return () => { active = false; };
  }, [canLookup, cancelRequested, order?.id, order?.status]);

  const beginLogin = () => {
    if (orderCode) sessionStorage.setItem(RETURN_ORDER_CODE_KEY, orderCode);
    if (cancelRequested) sessionStorage.setItem(RETURN_KIND_KEY, "cancel");
    void keycloak.login({ redirectUri: `${window.location.origin}/billing/cancel` });
  };

  const title = !orderCode
    ? "Không tìm thấy mã đơn hàng"
    : !initialized
      ? "Đang chuẩn bị kiểm tra đơn hàng"
      : requiresLogin
        ? "Đăng nhập để kiểm tra đơn hàng"
        : cancelling
          ? "Đang xác nhận việc hủy với PayOS"
          : fulfilled
    ? "Thanh toán đã hoàn tất"
    : cancelled
      ? "Đơn hàng đã được hủy"
      : review
        ? "Đơn hàng đang cần kiểm tra"
        : "Đang kiểm tra trạng thái đơn hàng";

  return (
    <main className="flex min-h-[75vh] items-center justify-center bg-ink-50 px-4 py-12">
      <section className="w-full max-w-xl overflow-hidden rounded-3xl border border-ink-200 bg-white shadow-xl shadow-ink-900/5">
        <div className={`h-1.5 ${fulfilled ? "bg-emerald-500" : cancelled ? "bg-ink-300" : review ? "bg-amber-400" : "bg-gradient-to-r from-amber-400 to-rose-400"}`} />
        <div className="p-7 text-center sm:p-10">
          <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${fulfilled ? "bg-emerald-50 text-emerald-700" : cancelled ? "bg-ink-100 text-ink-600" : review ? "bg-amber-50 text-amber-700" : "bg-amber-50 text-amber-700"}`}>
            {!initialized || loading || cancelling ? <LoaderCircle className="h-8 w-8 animate-spin" /> : fulfilled ? <BadgeCheck className="h-8 w-8" /> : cancelled ? <CircleX className="h-8 w-8" /> : <Clock3 className="h-8 w-8" />}
          </div>
          <p className="mt-5 text-xs font-bold uppercase tracking-[.16em] text-ink-500">{providerName} · đơn hàng #{orderCode ?? "—"}</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">{title}</h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-ink-500">
            {!initialized
              ? "Đang khởi tạo phiên đăng nhập để kiểm tra trạng thái đơn hàng."
              : requiresLogin
                ? (isStripe
                  ? "Stripe đã đưa bạn quay về. Đăng nhập để Payment Service kiểm tra trạng thái đơn hàng."
                  : "PayOS đã đưa bạn quay về. Đăng nhập để Payment Service kiểm tra đơn hàng và xác nhận hủy liên kết nếu PayOS cho phép.")
                : fulfilled
              ? "Backend đã xác nhận giao dịch và ghi nhận quyền lợi. Đường dẫn quay về không quyết định kết quả thanh toán."
              : cancelled
                ? "Backend xác nhận liên kết thanh toán đã kết thúc. Bạn có thể tạo đơn mới từ trang Billing khi sẵn sàng."
                : review
                  ? "Giao dịch cần được kiểm tra thêm. Hệ thống chưa tự cấp quyền lợi cho đơn hàng này."
                  : isStripe && order?.status === "PENDING"
                    ? "Bạn đã quay lại từ trang thanh toán thẻ. Chưa có khoản thanh toán nào được ghi nhận; liên kết sẽ tự hết hạn nếu bạn không tiếp tục."
                  : cancelError ?? error ?? (timedOut
                    ? "Chưa nhận được kết quả cuối cùng. Hãy kiểm tra lịch sử đơn hàng tại Billing trước khi tạo giao dịch khác."
                    : "Đang tra cứu đơn hàng từ backend. Tham số cancel trên URL chỉ điều hướng giao diện, không xác nhận kết quả thanh toán.")}
          </p>

          {order && (
            <div className="mt-7 rounded-2xl border border-ink-100 bg-ink-50 p-4 text-left">
              <div className="flex items-center justify-between gap-3 border-b border-ink-200/70 pb-3">
                <span className="text-sm text-ink-500">{order.displayName}</span>
                <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-ink-700 shadow-sm">{order.status}</span>
              </div>
              <div className="flex items-center justify-between gap-4 pt-3 text-sm">
                <span className="text-ink-500">Số tiền</span>
                <span className="font-bold text-ink-900">{new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(order.amountVnd)}</span>
              </div>
            </div>
          )}

          {timedOut && <p className="mt-3 text-xs text-ink-400">Kết quả có thể tiếp tục đồng bộ. Không gửi lại khoản thanh toán trước khi kiểm tra đơn hàng.</p>}
          {!orderCode && <p className="mt-3 text-xs text-rose-600">Thiếu tham số orderCode trong đường dẫn quay về.</p>}

          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            {requiresLogin ? (
              <button type="button" onClick={beginLogin} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-ink-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-primary-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"><LogIn className="h-4 w-4" />Đăng nhập để kiểm tra</button>
            ) : (
              <Link to="/billing" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-ink-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-primary-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"><RotateCcw className="h-4 w-4" />Mở Billing</Link>
            )}
            <Link to="/dashboard" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-ink-200 px-5 py-3 text-sm font-semibold text-ink-700 transition hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"><ArrowLeft className="h-4 w-4" />Về trang chính</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
