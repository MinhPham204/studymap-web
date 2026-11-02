import { useEffect, useRef, useState } from "react";
import {
  NodeTrackingEnum,
  type NodeTracking,
} from "../../../../../types/dto/roadmap.dto";

type StatusOption = {
  key: NodeTracking;
  label: string;
  color: string;
};

const STATUS_OPTIONS: StatusOption[] = [
  { key: NodeTrackingEnum.PENDING, label: "Pending", color: "bg-ink-200" },
  { key: NodeTrackingEnum.DONE, label: "Done", color: "bg-green-500" },
  {
    key: NodeTrackingEnum.IN_PROGRESS,
    label: "In Progress",
    color: "bg-yellow-400",
  },
  { key: NodeTrackingEnum.SKIP, label: "Skip", color: "bg-black" },
];

// Map lookup để tránh find()
const STATUS_MAP: Record<NodeTracking, StatusOption> = Object.fromEntries(
  STATUS_OPTIONS.map((o) => [o.key, o])
) as Record<NodeTracking, StatusOption>;

type StatusDropdownProps = {
  initial?: NodeTracking;
  onChange?: (value: NodeTracking) => void;
};

function StatusDot({
  colorClass,
  size = 10,
}: {
  colorClass: string;
  size?: number;
}) {
  return (
    <span
      className={`${colorClass} inline-block rounded-full`}
      style={{ width: size, height: size }}
    />
  );
}

export default function StatusDropdown({
  initial = NodeTrackingEnum.PENDING,
  onChange,
}: StatusDropdownProps) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState<NodeTracking>(initial);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setValue(initial);
  }, [initial]);

  const currentOption = STATUS_MAP[value];

  // Click outside => close dropdown
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      const target = e.target as Node | null;
      if (
        menuRef.current &&
        !menuRef.current.contains(target) &&
        btnRef.current &&
        !btnRef.current.contains(target)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function selectOption(option: StatusOption) {
    if (option.key === NodeTrackingEnum.DONE) return;
    setValue(option.key);
    setOpen(false);
    onChange?.(option.key);
  }

  return (
    <div className="relative inline-block text-left">
      <button
        ref={btnRef}
        aria-label={`Learning status: ${currentOption?.label ?? value}`}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center space-x-2 bg-white border border-ink-200 rounded-md px-3 py-1 shadow-sm hover:shadow-md focus:outline-none text-sm font-medium"
        type="button"
      >
        <StatusDot colorClass={currentOption?.color ?? "bg-ink-300"} />
        <span>{currentOption?.label ?? value}</span>
        <svg
          className="w-4 h-4 text-ink-500"
          viewBox="0 0 20 20"
          fill="none"
        >
          <path
            d="M6 8l4 4 4-4"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open && (
        <div
          ref={menuRef}
          className="absolute z-50 mt-2 w-48 rounded-lg bg-white border border-ink-200 shadow-lg py-2"
        >
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              disabled={opt.key === NodeTrackingEnum.DONE}
              title={opt.key === NodeTrackingEnum.DONE ? "Completion is calculated from learning requirements." : undefined}
              onClick={() => selectOption(opt)}
              className="w-full flex items-center px-4 py-3 text-left hover:bg-ink-50 focus:bg-ink-50 text-sm disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
            >
              <StatusDot colorClass={opt.color} />
              <span className="ml-3">{opt.label}</span>
            </button>
          ))}
          <p className="border-t border-ink-100 px-4 py-2 text-xs text-ink-500">Completion is calculated from learning requirements.</p>
        </div>
      )}
    </div>
  );
}
