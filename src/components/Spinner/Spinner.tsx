interface SpinnerProps {
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

interface LoadingStateProps {
  label: string;
  description?: string;
  fullScreen?: boolean;
  size?: SpinnerProps["size"];
  className?: string;
}

interface LoadingDotsProps {
  className?: string;
  dotClassName?: string;
}

const sizeMap = {
  xs: "w-3.5 h-3.5 border-2",
  sm: "w-5 h-5 border-2",
  md: "w-8 h-8 border-[3px]",
  lg: "w-10 h-10 border-4",
};

export function Spinner({ size = "md", className = "" }: SpinnerProps) {
  return (
    <div
      className={`${sizeMap[size]} border-ink-200 border-t-ink-600 rounded-full animate-spin ${className}`}
    />
  );
}

export function LoadingState({
  label,
  description,
  fullScreen = false,
  size = "md",
  className = "",
}: LoadingStateProps) {
  const wrapperClassName = fullScreen
    ? "flex min-h-screen items-center justify-center bg-ink-50 px-6"
    : "flex items-center justify-center px-6 py-12";

  return (
    <div className={`${wrapperClassName} ${className}`.trim()}>
      <div className="rounded-3xl border border-ink-200 bg-white px-8 py-7 text-center shadow-sm">
        <Spinner size={size} className="mx-auto" />
        <p className="mt-4 text-sm font-semibold text-ink-900">{label}</p>
        {description ? (
          <p className="mt-1 text-sm text-ink-500">{description}</p>
        ) : null}
      </div>
    </div>
  );
}

export function LoadingDots({
  className = "",
  dotClassName = "",
}: LoadingDotsProps) {
  const mergedDotClassName = `h-1.5 w-1.5 rounded-full bg-ink-500 ${dotClassName}`.trim();

  return (
    <div className={`flex items-center gap-1 ${className}`.trim()}>
      <div className={`${mergedDotClassName} animate-bounce`} />
      <div
        className={`${mergedDotClassName} animate-bounce`}
        style={{ animationDelay: "0.1s" }}
      />
      <div
        className={`${mergedDotClassName} animate-bounce`}
        style={{ animationDelay: "0.2s" }}
      />
    </div>
  );
}
