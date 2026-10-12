import { useEffect, useRef, useState } from "react";
import { TbDimensions, TbArrowsMaximize, TbLink, TbLinkOff } from "react-icons/tb";

interface DimensionProps {
  position?: {
    x?: number | undefined;
    y?: number | undefined;
  };
  measured?: {
    width?: number | undefined;
    height?: number | undefined;
  };
  onPositionChange?: (pos: { x: number; y: number }) => void;
  onMeasuredChange?: (mea: { w: number; h: number }) => void;
}

const round = (value?: number, decimals = 1) => {
  if (value === undefined || isNaN(value)) return 0;
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
};

// Preset sizes for quick selection
const sizePresets = [
  { label: "S", width: 120, height: 40, desc: "Small" },
  { label: "M", width: 180, height: 50, desc: "Medium" },
  { label: "L", width: 240, height: 60, desc: "Large" },
  { label: "XL", width: 300, height: 80, desc: "Extra Large" },
];

function Dimension({
  measured,
  position,
  onPositionChange,
  onMeasuredChange,
}: DimensionProps) {
  const [x, setX] = useState<number>(round(position?.x, 1));
  const [y, setY] = useState<number>(round(position?.y, 1));
  const [w, setW] = useState<number>(round(measured?.width, 1));
  const [h, setH] = useState<number>(round(measured?.height, 1));
  const [lockAspectRatio, setLockAspectRatio] = useState(false);
  const [aspectRatio, setAspectRatio] = useState(1);
  
  // Use refs to track the latest values for callbacks
  const wRef = useRef(w);
  const hRef = useRef(h);
  
  useEffect(() => {
    wRef.current = w;
  }, [w]);
  
  useEffect(() => {
    hRef.current = h;
  }, [h]);

  useEffect(() => {
    const active = document.activeElement as HTMLElement | null;
    const isInputFocused =
      active?.tagName === "INPUT" && active.closest(".dimension-root");

    if (!isInputFocused) {
      setX(round(position?.x, 1));
      setY(round(position?.y, 1));
      setW(round(measured?.width, 1));
      setH(round(measured?.height, 1));
      if (measured?.width && measured?.height) {
        setAspectRatio(measured.width / measured.height);
      }
    }
  }, [position?.x, position?.y, measured?.width, measured?.height]);

  const handleXBlur = () => {
    if (onPositionChange) onPositionChange({ x, y });
  };
  const handleYBlur = () => {
    if (onPositionChange) onPositionChange({ x, y });
  };
  const handleWBlur = () => {
    // Use refs to get the latest values
    if (onMeasuredChange) onMeasuredChange({ w: wRef.current, h: hRef.current });
  };
  const handleHBlur = () => {
    // Use refs to get the latest values
    if (onMeasuredChange) onMeasuredChange({ w: wRef.current, h: hRef.current });
  };

  const handleWidthChange = (newWidth: number) => {
    setW(newWidth);
    wRef.current = newWidth;
    if (lockAspectRatio) {
      const newHeight = Math.round(newWidth / aspectRatio);
      setH(newHeight);
      hRef.current = newHeight;
    }
  };

  const handleHeightChange = (newHeight: number) => {
    setH(newHeight);
    hRef.current = newHeight;
    if (lockAspectRatio) {
      const newWidth = Math.round(newHeight * aspectRatio);
      setW(newWidth);
      wRef.current = newWidth;
    }
  };

  const applyPreset = (preset: typeof sizePresets[0]) => {
    setW(preset.width);
    setH(preset.height);
    if (onMeasuredChange) onMeasuredChange({ w: preset.width, h: preset.height });
  };

  return (
    <div className="bg-ink-50 rounded-xl p-3 dimension-root space-y-4">
      {/* Position Section */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <TbDimensions className="w-4 h-4 text-ink-500" />
          <span className="font-medium text-sm text-ink-700">Position</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {/* Position X */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-ink-500">X</label>
            <input
              type="number"
              value={Number.isFinite(x) ? x : ""}
              onChange={(e) => {
                const val = e.target.value === "" ? 0 : Number(e.target.value);
                setX(val);
              }}
              onBlur={handleXBlur}
              className="w-full px-3 py-2 text-sm border border-ink-300 rounded-lg focus:border-primary-500 focus:ring-1 focus:ring-primary-500 outline-none"
            />
          </div>

          {/* Position Y */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-ink-500">Y</label>
            <input
              type="number"
              value={Number.isFinite(y) ? y : ""}
              onChange={(e) => {
                const val = e.target.value === "" ? 0 : Number(e.target.value);
                setY(val);
              }}
              onBlur={handleYBlur}
              className="w-full px-3 py-2 text-sm border border-ink-300 rounded-lg focus:border-primary-500 focus:ring-1 focus:ring-primary-500 outline-none"
            />
          </div>
        </div>
      </div>

      {/* Size Section */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <TbArrowsMaximize className="w-4 h-4 text-ink-500" />
            <span className="font-medium text-sm text-ink-700">Size</span>
          </div>
          <button
            onClick={() => setLockAspectRatio(!lockAspectRatio)}
            className={`p-1.5 rounded-md transition-all duration-200 ${
              lockAspectRatio 
                ? 'bg-primary-100 text-primary-600' 
                : 'bg-ink-200 text-ink-500 hover:bg-ink-300'
            }`}
            title={lockAspectRatio ? "Unlock aspect ratio" : "Lock aspect ratio"}
          >
            {lockAspectRatio ? <TbLink className="w-4 h-4" /> : <TbLinkOff className="w-4 h-4" />}
          </button>
        </div>

        {/* Size Presets */}
        <div className="flex gap-2 mb-3">
          {sizePresets.map((preset) => (
            <button
              key={preset.label}
              onClick={() => applyPreset(preset)}
              className={`
                flex-1 py-1.5 px-2 rounded-lg text-xs font-medium
                border-2 transition-all duration-200
                ${w === preset.width && h === preset.height
                  ? 'border-primary-500 bg-primary-50 text-primary-600'
                  : 'border-ink-200 bg-white text-ink-600 hover:border-ink-300 hover:bg-ink-50'
                }
              `}
              title={`${preset.desc} (${preset.width}×${preset.height})`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Width & Height Inputs */}
        <div className="grid grid-cols-2 gap-3 mb-3">
          {/* Width */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-ink-500">Width</label>
            <input
              type="number"
              value={Number.isFinite(w) ? w : ""}
              onChange={(e) => {
                const val = e.target.value === "" ? 0 : Number(e.target.value);
                handleWidthChange(val);
              }}
              onBlur={handleWBlur}
              className="w-full px-3 py-2 text-sm border border-ink-300 rounded-lg focus:border-primary-500 focus:ring-1 focus:ring-primary-500 outline-none"
            />
          </div>

          {/* Height */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-ink-500">Height</label>
            <input
              type="number"
              value={Number.isFinite(h) ? h : ""}
              onChange={(e) => {
                const val = e.target.value === "" ? 0 : Number(e.target.value);
                handleHeightChange(val);
              }}
              onBlur={handleHBlur}
              className="w-full px-3 py-2 text-sm border border-ink-300 rounded-lg focus:border-primary-500 focus:ring-1 focus:ring-primary-500 outline-none"
            />
          </div>
        </div>

        {/* Width Slider */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-ink-500">Width</label>
            <span className="text-xs text-primary-600 font-medium">{w}px</span>
          </div>
          <input
            type="range"
            min="50"
            max="500"
            value={w}
            onChange={(e) => {
              const val = Number(e.target.value);
              handleWidthChange(val);
            }}
            onMouseUp={handleWBlur}
            onTouchEnd={handleWBlur}
            className="w-full h-2 bg-ink-200 rounded-lg appearance-none cursor-pointer accent-primary-500"
          />
        </div>

        {/* Height Slider */}
        <div className="space-y-2 mt-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-ink-500">Height</label>
            <span className="text-xs text-primary-600 font-medium">{h}px</span>
          </div>
          <input
            type="range"
            min="20"
            max="300"
            value={h}
            onChange={(e) => {
              const val = Number(e.target.value);
              handleHeightChange(val);
            }}
            onMouseUp={handleHBlur}
            onTouchEnd={handleHBlur}
            className="w-full h-2 bg-ink-200 rounded-lg appearance-none cursor-pointer accent-primary-500"
          />
        </div>
      </div>
    </div>
  );
}

export default Dimension;
