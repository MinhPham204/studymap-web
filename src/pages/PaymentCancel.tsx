import { useEffect, useState } from "react";
import { BsArrowLeft, BsXCircleFill } from "react-icons/bs";
import { FaHeadset, FaRegFaceSmile } from "react-icons/fa6";
import { HiOutlineSparkles } from "react-icons/hi2";
import { useNavigate } from "react-router-dom";

const TIPS = [
  "You can upgrade anytime — your progress is always saved.",
  "The free plan still gives you 3 full roadmaps to get started.",
  "Need help choosing? Our support team is happy to assist.",
];

export default function PaymentCancel() {
  const navigate = useNavigate();
  const [visible, setVisible] = useState(false);
  const tip = TIPS[Math.floor(Math.random() * TIPS.length)];

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 100);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-ink-50 via-white to-rose-50 flex items-center justify-center p-4">
      <div className="fixed top-1/4 right-1/4 w-56 h-56 bg-rose-100 rounded-full blur-3xl opacity-30 pointer-events-none" />
      <div className="fixed bottom-1/4 left-1/4 w-40 h-40 bg-orange-100 rounded-full blur-3xl opacity-25 pointer-events-none" />

      <div
        className={`relative w-full max-w-md transition-all duration-700 ${
          visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
        }`}
      >
        <div className="bg-white rounded-3xl shadow-2xl overflow-hidden border border-ink-100">
          {/* Top bar */}
          <div className="h-2 w-full bg-gradient-to-r from-rose-400 via-pink-400 to-orange-400" />

          <div className="p-8 text-center">
            {/* Icon */}
            <div className="relative inline-flex mb-6">
              <div className="absolute inset-0 rounded-full bg-rose-50 animate-pulse opacity-60 scale-150" />
              <div className="relative w-24 h-24 rounded-full bg-rose-50 border-2 border-rose-100 flex items-center justify-center">
                <BsXCircleFill className="w-12 h-12 text-rose-400" />
              </div>
            </div>

            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-semibold bg-rose-50 text-rose-600 mb-4">
              <FaRegFaceSmile className="w-4 h-4" />
              Payment Cancelled
            </div>

            <h1 className="text-3xl font-bold text-ink-900 mb-3">
              No worries at all
            </h1>
            <p className="text-ink-500 text-sm leading-relaxed mb-7">
              Your payment was cancelled and nothing was charged. You can
              subscribe whenever you're ready.
            </p>

            {/* Tip box */}
            <div className="bg-primary-50 rounded-2xl border border-primary-100 p-4 mb-7 text-left">
              <div className="flex items-start gap-3">
                <HiOutlineSparkles className="w-5 h-5 text-primary-500 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-primary-700 leading-relaxed">{tip}</p>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-col gap-3">
              <button
                onClick={() => navigate("/billing")}
                className="w-full py-3.5 rounded-xl font-semibold text-white bg-gradient-to-r from-primary-500 to-primary-600 hover:from-primary-600 hover:to-primary-700 shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 flex items-center justify-center gap-2"
              >
                <HiOutlineSparkles className="w-5 h-5" />
                View Plans Again
              </button>

              <button
                onClick={() => navigate("/dashboard")}
                className="w-full py-3 rounded-xl font-medium text-ink-600 hover:text-ink-900 hover:bg-ink-50 border border-ink-200 transition-all duration-300 text-sm flex items-center justify-center gap-2"
              >
                <BsArrowLeft className="w-4 h-4" />
                Back to Dashboard
              </button>
            </div>

            {/* Support link */}
            <div className="mt-5 pt-5 border-t border-ink-100">
              <p className="text-xs text-ink-400 flex items-center justify-center gap-1.5">
                <FaHeadset className="w-3.5 h-3.5 text-ink-400" />
                Questions? Contact our support team
              </p>
            </div>
          </div>
        </div>

        <p className="text-center text-xs text-ink-400 mt-4">
          Your data is safe · No charges were made · Free plan remains active
        </p>
      </div>
    </div>
  );
}
