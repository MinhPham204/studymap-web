import { useEffect, useState } from "react";
import { ArrowRight, BellRing, Clock3, LoaderCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PaymentService } from "../../service/payment.service";
import type { RenewalReminder } from "../../types/dto/payment.dto";
import { useKeycloak } from "../../lib/keycloak-provider";

function dataOf<T>(response: { data?: T; result?: T } | null | undefined) {
  return response?.data ?? response?.result ?? null;
}

export default function PaymentExpiryReminder() {
  const { keycloak, initialized } = useKeycloak();
  const navigate = useNavigate();
  const [reminder, setReminder] = useState<RenewalReminder | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dismissedForNavigation, setDismissedForNavigation] = useState(false);

  useEffect(() => {
    let active = true;
    if (!initialized || !keycloak.authenticated) {
      setReminder(null);
      return () => { active = false; };
    }
    PaymentService.getRenewalReminder()
      .then((response) => { if (active) setReminder(dataOf(response)); })
      .catch(() => { if (active) setReminder(null); });
    return () => { active = false; };
  }, [initialized, keycloak.authenticated]);

  const snooze = async () => {
    setBusy(true);
    setError(null);
    try {
      setReminder(dataOf(await PaymentService.snoozeRenewalReminder()));
    } catch {
      setError("Chưa thể lưu nhắc lại. Hãy thử lại sau ít phút.");
    } finally {
      setBusy(false);
    }
  };

  const decline = async () => {
    setBusy(true);
    setError(null);
    try {
      setReminder(dataOf(await PaymentService.declineRenewalReminder()));
    } catch {
      setError("Chưa thể lưu lựa chọn. Hãy thử lại sau ít phút.");
    } finally {
      setBusy(false);
    }
  };

  if (!initialized || !keycloak.authenticated || !reminder?.visible || dismissedForNavigation) return null;

  return (
    <aside
      aria-labelledby="expiry-reminder-title"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-[60] w-[min(26rem,calc(100vw-2.5rem))] animate-[fade-in-up_.25s_ease-out]"
    >
      <div className="relative overflow-hidden rounded-3xl border border-primary-200 bg-white p-5 shadow-2xl shadow-ink-900/20 sm:p-6">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary-500 via-cyan-400 to-primary-600" />
        <div className="flex items-start gap-4">
          <div className="rounded-2xl bg-primary-50 p-3 text-primary-700"><BellRing className="h-5 w-5" /></div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[.14em] text-primary-700">Gói PRO đã kết thúc</p>
                <h2 id="expiry-reminder-title" className="mt-1 text-lg font-bold text-ink-900">Tiếp tục mở khóa trải nghiệm PRO</h2>
              </div>
            </div>
            <p className="mt-2 text-sm leading-6 text-ink-600">
              Tài khoản đã chuyển về FREE. Roadmap và tệp hiện có vẫn được giữ; bạn có thể thanh toán lại bất cứ lúc nào.
            </p>
            {reminder.expiredPeriodEnd && <p className="mt-2 text-xs text-ink-400">Kỳ trước kết thúc {new Date(reminder.expiredPeriodEnd).toLocaleDateString("vi-VN")}.</p>}
            {error && <p role="alert" className="mt-3 text-xs font-medium text-rose-600">{error}</p>}
            <div className="mt-5 grid gap-2">
              <button
                onClick={() => { setDismissedForNavigation(true); navigate("/billing"); }}
                disabled={busy}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-ink-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 disabled:opacity-60"
              >Thanh toán <ArrowRight className="h-4 w-4" /></button>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => void snooze()} disabled={busy} className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-ink-200 px-3 py-2 text-xs font-semibold text-ink-700 transition hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:opacity-60">
                  {busy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Clock3 className="h-3.5 w-3.5" />} Nhắc lại sau
                </button>
                <button onClick={() => void decline()} disabled={busy} className="min-h-10 rounded-xl px-3 py-2 text-xs font-semibold text-ink-500 transition hover:bg-ink-100 hover:text-ink-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink-400 disabled:opacity-60">
                  Không gia hạn
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
