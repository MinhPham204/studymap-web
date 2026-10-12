import { useState } from "react";
import { IoCloseSharp } from "react-icons/io5";

interface PomodoroConfigDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onStart: (workDuration: number, breakDuration: number) => void;
}

const PRESETS = [
  { label: "Classic", work: 25, break: 5 },
  { label: "Long", work: 50, break: 10 },
  { label: "Short", work: 15, break: 5 },
];

export function PomodoroConfigDialog({
  isOpen,
  onClose,
  onStart,
}: PomodoroConfigDialogProps) {
  const [workMinutes, setWorkMinutes] = useState(25);
  const [breakMinutes, setBreakMinutes] = useState(5);

  if (!isOpen) return null;

  const handleStart = () => {
    onStart(workMinutes * 60, breakMinutes * 60);
    onClose();
  };

  const applyPreset = (work: number, brk: number) => {
    setWorkMinutes(work);
    setBreakMinutes(brk);
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-ink-100 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-ink-900">
              Pomodoro Focus Mode
            </h2>
            <p className="text-sm text-ink-500">
              Set up your focus session timer
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-ink-400 transition-colors hover:bg-ink-100 hover:text-ink-700"
          >
            <IoCloseSharp className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-6 px-6 py-6">
          {/* Presets */}
          <div className="flex gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                onClick={() => applyPreset(p.work, p.break)}
                className={`flex-1 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                  workMinutes === p.work && breakMinutes === p.break
                    ? "border-primary-600 bg-primary-50 text-primary-700"
                    : "border-ink-200 text-ink-600 hover:border-ink-400"
                }`}
              >
                <span className="block font-semibold">{p.label}</span>
                <span className="text-[10px] opacity-70">{p.work}m / {p.break}m</span>
              </button>
            ))}
          </div>

          <div>
            <label className="mb-3 block text-sm font-medium text-ink-700">
              Working Time: <span className="text-primary-600">{workMinutes} minutes</span>
            </label>
            <input
              type="range"
              min={5}
              max={60}
              step={5}
              value={workMinutes}
              onChange={(e) => setWorkMinutes(Number(e.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-full bg-ink-200 accent-primary-600"
            />
            <div className="mt-1 flex justify-between text-xs text-ink-500">
              <span>5 min</span>
              <span>60 min</span>
            </div>
          </div>

          <div>
            <label className="mb-3 block text-sm font-medium text-ink-700">
              Break Time: <span className="text-amber-600">{breakMinutes} minutes</span>
            </label>
            <input
              type="range"
              min={5}
              max={30}
              step={5}
              value={breakMinutes}
              onChange={(e) => setBreakMinutes(Number(e.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-full bg-ink-200 accent-amber-500"
            />
            <div className="mt-1 flex justify-between text-xs text-ink-500">
              <span>5 min</span>
              <span>30 min</span>
            </div>
          </div>

          <div className="rounded-xl bg-primary-50 p-4">
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-100">
                <svg
                  className="h-4 w-4 text-primary-600"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
              <div>
                <p className="text-sm font-medium text-primary-800">
                  How Pomodoro works
                </p>
                <p className="mt-1 text-xs text-primary-700">
                  Work for {workMinutes} minutes, then take a {breakMinutes} min
                  break. Repeat the cycle to maintain focus.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-ink-100 bg-ink-50 px-6 py-4 sm:flex-row sm:items-center sm:justify-end">
          <button
            onClick={onClose}
            className="rounded-xl border border-ink-300 px-5 py-2.5 text-sm font-medium text-ink-700 transition-colors hover:border-ink-900 hover:text-ink-900"
          >
            Cancel
          </button>
          <button
            onClick={handleStart}
            className="rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-primary-700"
          >
            Start Focus
          </button>
        </div>
      </div>
    </div>
  );
}
