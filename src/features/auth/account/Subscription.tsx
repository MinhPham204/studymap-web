import { useEffect, useState } from "react";
import { BadgeCheck, CalendarDays, Database, LoaderCircle, Sparkles } from "lucide-react";
import { PaymentService } from "../../../service/payment.service";
import type { PlanResponse, SubscriptionResponse } from "../../../types/dto/payment.dto";

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleDateString("vi-VN", { day: "2-digit", month: "long", year: "numeric" }) : "—";
}

function Subscription() {
  const [subscription, setSubscription] = useState<SubscriptionResponse | null>(null);
  const [plan, setPlan] = useState<PlanResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([PaymentService.getCurrentSubscription(), PaymentService.getPlans()])
      .then(([subResponse, plansResponse]) => {
        const current = subResponse.result ?? subResponse.data ?? null;
        const plans = plansResponse.result ?? plansResponse.data ?? [];
        setSubscription(current);
        if (current) setPlan(plans.find((item) => item.planType === current.planType) ?? null);
      })
      .catch(() => setError("Chưa thể tải thông tin gói. Vui lòng thử lại sau."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex min-h-48 items-center justify-center text-primary-600"><LoaderCircle className="h-6 w-6 animate-spin" /></div>;
  if (error) return <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</p>;
  if (!subscription) return <p className="py-10 text-center text-sm text-ink-500">Chưa có thông tin gói hiện tại.</p>;

  const isPro = subscription.planType === "PRO";
  return (
    <section className="space-y-6">
      <header>
        <h2 className="text-xl font-bold text-ink-900">Gói dịch vụ</h2>
        <p className="mt-1 text-sm text-ink-500">Theo dõi quyền lợi và kỳ hiện tại của bạn.</p>
      </header>
      <article className="overflow-hidden rounded-2xl border border-ink-200 bg-white">
        <div className={`h-1 ${isPro ? "bg-gradient-to-r from-primary-500 to-cyan-400" : "bg-ink-200"}`} />
        <div className="space-y-6 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className={`rounded-2xl p-3 ${isPro ? "bg-primary-50 text-primary-700" : "bg-ink-100 text-ink-600"}`}>{isPro ? <Sparkles className="h-5 w-5" /> : <BadgeCheck className="h-5 w-5" />}</div>
              <div><p className="text-lg font-bold">{plan?.displayName ?? (isPro ? "StudyMap PRO" : "StudyMap FREE")}</p><p className="text-sm text-ink-500">{isPro ? "Đang sử dụng" : "Gói miễn phí"}</p></div>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${subscription.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-ink-100 text-ink-600"}`}>{subscription.status === "ACTIVE" ? "Đang hoạt động" : subscription.status}</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-ink-50 p-4"><p className="text-xs font-medium text-ink-500">Giá kỳ hiện tại</p><p className="mt-1 font-bold">{plan?.amountVnd ? new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(plan.amountVnd) : "Miễn phí"}</p></div>
            <div className="rounded-xl bg-ink-50 p-4"><p className="text-xs font-medium text-ink-500">Ngày bắt đầu</p><p className="mt-1 inline-flex items-center gap-2 font-bold"><CalendarDays className="h-4 w-4 text-primary-600" />{formatDate(subscription.currentPeriodStart)}</p></div>
            <div className="rounded-xl bg-ink-50 p-4"><p className="text-xs font-medium text-ink-500">Ngày kết thúc kỳ</p><p className="mt-1 font-bold">{formatDate(subscription.currentPeriodEnd)}</p></div>
            <div className="rounded-xl bg-ink-50 p-4"><p className="text-xs font-medium text-ink-500">Roadmap tối đa</p><p className="mt-1 font-bold">{plan?.maxRoadmaps ?? "—"}</p></div>
          </div>
          {plan && <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-ink-100 pt-4 text-sm text-ink-600"><span className="inline-flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary-600" />{plan.creditsPerPeriod.toLocaleString("vi-VN")} Credit mỗi kỳ</span><span className="inline-flex items-center gap-2"><Database className="h-4 w-4 text-primary-600" />{plan.storageGb} GB / roadmap</span></div>}
          <p className="rounded-xl border border-primary-100 bg-primary-50/70 p-4 text-sm leading-6 text-primary-900">Gói PRO không tự động gia hạn. Khi kỳ kết thúc, tài khoản chuyển về FREE; Credit PRO còn dư hết hạn, Credit mua thêm và dữ liệu hiện có được giữ lại.</p>
        </div>
      </article>
    </section>
  );
}

export default Subscription;
