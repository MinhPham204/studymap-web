import { useEffect, useState } from "react";

type Props = {
  loadingContext: string;
};

function LoadingScreen({ loadingContext }: Props) {
  const [progress, setProgress] = useState(7);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setProgress((current) => {
        if (current >= 93) {
          return current;
        }

        const increment = current < 45 ? 9 : current < 75 ? 5 : 2;
        return Math.min(current + increment, 93);
      });
    }, 220);

    return () => window.clearInterval(intervalId);
  }, []);

  return (
    <div className="min-h-screen bg-ink-50 flex items-center justify-center">
      <div className="flex flex-col items-center gap-8">
        <div className="relative w-64 flex flex-col items-center gap-3">
          <div className="w-48 h-10 rounded-xl bg-ink-200 animate-pulse" />
          <div className="w-0.5 h-5 bg-ink-300 animate-pulse" />
          <div className="flex gap-8 items-start">
            <div className="flex flex-col items-center gap-2">
              <div className="w-32 h-8 rounded-lg bg-ink-200 animate-pulse animate-delay-100" />
              <div className="w-0.5 h-4 bg-ink-200 animate-pulse animate-delay-100" />
              <div className="w-24 h-7 rounded-lg bg-ink-100 animate-pulse animate-delay-200" />
            </div>
            <div className="flex flex-col items-center gap-2">
              <div className="w-32 h-8 rounded-lg bg-ink-200 animate-pulse animate-delay-200" />
              <div className="w-0.5 h-4 bg-ink-200 animate-pulse animate-delay-200" />
              <div className="w-24 h-7 rounded-lg bg-ink-100 animate-pulse animate-delay-300" />
            </div>
          </div>
          <div className="w-0.5 h-5 bg-ink-200 animate-pulse animate-delay-300" />
          <div className="w-40 h-9 rounded-xl bg-ink-100 animate-pulse animate-delay-400" />
        </div>

        <div className="text-center">
          <h2 className="text-xl font-semibold text-ink-800 mb-1">
            Loading Roadmap
          </h2>
          <p className="text-ink-400 text-sm">{loadingContext}</p>
          <p className="mt-2 text-sm font-medium tabular-nums text-ink-600">
            {progress}%
          </p>
        </div>

        <div className="w-56 h-1 bg-ink-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-ink-400 rounded-full transition-[width] duration-200 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
}

export default LoadingScreen;
