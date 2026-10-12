import { Spinner as BaseSpinner } from "../Spinner/Spinner";

interface SpinnerProps {
  size?: "sm" | "md" | "lg";
  label?: string;
}

export const Spinner = ({ size = "md", label }: SpinnerProps) => {
  return (
    <div className="flex flex-col items-center gap-3">
      <BaseSpinner size={size} />
      {label ? <p className="text-sm text-ink-500">{label}</p> : null}
    </div>
  );
};
