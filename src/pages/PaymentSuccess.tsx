import { ArrowRight, BadgeCheck, CircleAlert, Clock3, LoaderCircle, LogIn, Sparkles } from "lucide-react";
import { useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { usePaymentOrderLookup } from "../features/billing/usePaymentOrderLookup";
import { useKeycloak } from "../lib/keycloak-provider";

const RETURN_ORDER_CODE_KEY = "memap:payos-return:order-code";
const RETURN_KIND_KEY = "memap:payos-return:kind";

export default function PaymentSuccess() {
  const [params] = useSearchParams();
  const queryOrderCode = params.get("orderCode");
  // Duong quay ve cua thanh toan the co provider=stripe; mac dinh la PayOS nhu truoc.
  const providerName = params.get("provider") === "stripe" ? "Stripe" : "PayOS";
  const storedOrderCode = sessionStorage.getItem(RETURN_KIND_KEY) === "success"
    ? sessionStorage.getItem(RETURN_ORDER_CODE_KEY)
    : null;
  const orderCode = queryOrderCode ?? storedOrderCode;
  const { keycloak, initialized } = useKeycloak();
  const canLookup = initialized && keycloak.authenticated;
  const requiresLogin = Boolean(orderCode) && initialized && !keycloak.authenticated;
  const { order, loading, timedOut, error } = usePaymentOrderLookup(orderCode, canLookup);
  const fulfilled = order?.status === "FULFILLED";
  const review = order?.status === "REVIEW_REQUIRED";
  const cancelled = order?.status === "CANCELLED" || order?.status === "EXPIRED";

  useEffect(() => {
    if (queryOrderCode) {
      sessionStorage.setItem(RETURN_ORDER_CODE_KEY, queryOrderCode);
      sessionStorage.setItem(RETURN_KIND_KEY, "success");
    }
  }, [queryOrderCode]);

  useEffect(() => {
    if (!orderCode || !order || !["FULFILLED", "CANCELLED", "EXPIRED", "REVIEW_REQUIRED"].includes(order.status)) return;
    sessionStorage.removeItem(RETURN_ORDER_CODE_KEY);
    sessionStorage.removeItem(RETURN_KIND_KEY);
  }, [order, orderCode]);

  const beginLogin = () => {
    if (orderCode) {
      sessionStorage.setItem(RETURN_ORDER_CODE_KEY, orderCode);
      sessionStorage.setItem(RETURN_KIND_KEY, "success");
    }
    void keycloak.login({ redirectUri: `${window.location.origin}/billing/success` });
  };

  const title = !orderCode
    ? "Không tìm thấy mã đơn hàng"
    : !initialized
      ? "Đang chuẩn bị xác minh đơn hàng"
      : requiresLogin
        ? "Đăng nhập để xác minh thanh toán"
        : fulfilled
      ? "Thanh toán đã được xác nhận"
      : review
        ? "Đơn hàng đang cần kiểm tra"
        : cancelled
          ? "Đơn hàng chưa hoàn tất"
          : "Đang xác minh thanh toán";

  return (
    <main className="flex min-h-[75vh] items-center justify-center bg-ink-50 px-4 py-12">
      <section className="w-full max-w-xl overflow-hidden rounded-3xl border border-ink-200 bg-white shadow-xl shadow-ink-900/5">
        <div className={`h-1.5 ${fulfilled ? "bg-gradient-to-r from-emerald-400 to-teal-500" : review ? "bg-gradient-to-r from-amber-400 to-orange-500" : "bg-gradient-to-r from-primary-500 to-cyan-400"}`} />
        <div className="p-7 text-center sm:p-10">
          <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${fulfilled ? "bg-emerald-50 text-emerald-700" : review ? "bg-amber-50 text-amber-700" : "bg-primary-50 text-primary-700"}`}>
            {!initialized || loading ? <LoaderCircle className="h-8 w-8 animate-spin" /> : fulfilled ? <BadgeCheck className="h-8 w-8" /> : review ? <CircleAlert className="h-8 w-8" /> : <Clock3 className="h-8 w-8" />}
          </div>
          <p className="mt-5 text-xs font-bold uppercase tracking-[.16em] text-primary-700">Trạng thái từ payment service</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">{title}</h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-ink-500">
            {!initialized
              ? "Đang khởi tạo phiên đăng nhập để tra cứu trạng thái đơn hàng."
              : requiresLogin
                ? `${providerName} đã đưa bạn quay về. Hãy đăng nhập để Payment Service xác minh đơn hàng; các tham số trên URL không tự xác nhận thanh toán.`
                : fulfilled
              ? `${providerName} đã được đối chiếu với đơn hàng. Quyền lợi của bạn đã được ghi nhận.`
              : review
                ? "Giao dịch chưa tự động cấp quyền lợi. Đơn hàng đã được giữ để kiểm tra; vui lòng liên hệ hỗ trợ nếu trạng thái chưa thay đổi."
                : cancelled
                  ? "Đơn hàng đã kết thúc mà không được ghi nhận thanh toán. Bạn có thể quay lại Billing để tạo đơn mới."
                  : error ?? (timedOut
                    ? `${providerName} chưa gửi xác nhận về trong thời gian chờ. Quyền lợi chưa được xác nhận; trạng thái có thể tiếp tục cập nhật ở Billing.`
                    : "Chúng tôi đang kiểm tra webhook và trạng thái đơn hàng. Trang này sẽ tự làm mới trong thời gian giới hạn.")}
          </p>

          {order && (
            <div className="mt-7 rounded-2xl border border-ink-100 bg-ink-50 p-4 text-left">
              <div className="flex items-center justify-between gap-3 border-b border-ink-200/70 pb-3">
                <span className="text-sm text-ink-500">Đơn hàng #{order.orderCode}</span>
                <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-ink-700 shadow-sm">{order.status}</span>
              </div>
              <div className="flex items-center justify-between gap-4 pt-3 text-sm">
                <span className="text-ink-500">{order.displayName}</span>
                <span className="font-bold text-ink-900">{new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(order.amountVnd)}</span>
              </div>
              {order.status === "FULFILLED" && <p className="mt-3 flex items-center gap-2 text-xs font-medium text-emerald-700"><Sparkles className="h-4 w-4" />{order.orderType === "PLAN_UPGRADE" ? "Gói mới đã được kích hoạt; giá trị còn lại của kỳ cũ đã được chuyển tiếp." : order.orderType === "PRO_PERIOD" ? "Gói đã được kích hoạt." : "Credit mua thêm đã được cộng vào số dư."}</p>}
            </div>
          )}

          {timedOut && !error && <p className="mt-3 text-xs text-ink-400">Không cần thanh toán lại ngay. Kiểm tra lịch sử đơn hàng trước khi thử thêm lần nữa.</p>}
          {!orderCode && <p className="mt-3 text-xs text-rose-600">Thiếu tham số orderCode trong đường dẫn quay về.</p>}

          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            {requiresLogin ? (
              <button type="button" onClick={beginLogin} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-ink-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-primary-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2">
                <LogIn className="h-4 w-4" />Đăng nhập để xác minh
              </button>
            ) : (
              <Link to="/billing" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-ink-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-primary-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2">Mở Billing <ArrowRight className="h-4 w-4" /></Link>
            )}
            <Link to="/dashboard" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-ink-200 px-5 py-3 text-sm font-semibold text-ink-700 transition hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">Về trang chính</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
