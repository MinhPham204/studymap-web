interface ProgressBarProps {
  percentage: number;
  label?: string;
  showPercentage?: boolean;
}

export const ProgressBar = ({
  percentage,
  label,
  showPercentage = true,
}: ProgressBarProps) => {
  const clampedPercentage = Math.min(Math.max(percentage, 0), 100);

  return (
    <div className="w-full">
      {label && <p className="mb-2 text-sm font-medium text-gray-700">{label}</p>}
      <div className="relative h-2 w-full overflow-hidden rounded-full bg-gray-200">
        <div
          className="h-full bg-blue-500 transition-all duration-500 ease-out"
          style={{ width: `${clampedPercentage}%` }}
        />
      </div>
      {showPercentage && (
        <p className="mt-1 text-xs text-gray-600">{clampedPercentage}% complete</p>
      )}
    </div>
  );
};
