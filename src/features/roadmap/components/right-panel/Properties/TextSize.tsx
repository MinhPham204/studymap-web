import { useEffect, useRef, useState } from "react";
import { RxFontSize } from "react-icons/rx";

const textSizes = [
  { name: "XS", value: 10, desc: "Extra Small" },
  { name: "S", value: 12, desc: "Small" },
  { name: "M", value: 14, desc: "Medium" },
  { name: "L", value: 18, desc: "Large" },
  { name: "XL", value: 24, desc: "Extra Large" },
  { name: "2XL", value: 30, desc: "2X Large" },
  { name: "3XL", value: 36, desc: "3X Large" },
];

function TextSize({
  textSize,
  onTextSizeChange,
}: {
  textSize: number | string;
  onTextSizeChange?: (size: number | string) => void;
}) {
  const [size, setSize] = useState(Number(textSize) || 14);
  const isInitialMount = useRef(true);
  const onTextSizeChangeRef = useRef(onTextSizeChange);
  onTextSizeChangeRef.current = onTextSizeChange;

  // Sync with props when textSize changes from outside
  useEffect(() => {
    setSize(Number(textSize) || 14);
  }, [textSize]);

  // Only call onTextSizeChange when size changes (not on initial mount)
  // Use a ref so the effect doesn't re-run when the callback reference changes
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    if (onTextSizeChangeRef.current) onTextSizeChangeRef.current(size);
  }, [size]);

  return (
    <div className="bg-ink-50 rounded-xl p-3">
      <div className="flex flex-row items-center gap-2 justify-between mb-3">
        <div className="flex items-center gap-2">
          <RxFontSize className="w-4 h-4 text-ink-500" />
          <span className="font-medium text-sm text-ink-700">Text Size</span>
        </div>
        <div className="flex items-center gap-1">
          <input
            type="number"
            value={size}
            onChange={(e) => {
              setSize(Number(e.target.value));
            }}
            className="w-16 px-2 py-1 text-sm border border-ink-300 rounded-lg text-center focus:border-primary-500 focus:ring-1 focus:ring-primary-500 outline-none"
          />
          <span className="text-xs text-ink-500">px</span>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {textSizes.map((ts) => (
          <button
            key={ts.name}
            onClick={() => setSize(ts.value)}
            title={`${ts.desc} (${ts.value}px)`}
            className={`py-1.5 rounded-lg cursor-pointer text-xs font-medium transition-all ${
              size === ts.value
                ? "bg-primary-500 text-white shadow-sm"
                : "bg-white text-ink-600 hover:bg-ink-100 border border-ink-200"
            }`}
          >
            {ts.name}
          </button>
        ))}
      </div>
    </div>
  );
}

export default TextSize;
