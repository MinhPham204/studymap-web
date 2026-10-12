import { useState } from "react";
import { TbArrowNarrowRight, TbArrowBigRight, TbMinus } from "react-icons/tb";

const arrows = [
  {
    content: <TbMinus className="text-ink-600" />,
    value: "none",
    label: "None",
  },
  {
    content: <TbArrowNarrowRight className="text-ink-600" />,
    value: "arrow",
    label: "Arrow",
  },
  {
    content: <TbArrowBigRight className="text-ink-600" />,
    value: "arrowclosed",
    label: "Filled",
  },
];

type EdgeArrowHelper = {
  changeArrow: (type: string) => void;
  initialArrow?: string;
};

export default function EdgeArrow(func: EdgeArrowHelper) {
  const [selectedArrow, setSelectedArrow] = useState<string>(
    func.initialArrow || "",
  );

  const handleSelect = (value: string) => {
    setSelectedArrow(value);
    func.changeArrow(value);
  };

  return (
    <div className="flex gap-2">
      {arrows.map((item) => (
        <button
          key={item.value}
          onClick={() => handleSelect(item.value)}
          className={`
            flex flex-col items-center justify-center 
            w-14 h-12 rounded-lg 
            border-2 transition-all duration-200
            ${
              selectedArrow === item.value
                ? "border-primary-500 bg-primary-50 shadow-md"
                : "border-ink-200 bg-ink-50 hover:border-ink-300 hover:bg-white"
            }
          `}
          title={item.label}
        >
          <span className="text-lg">{item.content}</span>
          <span className="text-[10px] text-ink-500 mt-0.5">{item.label}</span>
        </button>
      ))}
    </div>
  );
}
