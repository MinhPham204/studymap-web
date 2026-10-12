import { GenerationJobStatus } from "../../types/dto/generation.dto";

interface JobStatusBadgeProps {
  status: GenerationJobStatus | string;
  size?: "sm" | "md" | "lg";
}

const statusConfig: Record<string, { bg: string; text: string; label: string }> = {
  [GenerationJobStatus.PENDING]: {
    bg: "bg-yellow-100",
    text: "text-yellow-800",
    label: "Pending",
  },
  [GenerationJobStatus.PROCESSING]: {
    bg: "bg-blue-100",
    text: "text-blue-800",
    label: "Processing",
  },
  [GenerationJobStatus.COMPLETED]: {
    bg: "bg-green-100",
    text: "text-green-800",
    label: "Completed",
  },
  [GenerationJobStatus.FAILED]: {
    bg: "bg-red-100",
    text: "text-red-800",
    label: "Failed",
  },
};

const sizeConfig = {
  sm: "px-2 py-1 text-xs",
  md: "px-3 py-1.5 text-sm",
  lg: "px-4 py-2 text-base",
};

const FALLBACK_CONFIG = {
  bg: "bg-gray-100",
  text: "text-gray-700",
  label: "Unknown",
};

export const JobStatusBadge = ({
  status,
  size = "md",
}: JobStatusBadgeProps) => {
  const config = statusConfig[status] ?? FALLBACK_CONFIG;
  const sizeClass = sizeConfig[size];

  return (
    <span
      className={`inline-block rounded-full font-medium ${config.bg} ${config.text} ${sizeClass}`}
    >
      {config.label}
    </span>
  );
};
