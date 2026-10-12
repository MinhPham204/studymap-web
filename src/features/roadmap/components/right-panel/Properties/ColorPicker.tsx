import { useEffect, useRef, useState } from "react";

interface ColorPickerProps {
  color: string;
  onChange: (color: string) => void;
}

function ColorPicker({ color, onChange }: ColorPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [inputValue, setInputValue] = useState(color);

  // Sync inputValue when color prop changes from outside (e.g., quick color selection)
  useEffect(() => {
    setInputValue(color);
  }, [color]);

  const handleHexInput = (value: string) => {
    setInputValue(value);
    if (/^#[0-9A-Fa-f]{6}$/.test(value)) {
      onChange(value);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <div
        className="relative w-8 h-8 rounded-lg cursor-pointer border-2 border-ink-200 overflow-hidden hover:border-ink-400 transition-colors shadow-sm"
        style={{ backgroundColor: color }}
        onClick={() => inputRef.current?.click()}
      >
        <input
          ref={inputRef}
          type="color"
          value={color}
          onChange={(e) => {
            onChange(e.target.value);
            setInputValue(e.target.value);
          }}
          className="absolute inset-0 opacity-0 cursor-pointer"
        />
      </div>
      <input
        type="text"
        value={inputValue}
        onChange={(e) => handleHexInput(e.target.value)}
        onBlur={() => setInputValue(color)}
        placeholder="#000000"
        className="w-20 px-2 py-1 text-xs font-mono border border-ink-300 rounded-lg focus:border-primary-500 focus:ring-1 focus:ring-primary-500 outline-none uppercase"
      />
    </div>
  );
}

export default ColorPicker;
