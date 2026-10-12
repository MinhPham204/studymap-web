import { BsCheckCircleFill, BsXLg } from "react-icons/bs";
import { FaRocket } from "react-icons/fa6";
import { HiOutlineLockClosed } from "react-icons/hi2";
import { useNavigate } from "react-router-dom";

interface RoadmapLimitModalProps {
  isOpen: boolean;
  onClose: () => void;
  limit?: number;
}

const PRO_HIGHLIGHTS = [
  "25 Roadmaps (up from 3)",
  "AI Content Generation",
  "All Templates",
  "Priority Support",
  "Collaboration (up to 5 users)",
  "Export to PDF",
];

export default function RoadmapLimitModal({
  isOpen,
  onClose,
  limit = 3,
}: RoadmapLimitModalProps) {
  const navigate = useNavigate();

  if (!isOpen) return null;

  const handleUpgrade = () => {
    onClose();
    navigate("/billing");
  };

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden">
        {/* Top gradient bar */}
        <div className="h-1.5 w-full bg-gradient-to-r from-primary-400 via-primary-600 to-primary-600" />

        <div className="p-7">
          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-5 right-5 p-2 rounded-xl hover:bg-ink-100 text-ink-400 hover:text-ink-700 transition-all"
          >
            <BsXLg className="w-4 h-4" />
          </button>

          {/* Icon + heading */}
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-16 h-16 rounded-2xl bg-orange-50 border-2 border-orange-100 flex items-center justify-center mb-4">
              <HiOutlineLockClosed className="w-8 h-8 text-orange-500" />
            </div>
            <h2 className="text-2xl font-bold text-ink-900">
              Roadmap Limit Reached
            </h2>
            <p className="text-ink-500 text-sm mt-2 leading-relaxed">
              You've used all{" "}
              <span className="font-semibold text-ink-700">{limit} roadmaps</span>{" "}
              included in your FREE plan. Upgrade to keep building.
            </p>
          </div>

          {/* Current vs upgrade */}
          <div className="grid grid-cols-2 gap-3 mb-6">
            <div className="p-4 rounded-2xl border-2 border-ink-200 bg-ink-50 text-center">
              <p className="text-xs font-semibold text-ink-400 uppercase tracking-wider mb-1">
                FREE
              </p>
              <p className="text-3xl font-bold text-ink-400">{limit}</p>
              <p className="text-xs text-ink-400 mt-0.5">roadmaps</p>
            </div>
            <div className="p-4 rounded-2xl border-2 border-primary-200 bg-primary-50 text-center relative overflow-hidden">
              <div className="absolute -top-1 -right-1 bg-primary-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-bl-lg">
                PRO
              </div>
              <p className="text-xs font-semibold text-primary-500 uppercase tracking-wider mb-1">
                PRO
              </p>
              <p className="text-3xl font-bold text-primary-600">25</p>
              <p className="text-xs text-primary-500 mt-0.5">roadmaps</p>
            </div>
          </div>

          {/* PRO features */}
          <div className="mb-6">
            <p className="text-xs font-semibold text-ink-400 uppercase tracking-wider mb-3">
              Everything in PRO
            </p>
            <ul className="grid grid-cols-2 gap-2">
              {PRO_HIGHLIGHTS.map((feat) => (
                <li
                  key={feat}
                  className="flex items-center gap-2 text-sm text-ink-700"
                >
                  <BsCheckCircleFill className="w-3.5 h-3.5 text-primary-500 flex-shrink-0" />
                  {feat}
                </li>
              ))}
            </ul>
          </div>

          {/* Actions */}
          <button
            onClick={handleUpgrade}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl font-semibold text-white bg-gradient-to-r from-primary-500 to-primary-600 hover:from-primary-600 hover:to-primary-700 transition-all duration-300 shadow-md hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0"
          >
            <FaRocket className="w-4 h-4" />
            Upgrade to PRO
          </button>

          <button
            onClick={onClose}
            className="w-full mt-3 py-3 rounded-xl text-sm font-medium text-ink-500 hover:text-ink-700 hover:bg-ink-100 transition-all"
          >
            Maybe later
          </button>
        </div>
      </div>
    </div>
  );
}
