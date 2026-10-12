import { useState } from "react";

const colors = [
  { name: "Blue", color: "#33b1ff" },
  { name: "Red", color: "#f87171" },
  { name: "Green", color: "#4ade80" },
  { name: "Amber", color: "#fbbf24" },
  { name: "Purple", color: "#a78bfa" },
  { name: "Pink", color: "#f472b6" },
  { name: "Gray", color: "#94a3b8" },
  { name: "Cyan", color: "#22d3d8" },
];

type EdgeColorHelper = {
  changeColor: (type: string) => void;
  initialColor?: string;
};

export default function EdgeColor(func: EdgeColorHelper) {
  const [selectedColor, setSelectedColor] = useState<string>(
    func.initialColor || "",
  );

  const onChange = (color: string) => {
    setSelectedColor(color);
    func.changeColor(color);
  };

  return (
    <div className="flex flex-wrap gap-2">
      {colors.map((c) => (
        <div
          key={c.color}
          onClick={() => onChange(c.color)}
          style={{ backgroundColor: c.color }}
          className={`
                        w-8 h-8 rounded-lg cursor-pointer 
                        transition-all duration-200 
                        hover:scale-110 hover:shadow-lg
                        ${
                          selectedColor === c.color
                            ? "ring-2 ring-offset-2 ring-primary-500 scale-110"
                            : "hover:ring-2 hover:ring-offset-1 hover:ring-ink-300"
                        }
                    `}
          title={c.name}
        />
      ))}
    </div>
  );
}
