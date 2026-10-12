import { useEffect, useState } from "react";
import { BsCheckCircleFill } from "react-icons/bs";
import {
  FaBolt,
  FaCrown,
  FaRocket,
} from "react-icons/fa6";
import { HiOutlineSparkles } from "react-icons/hi2";
import { MdOutlineCalendarMonth, MdOutlineDashboard } from "react-icons/md";
import { useNavigate } from "react-router-dom";
import { PaymentService } from "../service/payment.service";
import type { SubscriptionResponse } from "../types/dto/payment.dto";

const PLAN_CONFIG = {
  FREE: {
    label: "Free",
    icon: <HiOutlineSparkles className="w-8 h-8" />,
    gradient: "from-ink-400 to-ink-600",
    badge: "bg-ink-100 text-ink-700",
    message: "Your free plan is ready.",
  },
  PRO: {
    label: "Pro",
    icon: <FaRocket className="w-8 h-8" />,
    gradient: "from-primary-400 via-primary-500 to-primary-600",
    badge: "bg-primary-100 text-primary-700",
    message: "Enjoy unlimited roadmaps, AI generation, and priority support.",
  },
  ENTERPRISE: {
    label: "Enterprise",
    icon: <FaCrown className="w-8 h-8" />,
    gradient: "from-amber-400 via-orange-400 to-rose-500",
    badge: "bg-amber-100 text-amber-700",
    message: "Full platform access with advanced analytics and custom branding.",
  },
};

function formatDate(isoStr?: string) {
  if (!isoStr) return "—";
  return new Date(isoStr).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export default function PaymentSuccess() {
  const navigate = useNavigate();
  const [subscription, setSubscription] = useState<SubscriptionResponse | null>(null);
  const [planCode, setPlanCode] = useState<keyof typeof PLAN_CONFIG>("PRO");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 100);
    Promise.all([
      PaymentService.getCurrentSubscription().catch(() => null),
      PaymentService.getPlans().catch(() => null),
    ]).then(([subRes, plansRes]) => {
      const sub = subRes?.data ?? subRes?.result;
      if (sub) {
        setSubscription(sub);
        const plans = plansRes?.data ?? plansRes?.result;
        const plan = plans?.find((p) => p.id === sub.planId);
        if (plan) {
          const base = plan.planCode.replace("_YEARLY", "") as keyof typeof PLAN_CONFIG;
          setPlanCode(base in PLAN_CONFIG ? base : "PRO");
        }
      }
    });
    return () => clearTimeout(timer);
  }, []);

  const config = PLAN_CONFIG[planCode];

  return (
    <div className="min-h-screen bg-gradient-to-br from-ink-50 via-white to-primary-50 flex items-center justify-center p-4">
      {/* Floating background orbs */}
      <div className="fixed top-1/4 left-1/4 w-64 h-64 bg-primary-100 rounded-full blur-3xl opacity-40 pointer-events-none" />
      <div className="fixed bottom-1/4 right-1/4 w-48 h-48 bg-primary-100 rounded-full blur-3xl opacity-30 pointer-events-none" />

      <div
        className={`relative w-full max-w-md transition-all duration-700 ${
          visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
        }`}
      >
        {/* Main card */}
        <div className="bg-white rounded-3xl shadow-2xl overflow-hidden border border-ink-100">
          {/* Gradient top bar */}
          <div className={`h-2 w-full bg-gradient-to-r ${config.gradient}`} />

          <div className="p-8 text-center">
            {/* Animated success icon */}
            <div className="relative inline-flex mb-6">
              <div className="absolute inset-0 rounded-full bg-green-100 animate-ping opacity-30 scale-150" />
              <div className={`relative w-24 h-24 rounded-full bg-gradient-to-br ${config.gradient} flex items-center justify-center shadow-lg text-white`}>
                {config.icon}
              </div>
              <div className="absolute -bottom-1 -right-1 w-8 h-8 bg-green-500 rounded-full flex items-center justify-center border-2 border-white shadow">
                <BsCheckCircleFill className="w-4 h-4 text-white" />
              </div>
            </div>

            <div
              className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-semibold mb-4 ${config.badge}`}
            >
              <HiOutlineSparkles className="w-4 h-4" />
              {config.label} Plan Activated
            </div>

            <h1 className="text-3xl font-bold text-ink-900 mb-3">
              You're all set!
            </h1>
            <p className="text-ink-500 text-sm leading-relaxed mb-7">
              {config.message}
            </p>

            {/* Subscription details */}
            {subscription && (
              <div className="bg-ink-50 rounded-2xl border border-ink-100 p-4 mb-6 text-left">
                <div className="flex items-center gap-2 mb-3">
                  <MdOutlineCalendarMonth className="w-4 h-4 text-ink-400" />
                  <span className="text-xs font-semibold text-ink-400 uppercase tracking-wider">
                    Subscription Details
                  </span>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-ink-500">Status</span>
                    <span className="font-semibold text-green-600 capitalize">
                      {subscription.status.toLowerCase()}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-ink-500">Period Start</span>
                    <span className="font-medium text-ink-900">
                      {formatDate(subscription.currentPeriodStart)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-ink-500">Next Billing</span>
                    <span className="font-medium text-ink-900">
                      {formatDate(subscription.currentPeriodEnd)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Feature highlights */}
            <div className="grid grid-cols-3 gap-2 mb-7">
              {[
                { icon: <FaBolt className="w-4 h-4 text-purple-500" />, label: "AI Tools" },
                { icon: <HiOutlineSparkles className="w-4 h-4 text-primary-500" />, label: "Unlimited" },
                { icon: <BsCheckCircleFill className="w-4 h-4 text-green-500" />, label: "Active Now" },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex flex-col items-center gap-1.5 p-3 bg-ink-50 rounded-xl border border-ink-100"
                >
                  {item.icon}
                  <span className="text-xs font-medium text-ink-600">{item.label}</span>
                </div>
              ))}
            </div>

            {/* CTA Buttons */}
            <div className="flex flex-col gap-3">
              <button
                onClick={() => navigate("/dashboard")}
                className={`w-full py-3.5 rounded-xl font-semibold text-white bg-gradient-to-r ${config.gradient} shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 flex items-center justify-center gap-2`}
              >
                <MdOutlineDashboard className="w-5 h-5" />
                Go to Dashboard
              </button>
              <button
                onClick={() => navigate("/billing")}
                className="w-full py-3 rounded-xl font-medium text-ink-600 hover:text-ink-900 hover:bg-ink-50 border border-ink-200 transition-all duration-300 text-sm"
              >
                View Billing Details
              </button>
            </div>
          </div>
        </div>

        {/* Powered by Stripe note */}
        <p className="text-center text-xs text-ink-400 mt-4">
          Payment processed securely by Stripe · Receipt sent to your email
        </p>
      </div>
    </div>
  );
}
