import type { ReactNode } from "react";

interface LearningSummaryCardProps {
  title: string;
  value: number;
  description: string;
  icon: ReactNode;
  accentClass: string;
}

export default function LearningSummaryCard({
  title,
  value,
  description,
  icon,
  accentClass,
}: LearningSummaryCardProps) {
  return (
    <div className="rounded-2xl border border-ink-200 bg-white p-5 shadow-sm transition-transform hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-ink-500">{title}</p>
          <p className="mt-2 text-3xl font-semibold text-ink-900">{value}</p>
          <p className="mt-2 text-sm text-ink-600">{description}</p>
        </div>
        <div className={`rounded-2xl p-3 ${accentClass}`}>{icon}</div>
      </div>
    </div>
  );
}