import { useEffect, useState } from "react";
import { BsCheckCircleFill } from "react-icons/bs";
import {
  FaBolt,
  FaCreditCard,
  FaGem,
} from "react-icons/fa6";
import {
  HiOutlineLightBulb,
  HiOutlineSparkles,
} from "react-icons/hi2";
import { IoInfinite } from "react-icons/io5";
import { MdOutlineCancel, MdOutlineHistory, MdOutlineShield } from "react-icons/md";
import SubscribeModal from "../components/SubscribeModal/SubscribeModal";
import { PaymentService } from "../service/payment.service";
import type {
  BillingCycle,
  PaymentHistoryItem,
  PlanResponse,
  PlanType,
  SubscriptionResponse,
} from "../types/dto/payment.dto";

type BasePlanCode = "FREE" | "PRO" | "ENTERPRISE";

function getBasePlanCode(code: PlanType): BasePlanCode {
  if (code === "PRO_YEARLY") return "PRO";
  if (code === "ENTERPRISE_YEARLY") return "ENTERPRISE";
  return code as BasePlanCode;
}

const PLAN_COLORS: Record<BasePlanCode, { text: string; bg: string; border: string; popular?: boolean }> = {
  FREE: { text: "text-ink-500", bg: "bg-ink-100", border: "border-ink-200" },
  PRO: { text: "text-primary-600", bg: "bg-primary-100", border: "border-primary-500", popular: true },
  ENTERPRISE: { text: "text-amber-600", bg: "bg-amber-100", border: "border-amber-200" },
};

function formatStorage(bytes: number): string {
  if (bytes <= 0) return "—";
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${Math.round(gb)} GB`;
  const mb = bytes / (1024 * 1024);
  return `${Math.round(mb)} MB`;
}

function formatAmount(amount: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(amount / 100);
}

function formatDate(isoStr: string) {
  return new Date(isoStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function SubscriptionBanner({ subscription, planName, onCancel }: { subscription: SubscriptionResponse; planName: string; onCancel: () => void }) {
  const statusColors: Record<string, string> = {
    ACTIVE: "bg-green-50 border-green-200 text-green-800",
    PAST_DUE: "bg-yellow-50 border-yellow-200 text-yellow-800",
    CANCELLED: "bg-rose-50 border-rose-200 text-rose-800",
    INCOMPLETE: "bg-ink-50 border-ink-200 text-ink-600",
  };
  const statusDot: Record<string, string> = {
    ACTIVE: "bg-green-500",
    PAST_DUE: "bg-yellow-500",
    CANCELLED: "bg-rose-500",
    INCOMPLETE: "bg-ink-400",
  };
  const colorClass = statusColors[subscription.status] ?? "bg-ink-50 border-ink-200 text-ink-600";
  const dotClass = statusDot[subscription.status] ?? "bg-ink-400";

  return (
    <div className="max-w-6xl mx-auto px-6 mb-2">
      <div className={`flex items-center justify-between p-4 rounded-2xl border ${colorClass}`}>
        <div className="flex items-center gap-3">
          <div className={`w-2.5 h-2.5 rounded-full ${dotClass} ${subscription.status === "ACTIVE" ? "animate-pulse" : ""}`} />
          <div>
            <span className="font-semibold">
              {planName} Plan
            </span>
            <span className="mx-2 text-sm opacity-70">·</span>
            <span className="text-sm opacity-80 capitalize">{subscription.status.toLowerCase()}</span>
            {subscription.cancelAtPeriodEnd && subscription.currentPeriodEnd && (
              <span className="ml-2 px-2 py-0.5 bg-rose-100 text-rose-600 text-xs rounded-full font-medium">
                Cancels {formatDate(subscription.currentPeriodEnd)}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3 text-sm">
          {subscription.currentPeriodEnd && (
            <span className="opacity-70">
              Renews {formatDate(subscription.currentPeriodEnd)}
            </span>
          )}
          {subscription.status === "ACTIVE" && !subscription.cancelAtPeriodEnd && (
            <button
              onClick={onCancel}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-current opacity-70 hover:opacity-100 transition-opacity text-xs font-medium"
            >
              <MdOutlineCancel className="w-3.5 h-3.5" />
              Cancel
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function CancelConfirmModal({ isOpen, onConfirm, onClose, loading }: {
  isOpen: boolean;
  onConfirm: () => void;
  onClose: () => void;
  loading: boolean;
}) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-3xl shadow-2xl p-8 w-full max-w-sm text-center">
        <div className="w-16 h-16 rounded-full bg-rose-100 flex items-center justify-center mx-auto mb-4">
          <MdOutlineCancel className="w-8 h-8 text-rose-500" />
        </div>
        <h3 className="text-xl font-bold text-ink-900 mb-2">Cancel Subscription?</h3>
        <p className="text-ink-500 text-sm mb-6 leading-relaxed">
          You'll keep access until your current period ends. Your data is never deleted.
        </p>
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-ink-200 text-ink-700 font-medium hover:bg-ink-50 transition-all text-sm"
          >
            Keep Plan
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="flex-1 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-medium transition-all text-sm disabled:opacity-60"
          >
            {loading ? "Cancelling..." : "Yes, Cancel"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Billing() {
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");
  const [plans, setPlans] = useState<PlanResponse[]>([]);
  const [subscription, setSubscription] = useState<SubscriptionResponse | null>(null);
  const [history, setHistory] = useState<PaymentHistoryItem[]>([]);
  const [loadingPlans, setLoadingPlans] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState<PlanResponse | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelLoading, setCancelLoading] = useState(false);

  useEffect(() => {
    setLoadingPlans(true);
    Promise.all([
      PaymentService.getPlans(),
      PaymentService.getCurrentSubscription().catch(() => null),
      PaymentService.getPaymentHistory().catch(() => null),
    ]).then(([plansRes, subRes, histRes]) => {
      const planList = plansRes.data ?? plansRes.result;
      if (planList) setPlans(planList.filter((p) => p.active && p.visible));
      const sub = subRes?.result ?? subRes?.data;
      if (sub) setSubscription(sub);
      const hist = histRes?.result ?? histRes?.data;
      if (hist?.data) {
        const raw = hist.data;
        setHistory(Array.isArray(raw) ? raw : []);
      }
    }).finally(() => setLoadingPlans(false));
  }, []);

  const currentPlan = plans.find((p) => p.id === subscription?.planId) ?? null;
  const currentPlanType = currentPlan?.planCode ?? null;
  const currentPlanName = currentPlan?.name ?? subscription?.planId ?? "";

  const filteredPlans = plans.filter((p) =>
    p.interval === (billingCycle === "monthly" ? "month" : "year") || p.amount === 0
  );

  const handleSelectPlan = (plan: PlanResponse) => {
    if (plan.planCode === currentPlanType) return;
    setSelectedPlan(plan);
    setModalOpen(true);
  };

  const handleCancelSubscription = async () => {
    setCancelLoading(true);
    try {
      await PaymentService.cancelSubscription();
      const res = await PaymentService.getCurrentSubscription();
      const updated = res.result ?? res.data;
      if (updated) setSubscription(updated);
      setCancelModalOpen(false);
    } catch {
      // silently fail — user can retry
    } finally {
      setCancelLoading(false);
    }
  };

  const getButtonLabel = (plan: PlanResponse) => {
    if (plan.planCode === currentPlanType) return "Current Plan";
    if (plan.amount === 0) return "Get Started";
    if (currentPlanType) {
      const order = ["FREE", "PRO", "PRO_YEARLY", "ENTERPRISE", "ENTERPRISE_YEARLY"];
      const currentIdx = order.indexOf(currentPlanType);
      const newIdx = order.indexOf(plan.planCode);
      return newIdx > currentIdx ? "Upgrade Now" : "Switch Plan";
    }
    return "Get Started";
  };

  return (
    <div className="min-h-screen bg-ink-50 text-ink-900">
      {/* Hero */}
      <div className="relative overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-primary-100 blur-3xl rounded-full opacity-40 pointer-events-none" />
        <div className="relative max-w-6xl mx-auto px-6 pt-20 pb-10 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary-50 border border-primary-200 mb-6">
            <FaGem className="w-4 h-4 text-primary-600" />
            <span className="text-sm font-medium text-primary-700">Pricing & Plans</span>
          </div>
          <h1 className="text-5xl md:text-6xl font-bold mb-6">
            Choose Your <span className="text-primary-600">Plan</span>
          </h1>
          <p className="text-xl text-ink-500 max-w-2xl mx-auto mb-10">
            Unlock your full learning potential with flexible pricing
          </p>

          {/* Billing toggle */}
          <div className="inline-flex items-center gap-4 p-1.5 bg-ink-100 rounded-full border border-ink-200">
            <button
              onClick={() => setBillingCycle("monthly")}
              className={`px-6 py-2.5 rounded-full text-sm font-medium transition-all duration-300 ${
                billingCycle === "monthly" ? "bg-ink-900 text-white" : "text-ink-500 hover:text-ink-900"
              }`}
            >
              Monthly
            </button>
            <button
              onClick={() => setBillingCycle("yearly")}
              className={`px-6 py-2.5 rounded-full text-sm font-medium transition-all duration-300 flex items-center gap-2 ${
                billingCycle === "yearly" ? "bg-ink-900 text-white" : "text-ink-500 hover:text-ink-900"
              }`}
            >
              Yearly
              <span className="px-2 py-0.5 bg-green-100 text-green-600 text-xs rounded-full">Save 17%</span>
            </button>
          </div>
        </div>
      </div>

      {/* Active subscription banner */}
      {subscription && (
        <SubscriptionBanner
          subscription={subscription}
          planName={currentPlanName}
          onCancel={() => setCancelModalOpen(true)}
        />
      )}

      {/* Pricing Cards */}
      <div className="max-w-6xl mx-auto px-6 py-12">
        {loadingPlans ? (
          <div className="grid md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-[480px] rounded-3xl bg-white border border-ink-100 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid md:grid-cols-3 gap-6">
            {filteredPlans.map((plan, index) => {
              const base = getBasePlanCode(plan.planCode);
              const colors = PLAN_COLORS[base];
              const isCurrent = plan.planCode === currentPlanType;
              return (
                <div
                  key={plan.id}
                  className={`relative rounded-3xl p-6 transition-all duration-300 hover:scale-[1.02] ${
                    colors.popular
                      ? "bg-white border-2 border-primary-500 shadow-xl"
                      : "bg-white border border-ink-200 shadow-sm"
                  }`}
                  style={{ animationDelay: `${index * 100}ms` }}
                >
                  {colors.popular && (
                    <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1.5 bg-ink-900 rounded-full text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap">
                      <HiOutlineSparkles className="w-4 h-4" />
                      Most Popular
                    </div>
                  )}
                  {isCurrent && (
                    <div className="absolute top-4 right-4 px-3 py-1 bg-green-100 text-green-600 text-xs rounded-full font-medium flex items-center gap-1">
                      <BsCheckCircleFill className="w-3 h-3" />
                      Current
                    </div>
                  )}

                  <h3 className="text-2xl font-bold mb-1">{plan.name}</h3>
                  <p className="text-ink-500 text-sm mb-4">{plan.description}</p>

                  <div className="mb-6">
                    <div className="flex items-baseline gap-1">
                      <span className="text-4xl font-bold">
                        {plan.amount === 0 ? "Free" : `$${(plan.amount / 100).toFixed(2)}`}
                      </span>
                      {plan.amount > 0 && (
                        <span className="text-ink-500">/{plan.interval}</span>
                      )}
                    </div>
                  </div>

                  <div className="mb-6 p-4 rounded-xl bg-ink-50 border border-ink-100 space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-ink-500">Roadmaps</span>
                      {plan.maxRoadmaps === -1 ? (
                        <span className="flex items-center gap-1 font-semibold text-ink-700">
                          <IoInfinite className="w-4 h-4 text-primary-600" /> Unlimited
                        </span>
                      ) : (
                        <span className="font-semibold text-ink-700">{plan.maxRoadmaps}</span>
                      )}
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-ink-500">Storage / roadmap</span>
                      <span className="font-semibold text-ink-700">
                        {formatStorage(plan.maxStoragePerRoadmap)}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => handleSelectPlan(plan)}
                    disabled={isCurrent}
                    className={`w-full py-3 rounded-xl font-semibold transition-all duration-300 ${
                      colors.popular && !isCurrent
                        ? "bg-ink-900 text-white hover:bg-ink-800 shadow-md hover:shadow-lg hover:-translate-y-0.5"
                        : isCurrent
                        ? "bg-ink-100 text-ink-400 cursor-default"
                        : "bg-ink-100 text-ink-700 hover:bg-ink-200"
                    }`}
                  >
                    {getButtonLabel(plan)}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Why Upgrade */}
      <div className="max-w-6xl mx-auto px-6 py-16">
        <div className="text-center mb-12">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-100 text-primary-600 text-sm mb-4">
            <HiOutlineLightBulb className="w-4 h-4" />
            Why Upgrade?
          </span>
          <h2 className="text-3xl md:text-4xl font-bold mb-4">Unlock Powerful Features</h2>
          <p className="text-ink-500 max-w-xl mx-auto">
            Get access to advanced tools that supercharge your learning journey
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {[
            { icon: <FaBolt className="w-6 h-6 text-purple-600" />, bg: "bg-purple-100", title: "AI-Powered Content", desc: "Generate comprehensive learning content with our advanced AI assistant" },
            { icon: <IoInfinite className="w-6 h-6 text-primary-600" />, bg: "bg-primary-100", title: "Unlimited Roadmaps", desc: "Create as many roadmaps as you need without any restrictions" },
            { icon: <MdOutlineShield className="w-6 h-6 text-green-600" />, bg: "bg-green-100", title: "Priority Support", desc: "Get faster responses and dedicated support from our team" },
          ].map((item) => (
            <div key={item.title} className="p-6 rounded-2xl bg-white border border-ink-200 hover:border-primary-300 transition-all duration-300 shadow-sm hover:shadow-md">
              <div className={`w-12 h-12 rounded-xl ${item.bg} flex items-center justify-center mb-4`}>
                {item.icon}
              </div>
              <h3 className="text-xl font-semibold mb-2">{item.title}</h3>
              <p className="text-ink-500 text-sm">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Billing History */}
      <div className="max-w-6xl mx-auto px-6 py-16">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-2xl font-bold mb-2 flex items-center gap-3">
              <MdOutlineHistory className="w-6 h-6 text-primary-600" />
              Billing History
            </h2>
            <p className="text-ink-500">Your past transactions</p>
          </div>
          <button className="px-4 py-2 bg-ink-100 hover:bg-ink-200 border border-ink-200 rounded-xl text-sm font-medium transition-all duration-300 flex items-center gap-2 text-ink-700">
            <FaCreditCard className="w-4 h-4" />
            Manage Payment Method
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-ink-200 overflow-hidden shadow-sm">
          {history.length === 0 ? (
            <div className="py-16 text-center">
              <MdOutlineHistory className="w-12 h-12 text-ink-200 mx-auto mb-3" />
              <p className="text-ink-400 font-medium">No billing history yet</p>
              <p className="text-ink-400 text-sm">Your transactions will appear here after your first payment.</p>
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-ink-200">
                  <th className="text-left px-6 py-4 text-ink-500 font-medium text-sm">Date</th>
                  <th className="text-left px-6 py-4 text-ink-500 font-medium text-sm">Description</th>
                  <th className="text-left px-6 py-4 text-ink-500 font-medium text-sm">Amount</th>
                  <th className="text-left px-6 py-4 text-ink-500 font-medium text-sm">Status</th>
                  <th className="text-right px-6 py-4 text-ink-500 font-medium text-sm">Invoice</th>
                </tr>
              </thead>
              <tbody>
                {history.map((item) => (
                  <tr key={item.id} className="border-b border-ink-100 hover:bg-ink-50 transition-colors">
                    <td className="px-6 py-4 text-sm">{formatDate(item.createdAt)}</td>
                    <td className="px-6 py-4 text-sm text-ink-600">{item.description || "Subscription"}</td>
                    <td className="px-6 py-4 text-sm font-medium">{formatAmount(item.amount, item.currency)}</td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                        item.status === "succeeded"
                          ? "bg-green-100 text-green-700"
                          : item.status === "failed"
                          ? "bg-red-100 text-red-700"
                          : "bg-yellow-100 text-yellow-700"
                      }`}>
                        <BsCheckCircleFill className="w-3 h-3" />
                        {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button className="text-primary-600 hover:underline text-sm font-medium">Download</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Help Section */}
      <div className="max-w-6xl mx-auto px-6 py-16">
        <div className="bg-white rounded-3xl p-8 md:p-12 border border-ink-200 shadow-sm text-center">
          <h2 className="text-2xl md:text-3xl font-bold mb-4">Need Help Choosing?</h2>
          <p className="text-ink-500 mb-6 max-w-xl mx-auto">
            Our team is here to help you find the perfect plan for your needs.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <button className="px-6 py-3 bg-ink-900 text-white rounded-xl font-semibold hover:bg-ink-800 transition-all duration-300">
              Contact Sales
            </button>
            <button className="px-6 py-3 bg-ink-100 hover:bg-ink-200 border border-ink-200 rounded-xl font-medium transition-all duration-300 text-ink-700">
              View FAQ
            </button>
          </div>
        </div>
      </div>

      {/* Modals */}
      <SubscribeModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        selectedPlan={selectedPlan}
        currentPlanType={currentPlanType}
      />

      <CancelConfirmModal
        isOpen={cancelModalOpen}
        onConfirm={handleCancelSubscription}
        onClose={() => setCancelModalOpen(false)}
        loading={cancelLoading}
      />
    </div>
  );
}
