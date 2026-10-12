import { TbBorderOuter } from "react-icons/tb";
import ColorPicker from "./ColorPicker";

const presetBorderColors = [
  "#000000", "#334155", "#6b7385", "#94a3b8", "#cbd5e1",
  "#dc2626", "#ea580c", "#ca8a04", "#16a34a", "#0d9488",
  "#0284c7", "#7c3aed", "#c026d3", "#db2777", "#e11d48",
];

interface BorderNodeProps {
  color: string;
  onChange: (color: string) => void;
}

function BorderNode({ color, onChange }: BorderNodeProps) {
  return (
    <div className="bg-ink-50 rounded-xl p-3">
      <div className="flex flex-row items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <TbBorderOuter className="w-4 h-4 text-ink-500" />
          <span className="font-medium text-sm text-ink-700">Border Color</span>
        </div>
        <ColorPicker color={color} onChange={onChange} />
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {presetBorderColors.map((c) => (
          <button
            key={c}
            onClick={() => onChange(c)}
            style={{ backgroundColor: c }}
            className={`w-full h-6 rounded-md cursor-pointer border transition-all hover:scale-105 ${
              color === c ? 'ring-2 ring-offset-1 ring-primary-500 border-transparent' : 'border-ink-200'
            } ${c === '#ffffff' || c === '#cbd5e1' ? 'border-ink-300' : ''}`}
          />
        ))}
      </div>
    </div>
  );
}

export default BorderNode;
