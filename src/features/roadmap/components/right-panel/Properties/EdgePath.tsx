import { useState } from "react";

const pathTypes = [
  {
    content: (
      <svg width="28" height="28" viewBox="0 0 28 28">
        <path
          d="M4 24 Q14 4 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
      </svg>
    ),
    value: "default",
    label: "Bezier",
  },
  {
    content: (
      <svg width="28" height="28" viewBox="0 0 28 28">
        <line
          x1="4"
          y1="24"
          x2="24"
          y2="4"
          stroke="currentColor"
          strokeWidth="2"
        />
      </svg>
    ),
    value: "straight",
    label: "Straight",
  },
  {
    content: (
      <svg width="28" height="28" viewBox="0 0 28 28">
        <path
          d="M4 24 L4 14 L24 14 L24 4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
      </svg>
    ),
    value: "step",
    label: "Step",
  },
  {
    content: (
      <svg width="28" height="28" viewBox="0 0 28 28">
        <path
          d="M4 24 L4 16 Q4 14 6 14 L22 14 Q24 14 24 12 L24 4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
      </svg>
    ),
    value: "smoothstep",
    label: "Smooth",
  },
];

type EdgePathTypeHelper = {
  changeType: (type: string) => void;
  initialPath?: string;
};

export default function EdgePath(func: EdgePathTypeHelper) {
  const [selectedPath, setSelectedPath] = useState<string>(
    func.initialPath || "",
  );

  const handleSelect = (value: string) => {
    setSelectedPath(value);
    func.changeType(value);
  };

  return (
    <div className="grid grid-cols-2 gap-2">
      {pathTypes.map((item) => (
        <button
          key={item.value}
          onClick={() => handleSelect(item.value)}
          className={`
                        flex flex-col items-center justify-center 
                        p-2 rounded-lg 
                        border-2 transition-all duration-200
                        ${
                          selectedPath === item.value
                            ? "border-primary-500 bg-primary-50 text-primary-600 shadow-md"
                            : "border-ink-200 bg-ink-50 text-ink-500 hover:border-ink-300 hover:bg-white"
                        }
                    `}
          title={item.label}
        >
          {item.content}
          <span className="text-[10px] mt-1">{item.label}</span>
        </button>
      ))}
    </div>
  );
}
