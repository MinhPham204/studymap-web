import { IoColorFillOutline } from "react-icons/io5";
import ColorPicker from "./ColorPicker";

const presetBgColors = [
  "#ffffff", "#f3f4f6", "#fef3c7", "#fce7f3", "#e0e7ff",
  "#dbeafe", "#d1fae5", "#fef9c3", "#fee2e2", "#f3e8ff",
  "#66c3ff", "#86efac", "#fcd34d", "#fca5a5", "#c4b5fd",
];

interface BackgroundNodeProps {
  color: string;
  onChange: (color: string) => void;
}

function BackgroundNode({ color, onChange }: BackgroundNodeProps) {
  return (
    <div className="bg-ink-50 rounded-xl p-3">
      <div className="flex flex-row items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <IoColorFillOutline className="w-4 h-4 text-ink-500" />
          <span className="font-medium text-sm text-ink-700">Fill Color</span>
        </div>
        <ColorPicker color={color} onChange={onChange} />
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {presetBgColors.map((c) => (
          <button
            key={c}
            onClick={() => onChange(c)}
            style={{ backgroundColor: c }}
            className={`w-full h-6 rounded-md cursor-pointer border transition-all hover:scale-105 ${
              color === c ? 'ring-2 ring-offset-1 ring-primary-500 border-transparent' : 'border-ink-200'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

export default BackgroundNode;
