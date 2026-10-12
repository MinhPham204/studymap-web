interface StarCountProps {
  count: number;
  size?: "sm" | "md" | "lg";
  showWhenZero?: boolean;
}

export default function StarCount({
  count,
  size = "md",
  showWhenZero = false,
}: StarCountProps) {
  if (count === 0 && !showWhenZero) {
    return null;
  }

  const textSizes = {
    sm: "text-xs",
    md: "text-sm",
    lg: "text-base",
  };

  return (
    <span
      className={`${textSizes[size]} text-ink-500 font-medium`}
      title={`${count} ${count === 1 ? "star" : "stars"}`}
    >
      {count}
    </span>
  );
}
