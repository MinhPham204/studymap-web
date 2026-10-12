import { useEffect, useState } from "react";

const strokes = [
  {
    content: (
      <svg width="40" height="4" viewBox="0 0 40 4">
        <line
          x1="0"
          y1="2"
          x2="40"
          y2="2"
          stroke="currentColor"
          strokeWidth="2"
        />
      </svg>
    ),
    value: "none",
    label: "Solid",
  },
  {
    content: (
      <svg width="40" height="4" viewBox="0 0 40 4">
        <line
          x1="0"
          y1="2"
          x2="40"
          y2="2"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="6,3"
        />
      </svg>
    ),
    value: "6,3",
    label: "Dashed",
  },
  {
    content: (
      <svg width="40" height="4" viewBox="0 0 40 4">
        <line
          x1="0"
          y1="2"
          x2="40"
          y2="2"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="2,12"
          strokeLinecap="round"
        />
      </svg>
    ),
    value: "2,12",
    label: "Dotted",
  },
];

type EdgeStrokeHelper = {
  changeStroke: (val: string) => void;
  initialStroke?: string;
};

export default function EdgeStroke(func: EdgeStrokeHelper) {
  const [selectedStroke, setSelectedStroke] = useState<string | null>(
    func.initialStroke ?? null,
  );

  useEffect(() => {
    setSelectedStroke(func.initialStroke ?? null);
  }, [func.initialStroke]);

  const handleSelect = (value: string) => {
    setSelectedStroke(value);
    func.changeStroke(value);
  };

  return (
    <div className="flex gap-2">
      {strokes.map((stroke) => (
        <button
          key={stroke.value}
          onClick={() => handleSelect(stroke.value)}
          className={`
                        flex flex-col items-center justify-center 
                        px-3 py-2 rounded-lg 
                        border-2 transition-all duration-200
                        ${
                          selectedStroke === stroke.value
                            ? "border-primary-500 bg-primary-50 text-primary-600 shadow-md"
                            : "border-ink-200 bg-ink-50 text-ink-500 hover:border-ink-300 hover:bg-white"
                        }
                    `}
          title={stroke.label}
        >
          {stroke.content}
          <span className="text-[10px] mt-1.5">{stroke.label}</span>
        </button>
      ))}
    </div>
  );
}
